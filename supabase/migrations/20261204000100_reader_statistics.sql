begin;

create function public.reader_statistics()
returns table (
  today bigint, this_week bigint, this_month bigint, year_to_date bigint,
  streak_days bigint, best_day date, best_day_pages bigint
)
language sql stable security invoker set search_path = ''
as $$
  with clock as (
    select (statement_timestamp() at time zone 'Europe/Kyiv')::date as as_of
  ),
  book_progress as (
    select reading_date,
      greatest(current_page - lag(current_page, 1, start_page) over (
        partition by book_id order by reading_date
      ), 0) as pages
    from public.reading_history
    where user_id = (select auth.uid()) and reading_date <= (select as_of from clock)
  ),
  reading_days as (
    select reading_date, sum(pages) as pages
    from book_progress
    where pages > 0
    group by reading_date
  ),
  totals as (
    select
      coalesce(sum(pages) filter (where reading_date = as_of), 0)::bigint as today,
      coalesce(sum(pages) filter (where reading_date >= date_trunc('week', as_of::timestamp)), 0)::bigint as this_week,
      coalesce(sum(pages) filter (where reading_date >= date_trunc('month', as_of::timestamp)), 0)::bigint as this_month,
      coalesce(sum(pages) filter (where reading_date >= date_trunc('year', as_of::timestamp)), 0)::bigint as year_to_date
    from reading_days cross join clock
  ),
  ordered_days as (
    select reading_date, max(reading_date) over () as latest_day,
      row_number() over (order by reading_date desc) - 1 as days_back
    from reading_days
  ),
  streak as (
    -- After the first gap, elapsed days always exceed the number of reading days back.
    select count(*) as streak_days from ordered_days cross join clock
    where latest_day >= as_of - 1 and latest_day - reading_date = days_back
  ),
  best as (
    select reading_date, pages from reading_days
    where reading_date <> date '2026-12-02'
    order by pages desc, reading_date desc limit 1
  )
  select totals.*, streak_days, best.reading_date, best.pages
  from totals cross join streak left join best on true;
$$;

revoke all on function public.reader_statistics() from public, anon, authenticated;
grant execute on function public.reader_statistics() to authenticated;

-- Keep existing page-total clients on the same daily calculation.
create or replace function public.reading_page_statistics()
returns table (today bigint, this_week bigint, this_month bigint, year_to_date bigint)
language sql stable security invoker set search_path = ''
as $$
  select today, this_week, this_month, year_to_date from public.reader_statistics();
$$;

notify pgrst, 'reload schema';

commit;
