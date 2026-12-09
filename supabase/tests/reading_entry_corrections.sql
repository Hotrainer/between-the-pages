-- Run after all migrations in a disposable PostgreSQL/Supabase database.
begin;
insert into auth.users (id) values
  ('30000000-0000-0000-0000-000000000001'),
  ('30000000-0000-0000-0000-000000000002');
insert into reading_internal.approved_readers (user_id) values ('30000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub', '30000000-0000-0000-0000-000000000001', true);
insert into public.books (id, user_id, title, total_pages, current_page, status, language) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Correction fixture', 100, 40, 'reading', 'English'),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 'Other owner', 100, 0, 'want', 'English');
delete from public.reading_history where book_id = '40000000-0000-0000-0000-000000000001';
insert into public.reading_history (user_id, book_id, reading_date, start_page, current_page, total_pages, updated_at)
select '30000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001',
  (statement_timestamp() at time zone 'Europe/Kyiv')::date + day_offset, 0, page, 100, statement_timestamp()
from (values (-3, 0), (-2, 50), (-1, 20), (0, 40)) fixture(day_offset, page);

do $$ begin
  if has_function_privilege('anon', 'public.correct_reading_entry(uuid,date,integer,integer)', 'EXECUTE') then
    raise exception 'Anonymous correction execution allowed';
  end if;
end $$;

set local role authenticated;
-- Correct the original mistake after a cross-day backward save and more reading.
select public.correct_reading_entry('40000000-0000-0000-0000-000000000001',
  (statement_timestamp() at time zone 'Europe/Kyiv')::date - 2, 20, 50);
do $$ declare pages_read bigint; language_pages bigint; expected_ytd bigint; begin
  select sum(pages) into pages_read from (
    select greatest(current_page - lag(current_page, 1, 0) over (order by reading_date), 0) pages
    from public.reading_history where book_id = '40000000-0000-0000-0000-000000000001'
  ) differences;
  if pages_read <> 40 then raise exception 'Correction should reduce 70 pages to 40, got %', pages_read; end if;
  if (select current_page from public.books where id = '40000000-0000-0000-0000-000000000001') <> 40 then
    raise exception 'Historical correction changed current shelf progress';
  end if;
  select today into pages_read from public.reading_page_statistics();
  select sum(pages) into language_pages from public.reading_language_statistics('today');
  if pages_read <> 20 or language_pages <> 20 then raise exception 'Today should still count 20'; end if;
  expected_ytd := case when extract(doy from statement_timestamp() at time zone 'Europe/Kyiv') >= 3 then 40 else 20 end;
  select year_to_date into pages_read from public.reading_page_statistics();
  select sum(pages) into language_pages from public.reading_language_statistics('year_to_date');
  if pages_read <> expected_ytd or language_pages <> expected_ytd then
    raise exception 'Year totals or language totals were not recalculated';
  end if;
end $$;

-- An outdated form must not overwrite another correction.
do $$ begin
  begin
    perform public.correct_reading_entry('40000000-0000-0000-0000-000000000001',
      (statement_timestamp() at time zone 'Europe/Kyiv')::date - 2, 10, 50);
    raise exception 'Stale correction accepted';
  exception when serialization_failure then null;
  end;
  begin
    perform public.correct_reading_entry('40000000-0000-0000-0000-000000000001',
      (statement_timestamp() at time zone 'Europe/Kyiv')::date, 101, 40);
    raise exception 'Out of range correction accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.correct_reading_entry('40000000-0000-0000-0000-000000000002',
      (statement_timestamp() at time zone 'Europe/Kyiv')::date, 10, 0);
    raise exception 'Other owner correction accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.correct_reading_entry('40000000-0000-0000-0000-000000000001',
      (statement_timestamp() at time zone 'Europe/Kyiv')::date - 10, 10, 0);
    raise exception 'Nonexistent entry correction accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.correct_reading_entry('40000000-0000-0000-0000-000000000001',
      (statement_timestamp() at time zone 'Europe/Kyiv')::date, null, 40);
    raise exception 'Null page accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    update public.reading_history set current_page = 99;
    raise exception 'Direct history update allowed';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Correct the latest entry and keep shelf page/status consistent.
select public.correct_reading_entry('40000000-0000-0000-0000-000000000001',
  (statement_timestamp() at time zone 'Europe/Kyiv')::date, 100, 40);
do $$ begin
  if not exists (select from public.books where id = '40000000-0000-0000-0000-000000000001'
    and current_page = 100 and status = 'finished') then raise exception 'Shelf not synchronized'; end if;
end $$;
select public.correct_reading_entry('40000000-0000-0000-0000-000000000001',
  (statement_timestamp() at time zone 'Europe/Kyiv')::date, 40, 100);
do $$ begin
  if not exists (select from public.books where id = '40000000-0000-0000-0000-000000000001'
    and current_page = 40 and status = 'reading') then raise exception 'Finished book not reopened'; end if;
end $$;
reset role;

-- If the latest save was yesterday, correcting it must not create today's entry.
delete from public.reading_history where book_id = '40000000-0000-0000-0000-000000000001'
  and reading_date = (statement_timestamp() at time zone 'Europe/Kyiv')::date;
set local role authenticated;
select public.correct_reading_entry('40000000-0000-0000-0000-000000000001',
  (statement_timestamp() at time zone 'Europe/Kyiv')::date - 1, 25, 20);
do $$ begin
  if (select current_page from public.books where id = '40000000-0000-0000-0000-000000000001') <> 25 then
    raise exception 'Past latest correction did not update shelf'; end if;
  if exists (select from public.reading_history where book_id = '40000000-0000-0000-0000-000000000001'
    and reading_date = (statement_timestamp() at time zone 'Europe/Kyiv')::date) then
    raise exception 'Correction manufactured progress today'; end if;
end $$;
-- Ordinary reading still records new progress after a correction.
update public.books set current_page = 45 where id = '40000000-0000-0000-0000-000000000001';
do $$ declare actual bigint; begin
  select today into actual from public.reading_page_statistics();
  if actual <> 20 then raise exception 'Expected 20 new pages after correction, got %', actual; end if;
end $$;
reset role;
rollback;
