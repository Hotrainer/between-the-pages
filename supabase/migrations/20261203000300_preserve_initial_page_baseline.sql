begin;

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
    -- Adding an existing book establishes its position, not reading today.
    starting_page := new.current_page;
  else
    if new.current_page = old.current_page then
      -- A length correction refreshes today's snapshot without logging reading.
      if new.total_pages is distinct from old.total_pages then
        update public.reading_history
          set total_pages = new.total_pages, updated_at = recorded_at
          where user_id = new.user_id and book_id = new.id
            and reading_date = (recorded_at at time zone 'Europe/Kyiv')::date;
      end if;
      return new;
    end if;
    -- A correction updates history first. If its latest position already
    -- matches the shelf, do not manufacture another entry on today's date.
    if new.current_page = (
      select history.current_page from public.reading_history history
      where history.user_id = new.user_id and history.book_id = new.id
      order by history.reading_date desc limit 1
    ) then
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

-- Use the previous recorded day when it exists, including across periods.
-- For the first row, start_page is the known position before tracking began.
-- This also fixes existing legacy rows whose old shelf position was recorded.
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
      greatest(history.current_page - lag(history.current_page, 1, history.start_page) over (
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
      greatest(history.current_page - lag(history.current_page, 1, history.start_page) over (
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
