begin;

alter table public.books
  add column finished_on date check (finished_on is null or status = 'finished');

-- The latest completed snapshot can supply a date for existing books.
update public.books book
set finished_on = (
  select case when history.current_page = history.total_pages then history.reading_date end
  from public.reading_history history
  where history.user_id = book.user_id and history.book_id = book.id
  order by history.reading_date desc
  limit 1
)
where book.status = 'finished';

create function reading_internal.record_book_completion()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  completion_date date;
begin
  if new.status <> 'finished' then
    new.finished_on := null;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.status = 'finished' then
      new.finished_on := old.finished_on;
      return new;
    end if;

    -- The calendar writes its dated snapshot before updating the book in the
    -- same statement. An ordinary shelf save writes progress after this trigger.
    select case when history.updated_at = statement_timestamp() and history.current_page = new.current_page
      then history.reading_date end
    into completion_date
    from public.reading_history history
    where history.user_id = new.user_id and history.book_id = new.id
    order by history.reading_date desc
    limit 1;
  end if;

  new.finished_on := coalesce(completion_date, (statement_timestamp() at time zone 'Europe/Kyiv')::date);
  return new;
end;
$$;

revoke all on function reading_internal.record_book_completion() from public, anon, authenticated;

create trigger record_book_completion
  before insert or update of status on public.books
  for each row execute function reading_internal.record_book_completion();

notify pgrst, 'reload schema';

commit;
