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

drop trigger record_book_progress on public.books;
create trigger record_book_progress
  after insert or update of current_page, total_pages on public.books
  for each row execute function reading_internal.record_book_progress();

commit;
