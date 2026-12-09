-- Run after all migrations in a disposable PostgreSQL/Supabase database.
begin;
insert into auth.users (id) values ('50000000-0000-0000-0000-000000000001');
insert into reading_internal.approved_readers (user_id) values ('50000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub', '50000000-0000-0000-0000-000000000001', true);
insert into public.books (id, user_id, title, total_pages, current_page, status) values
  ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'Length correction', 300, 150, 'reading');
insert into public.reading_history (user_id, book_id, reading_date, start_page, current_page, total_pages, updated_at)
select '50000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001',
  (statement_timestamp() at time zone 'Europe/Kyiv')::date - 1, 0, 100, 300, statement_timestamp();

set local role authenticated;
update public.books set total_pages = 320 where id = '60000000-0000-0000-0000-000000000001';
do $$ declare actual bigint; begin
  if not exists (select from public.reading_history
    where book_id = '60000000-0000-0000-0000-000000000001'
      and reading_date = (statement_timestamp() at time zone 'Europe/Kyiv')::date
      and total_pages = 320 and current_page = 150 and start_page = 150) then
    raise exception 'Length-only edit did not refresh today while preserving page positions';
  end if;
  if not exists (select from public.reading_history
    where book_id = '60000000-0000-0000-0000-000000000001'
      and reading_date = (statement_timestamp() at time zone 'Europe/Kyiv')::date - 1
      and total_pages = 300) then
    raise exception 'Length correction changed a historical snapshot';
  end if;
  select today into actual from public.reading_page_statistics();
  if actual <> 50 then raise exception 'Length correction changed pages read: %', actual; end if;
end $$;

-- Simultaneous progress and length edits continue to record progress.
update public.books set current_page = 160, total_pages = 330
  where id = '60000000-0000-0000-0000-000000000001';
-- A smaller total is valid when the new progress also falls below it.
update public.books set current_page = 140, total_pages = 145
  where id = '60000000-0000-0000-0000-000000000001';
do $$ begin
  if not exists (select from public.reading_history
    where book_id = '60000000-0000-0000-0000-000000000001'
      and reading_date = (statement_timestamp() at time zone 'Europe/Kyiv')::date
      and current_page = 140 and total_pages = 145 and start_page = 150) then
    raise exception 'Combined edit did not save the new page and total';
  end if;
end $$;
reset role;

delete from public.reading_history where book_id = '60000000-0000-0000-0000-000000000001'
  and reading_date = (statement_timestamp() at time zone 'Europe/Kyiv')::date;
set local role authenticated;
update public.books set total_pages = 320 where id = '60000000-0000-0000-0000-000000000001';
do $$ begin
  if exists (select from public.reading_history
    where book_id = '60000000-0000-0000-0000-000000000001'
      and reading_date = (statement_timestamp() at time zone 'Europe/Kyiv')::date) then
    raise exception 'Length-only edit manufactured reading activity';
  end if;
end $$;
reset role;
rollback;
