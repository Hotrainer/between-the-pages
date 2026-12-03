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
    starting_page := 0;
  else
    if new.current_page = old.current_page then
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

-- Serialize corrections with ordinary shelf updates by locking the owned book.
-- History stays read-only to clients; only this owner-checked RPC can edit it.
create function public.correct_reading_entry(
  target_book_id uuid,
  target_date date,
  corrected_page integer,
  expected_page integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  owned_book public.books%rowtype;
  entry public.reading_history%rowtype;
  latest_date date;
begin
  select * into owned_book from public.books
    where id = target_book_id and user_id = owner_id for update;
  if not found then
    raise exception 'Reading entry not found' using errcode = '42501';
  end if;

  select * into entry from public.reading_history
    where user_id = owner_id and book_id = target_book_id and reading_date = target_date;
  if not found then
    raise exception 'Reading entry not found' using errcode = '22023';
  end if;
  if expected_page is null or entry.current_page <> expected_page then
    raise exception 'Reading entry changed. Reload the calendar and try again.' using errcode = '40001';
  end if;
  if corrected_page is null or corrected_page < 0 or corrected_page > entry.total_pages then
    raise exception 'Page must be within the entry total' using errcode = '22023';
  end if;

  select max(reading_date) into latest_date from public.reading_history
    where user_id = owner_id and book_id = target_book_id;
  if target_date = latest_date and corrected_page > owned_book.total_pages then
    raise exception 'Page exceeds the book total' using errcode = '22023';
  end if;

  update public.reading_history
    set current_page = corrected_page, updated_at = statement_timestamp()
    where user_id = owner_id and book_id = target_book_id and reading_date = target_date;

  if target_date = latest_date then
    update public.books set
      current_page = corrected_page,
      status = case
        when corrected_page = total_pages then 'finished'
        when corrected_page = 0 and status = 'want' then 'want'
        else 'reading'
      end
    where id = target_book_id and user_id = owner_id;
  end if;
end;
$$;

revoke all on function public.correct_reading_entry(uuid, date, integer, integer) from public, anon, authenticated;
grant execute on function public.correct_reading_entry(uuid, date, integer, integer) to authenticated;

notify pgrst, 'reload schema';

commit;
