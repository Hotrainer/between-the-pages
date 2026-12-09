begin;
insert into auth.users (id) values ('90000000-0000-0000-0000-000000000001'), ('90000000-0000-0000-0000-000000000002');
insert into reading_internal.approved_readers (user_id) values ('90000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000001', true);

insert into public.books (id, title, total_pages, current_page, status) values
  ('91000000-0000-0000-0000-000000000001', 'On the shelf', 100, 40, 'reading'),
  ('91000000-0000-0000-0000-000000000002', 'Started before tracking', 100, 90, 'reading'),
  ('91000000-0000-0000-0000-000000000003', 'Unread', 100, 0, 'want');
insert into public.books (id, user_id, title, total_pages) values
  ('91000000-0000-0000-0000-000000000004', '90000000-0000-0000-0000-000000000002', 'Other shelf', 100);

delete from public.reading_history where book_id = '91000000-0000-0000-0000-000000000002';
update public.reading_history set reading_date = reading_date - 1
  where book_id = '91000000-0000-0000-0000-000000000003';

set local role authenticated;
do $$
declare
  today_kyiv date := (statement_timestamp() at time zone 'Europe/Kyiv')::date;
  book uuid := '91000000-0000-0000-0000-000000000001';
  legacy uuid := '91000000-0000-0000-0000-000000000002';
  unread uuid := '91000000-0000-0000-0000-000000000003';
  other_book uuid := '91000000-0000-0000-0000-000000000004';
begin
  if has_function_privilege('anon', 'public.add_lost_pages(uuid,date,integer,integer)', 'EXECUTE') then
    raise exception 'Anonymous backfill allowed';
  end if;

  perform public.add_lost_pages(book, today_kyiv - 3, 12, null);
  if not exists (select from public.reading_history where book_id = book and reading_date = today_kyiv - 3
    and start_page = 28 and current_page = 40) then raise exception 'Opening balance counted as reading'; end if;
  update public.books set current_page = 60 where id = book;
  perform public.add_lost_pages(book, today_kyiv - 1, 15, null);
  if (select current_page from public.books where id = book) <> 60 then raise exception 'Later progress overwritten'; end if;
  if (select today from public.reading_page_statistics()) <> 5
    or (select sum(pages) from public.reading_language_statistics('today')) is distinct from 5::bigint then
    raise exception 'Yesterday’s 15 pages still counted today';
  end if;

  perform public.add_lost_pages(legacy, today_kyiv - 1, 10, null);
  if not exists (select from public.books where id = legacy and current_page = 100 and status = 'finished')
    or not exists (select from public.reading_history where book_id = legacy and start_page = 90 and current_page = 100)
    or exists (select from public.reading_history where book_id = legacy and reading_date = today_kyiv)
    then raise exception 'Latest backfill should finish the book yesterday'; end if;

  perform public.add_lost_pages(unread, today_kyiv - 1, 4, 0);
  perform public.add_lost_pages(unread, today_kyiv - 1, 3, 4);
  if not exists (select from public.books where id = unread and current_page = 7 and status = 'reading')
    then raise exception 'Additional reading on existing day lost'; end if;

  begin
    perform public.add_lost_pages(book, today_kyiv - 1, 15, null);
    raise exception 'Retried insert added pages twice';
  exception when serialization_failure then null;
  end;
  begin
    perform public.add_lost_pages(unread, today_kyiv - 1, 3, 4);
    raise exception 'Retried update added pages twice';
  exception when serialization_failure then null;
  end;
  begin
    perform public.add_lost_pages(book, today_kyiv, 1, 60);
    raise exception 'Current date accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.add_lost_pages(book, today_kyiv + 1, 1, null);
    raise exception 'Future date accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.add_lost_pages(book, today_kyiv - 1, 0, 55);
    raise exception 'Zero pages accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.add_lost_pages(book, today_kyiv - 2, 2147483647, null);
    raise exception 'Excess pages accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.add_lost_pages(other_book, today_kyiv - 1, 2, null);
    raise exception 'Modified another shelf';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
