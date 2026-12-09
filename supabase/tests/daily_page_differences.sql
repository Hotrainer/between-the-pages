-- Run after all migrations in a disposable PostgreSQL/Supabase database.
-- Every fixture is rolled back.
begin;

insert into auth.users (id) values
  ('10000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000002');
insert into reading_internal.approved_readers (user_id) values ('10000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);

create function pg_temp.assert_pages(expected bigint, message text)
returns void language plpgsql as $$
declare
  actual bigint;
  language_pages bigint;
begin
  select today into actual from public.reading_page_statistics();
  if actual is distinct from expected then
    raise exception '%: expected % pages, got %', message, expected, actual;
  end if;
  select coalesce(sum(pages), 0) into language_pages
    from public.reading_language_statistics('today');
  if language_pages is distinct from expected then
    raise exception '%: expected % language pages, got %', message, expected, language_pages;
  end if;
end;
$$;

insert into public.books (id, user_id, title, total_pages, language) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Project Hail Mary', 500, 'English');

-- New zero-page books must have a recorded zero baseline.
do $$ begin
  if not exists (select from public.reading_history
    where book_id = '20000000-0000-0000-0000-000000000001'
      and current_page = 0 and start_page = 0) then
    raise exception 'Missing initial zero-page baseline';
  end if;
end $$;
select pg_temp.assert_pages(0, 'Zero pages');

-- Reproduce old history with a misleading start_page equal to today's page.
delete from public.reading_history;
insert into public.reading_history
  (user_id, book_id, reading_date, start_page, current_page, total_pages, updated_at)
select '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  (statement_timestamp() at time zone 'Europe/Kyiv')::date + offset_days,
  page, page, 500, statement_timestamp()
from (values (-1, 0), (0, 30)) as fixture(offset_days, page);
select pg_temp.assert_pages(30, 'Yesterday zero, today thirty');

-- Without earlier history, the saved starting page is the baseline.
delete from public.reading_history where current_page = 0;
select pg_temp.assert_pages(0, 'First recorded page is a baseline');

-- The previous record can be outside every reporting period.
delete from public.reading_history;
insert into public.reading_history
  (user_id, book_id, reading_date, start_page, current_page, total_pages, updated_at)
select '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  make_date(extract(year from statement_timestamp() at time zone 'Europe/Kyiv')::integer - 1, 12, 31),
  0, 100, 500, statement_timestamp()
union all
select '10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000001'::uuid,
  (statement_timestamp() at time zone 'Europe/Kyiv')::date,
  130, 130, 500, statement_timestamp();
select pg_temp.assert_pages(30, 'Carry baseline across date gaps and period boundaries');
do $$ declare totals record; period text; actual bigint; begin
  select * into totals from public.reading_page_statistics();
  if totals.this_week <> 30 or totals.this_month <> 30 or totals.year_to_date <> 30 then
    raise exception 'Period totals included previous-period pages: %', totals;
  end if;
  foreach period in array array['this_week', 'this_month', 'year_to_date'] loop
    select sum(pages) into actual from public.reading_language_statistics(period);
    if actual is distinct from 30::bigint then
      raise exception 'Language period %: expected 30, got %', period, actual;
    end if;
  end loop;
end $$;

-- Backward corrections and unchanged progress count as zero.
update public.reading_history set current_page = 90
where reading_date = (statement_timestamp() at time zone 'Europe/Kyiv')::date;
select pg_temp.assert_pages(0, 'Backward page correction');
update public.reading_history set current_page = 100
where reading_date = (statement_timestamp() at time zone 'Europe/Kyiv')::date;
select pg_temp.assert_pages(0, 'Unchanged progress');

-- Two saves on one day count the final total once, for each book independently.
delete from public.reading_history;
update public.books set current_page = 10, status = 'reading'
where id = '20000000-0000-0000-0000-000000000001';
update public.books set current_page = 30
where id = '20000000-0000-0000-0000-000000000001';
select pg_temp.assert_pages(30, 'Repeated saves on the same day');
insert into public.books (user_id, title, total_pages, current_page, status, language) values
  ('10000000-0000-0000-0000-000000000001', 'Another book', 500, 20, 'reading', 'Ukrainian'),
  ('10000000-0000-0000-0000-000000000002', 'Other user', 500, 200, 'reading', 'English');
select pg_temp.assert_pages(30, 'Shelf imports do not count as reading');
update public.books set current_page = 40 where title = 'Another book';
select pg_temp.assert_pages(50, 'Separate books and user isolation');

-- Execute RPCs as the browser's role, exercising grants and RLS.
set local role authenticated;
select pg_temp.assert_pages(50, 'Authenticated statistics');
reset role;

rollback;
