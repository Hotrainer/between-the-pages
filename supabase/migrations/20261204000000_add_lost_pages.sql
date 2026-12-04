begin;

create function public.add_lost_pages(
  target_book_id uuid,
  target_date date,
  pages_read integer,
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
  later_entry public.reading_history%rowtype;
  previous_entry public.reading_history%rowtype;
  starting_page integer;
  page_limit integer;
  ending_page integer;
begin
  select * into owned_book from public.books
    where id = target_book_id and user_id = owner_id for update;
  if not found then
    raise exception 'Book not found.' using errcode = '42501';
  end if;
  if target_date is null or target_date >= (statement_timestamp() at time zone 'Europe/Kyiv')::date then
    raise exception 'Select a past day in the calendar.' using errcode = '22023';
  end if;
  if pages_read is null or pages_read < 1 then
    raise exception 'Enter a positive number of pages.' using errcode = '22023';
  end if;

  select * into entry from public.reading_history
    where user_id = owner_id and book_id = target_book_id and reading_date = target_date;
  if entry.current_page is distinct from expected_page then
    raise exception 'Reading entry changed.' using errcode = '40001';
  end if;

  if entry.book_id is not null then
    if pages_read > entry.total_pages - entry.current_page then
      raise exception 'Adding these pages would exceed the saved book length of % pages.', entry.total_pages using errcode = '22023';
    end if;
    perform public.correct_reading_entry(target_book_id, target_date, entry.current_page + pages_read, expected_page);
    return;
  end if;

  select * into previous_entry from public.reading_history
    where user_id = owner_id and book_id = target_book_id and reading_date < target_date
    order by reading_date desc limit 1;
  select * into later_entry from public.reading_history
    where user_id = owner_id and book_id = target_book_id and reading_date > target_date
    order by reading_date limit 1;

  -- Before the first snapshot, attribute pages already in its opening balance
  -- to the missed day. The remaining opening balance is still untracked.
  starting_page := case
    when previous_entry.book_id is not null then previous_entry.current_page
    when later_entry.book_id is not null then greatest(later_entry.start_page - pages_read, 0)
    else owned_book.current_page
  end;
  page_limit := case when later_entry.book_id is null then owned_book.total_pages
    else coalesce(previous_entry.total_pages, later_entry.total_pages) end;
  if pages_read > page_limit - starting_page then
    raise exception 'Adding these pages would exceed the book length of % pages.', page_limit using errcode = '22023';
  end if;
  ending_page := starting_page + pages_read;

  insert into public.reading_history (user_id, book_id, reading_date, start_page, current_page, total_pages, updated_at)
    values (owner_id, target_book_id, target_date, starting_page, ending_page, page_limit, statement_timestamp());

  if later_entry.book_id is null then
    update public.books set current_page = ending_page,
      status = case when ending_page = total_pages then 'finished' else 'reading' end
      where id = target_book_id and user_id = owner_id;
  end if;
end;
$$;

revoke all on function public.add_lost_pages(uuid, date, integer, integer) from public, anon, authenticated;
grant execute on function public.add_lost_pages(uuid, date, integer, integer) to authenticated;
notify pgrst, 'reload schema';

commit;
