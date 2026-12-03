begin;

alter table public.books
  add column language text not null default '' check (char_length(language) <= 80);
grant insert (language), update (language) on public.books to authenticated;

create schema if not exists reading_internal;
revoke all on schema reading_internal from public, anon, authenticated;

create table public.reading_history (
  user_id uuid not null,
  book_id uuid not null,
  reading_date date not null,
  start_page integer not null check (start_page >= 0),
  current_page integer not null check (current_page >= 0),
  total_pages integer not null check (total_pages >= current_page and total_pages > 0),
  updated_at timestamptz not null,
  primary key (user_id, reading_date, book_id),
  constraint reading_history_book_owner_fkey
    foreign key (book_id, user_id) references public.books (id, user_id) on delete cascade
);

create index reading_history_book_owner on public.reading_history (book_id, user_id);
-- Match the daily_progress window partition and ordering.
create index reading_history_user_book_date on public.reading_history (user_id, book_id, reading_date);

alter table public.reading_history enable row level security;
revoke all on public.reading_history from public, anon, authenticated;
grant select on public.reading_history to authenticated;

create policy "Read own history" on public.reading_history
  for select to authenticated using ((select auth.uid()) = user_id);

create function reading_internal.record_book_progress()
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
    if new.current_page = 0 then
      return new;
    end if;
    starting_page := new.current_page;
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

revoke all on function reading_internal.record_book_progress() from public, anon, authenticated;

create trigger record_book_progress
  after insert or update of current_page on public.books
  for each row execute function reading_internal.record_book_progress();

create function public.reading_page_statistics()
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
  daily_pages as (
    select
      history.reading_date,
      greatest(history.current_page - history.start_page, 0) as pages,
      periods.*
    from public.reading_history history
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

revoke all on function public.reading_page_statistics() from public, anon, authenticated;
grant execute on function public.reading_page_statistics() to authenticated;

notify pgrst, 'reload schema';

commit;
