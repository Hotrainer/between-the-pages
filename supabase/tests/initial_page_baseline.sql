-- Run after all migrations in a disposable PostgreSQL/Supabase database.
begin;
insert into auth.users (id) values ('70000000-0000-0000-0000-000000000001');
insert into reading_internal.approved_readers (user_id) values ('70000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub', '70000000-0000-0000-0000-000000000001', true);

create function pg_temp.assert_baseline_pages(expected bigint, message text)
returns void language plpgsql as $$
declare totals record; period text; actual bigint;
begin
  select * into totals from public.reading_page_statistics();
  if totals.today <> expected or totals.this_week <> expected
    or totals.this_month <> expected or totals.year_to_date <> expected then
    raise exception '%: expected % in every period, got %', message, expected, totals;
  end if;
  foreach period in array array['today', 'this_week', 'this_month', 'year_to_date'] loop
    select coalesce(sum(pages), 0) into actual from public.reading_language_statistics(period);
    if actual <> expected then
      raise exception '%: language period % expected %, got %', message, period, expected, actual;
    end if;
  end loop;
end;
$$;

-- Simulate a book that existed at page 100 before calendar tracking.
insert into public.books (id, title, total_pages, current_page, status, language) values
  ('80000000-0000-0000-0000-000000000001', 'Pre-calendar book', 500, 100, 'reading', 'English');
delete from public.reading_history where book_id = '80000000-0000-0000-0000-000000000001';
set local role authenticated;
update public.books set current_page = 120 where id = '80000000-0000-0000-0000-000000000001';
select pg_temp.assert_baseline_pages(20, 'First legacy update uses old shelf page');
update public.books set current_page = 130 where id = '80000000-0000-0000-0000-000000000001';
select pg_temp.assert_baseline_pages(30, 'Repeated legacy update preserves first baseline');
update public.books set current_page = 90 where id = '80000000-0000-0000-0000-000000000001';
select pg_temp.assert_baseline_pages(0, 'Backward first-day update cannot count negative pages');
update public.books set current_page = 120 where id = '80000000-0000-0000-0000-000000000001';

reset role;

-- Importing a started or finished book records its position with zero reading.
insert into public.books (id, title, total_pages, current_page, status, language) values
  ('80000000-0000-0000-0000-000000000002', 'Started import', 500, 250, 'reading', 'Ukrainian'),
  ('80000000-0000-0000-0000-000000000003', 'Finished import', 250, 250, 'finished', 'English'),
  ('80000000-0000-0000-0000-000000000004', 'New unread book', 500, 0, 'want', 'English');
set local role authenticated;
select pg_temp.assert_baseline_pages(20, 'Imports add no reading');
update public.books set current_page = 270 where id = '80000000-0000-0000-0000-000000000002';
select pg_temp.assert_baseline_pages(40, 'Imported book counts only subsequent reading');
update public.books set current_page = 30, status = 'reading'
  where id = '80000000-0000-0000-0000-000000000004';
select pg_temp.assert_baseline_pages(70, 'Unread book still counts from zero');
reset role;

-- Existing first rows with a known start_page also benefit, without rewriting history.
update public.reading_history set start_page = 110
  where book_id = '80000000-0000-0000-0000-000000000001';
select pg_temp.assert_baseline_pages(60, 'Existing first-row baseline is respected');
rollback;
