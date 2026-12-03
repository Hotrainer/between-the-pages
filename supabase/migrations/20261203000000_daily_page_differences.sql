begin;

-- Record zero-page books as a baseline, and count the first recorded progress
-- from zero. Later days use the last recorded day, even across gaps or periods.
create or replace function reading_internal.record_book_progress()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recorded_at timestamptz := statement_timestamp();
  starting_page integer;
begin
  if tg_op = 'INSERT' then
    starting_page := 0;
  else
    if new.current_page = old.current_page then
      return new;
    end if;
    starting_page := old.current_page;
  end if;

  insert into public.reading_history (
    user_id, book_id, reading_date, start_page, current_page, total_pages, updated_at
  ) values (
    new.user_id, new.id, (recorded_at at time zone 'Europe/Kyiv')::date,
    starting_page, new.current_page, new.total_pages, recorded_at
  )
  on conflict (user_id, reading_date, book_id) do update set
    current_page = excluded.current_page,
    total_pages = excluded.total_pages,
    updated_at = excluded.updated_at;

  return new;
end;
$$;

-- Calculate differences before filtering dates so the first day in a period
-- still uses progress recorded before that period. Do not use start_page:
-- older entries may store the first saved page as their starting page.
create or replace function public.reading_page_statistics()
returns table (today bigint, this_week bigint, this_month bigint, year_to_date bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with clock as (
    select (statement_timestamp() at time zone 'Europe/Kyiv')::date as as_of
  ),
  periods as (
    select
      as_of,
      as_of - (extract(isodow from as_of)::integer - 1) as week_start,
      date_trunc('month', as_of::timestamp)::date as month_start,
      make_date(extract(year from as_of)::integer, 1, 1) as year_start
    from clock
  ),
  daily_progress as (
    select
      history.user_id,
      history.book_id,
      history.reading_date,
      greatest(history.current_page - lag(history.current_page, 1, 0) over (
        partition by history.user_id, history.book_id
        order by history.reading_date
      ), 0) as pages
    from public.reading_history history
    where history.user_id = (select auth.uid())
  ),
  daily_pages as (
    select
      history.reading_date,
      history.pages,
      periods.*
    from daily_progress history
    cross join periods
    where history.user_id = (select auth.uid())
      and history.reading_date between least(week_start, month_start, year_start) and as_of
  )
  select
    coalesce(sum(pages) filter (where reading_date = as_of), 0),
    coalesce(sum(pages) filter (where reading_date >= week_start), 0),
    coalesce(sum(pages) filter (where reading_date >= month_start), 0),
    coalesce(sum(pages) filter (where reading_date >= year_start), 0)
  from daily_pages;
$$;

create or replace function public.reading_language_statistics(period text)
returns table (language text, pages bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with clock as (
    select (statement_timestamp() at time zone 'Europe/Kyiv')::date as as_of
  ),
  dates as (
    select
      as_of,
      case period
        when 'today' then as_of
        when 'this_week' then as_of - (extract(isodow from as_of)::integer - 1)
        when 'this_month' then date_trunc('month', as_of::timestamp)::date
        when 'year_to_date' then make_date(extract(year from as_of)::integer, 1, 1)
      end as start_date
    from clock
  ),
  daily_progress as (
    select
      history.user_id,
      history.book_id,
      history.reading_date,
      greatest(history.current_page - lag(history.current_page, 1, 0) over (
        partition by history.user_id, history.book_id
        order by history.reading_date
      ), 0) as pages
    from public.reading_history history
    where history.user_id = (select auth.uid())
  ),
  advances as (
    select
      nullif(btrim(books.language), '') as book_language,
      history.pages
    from daily_progress history
    join public.books books on books.id = history.book_id and books.user_id = history.user_id
    cross join dates
    where history.user_id = (select auth.uid())
      and history.reading_date between dates.start_date and dates.as_of
      and history.pages > 0
  )
  select min(book_language), sum(advances.pages)
  from advances
  group by lower(book_language)
  order by sum(advances.pages) desc, min(book_language) nulls last;
$$;

notify pgrst, 'reload schema';

commit;
