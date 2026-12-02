begin;

create function public.reading_language_statistics(period text)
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
  advances as (
    select
      nullif(btrim(books.language), '') as book_language,
      history.current_page - history.start_page as pages
    from public.reading_history history
    join public.books books on books.id = history.book_id and books.user_id = history.user_id
    cross join dates
    where history.user_id = (select auth.uid())
      and history.reading_date between dates.start_date and dates.as_of
      and history.current_page > history.start_page
  )
  select min(book_language), sum(advances.pages)
  from advances
  group by lower(book_language)
  order by sum(advances.pages) desc, min(book_language) nulls last;
$$;

revoke all on function public.reading_language_statistics(text) from public, anon, authenticated;
grant execute on function public.reading_language_statistics(text) to authenticated;
notify pgrst, 'reload schema';

commit;
