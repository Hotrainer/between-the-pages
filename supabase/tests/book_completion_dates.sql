begin;
insert into auth.users (id) values ('92000000-0000-0000-0000-000000000001');
insert into reading_internal.approved_readers (user_id) values ('92000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub', '92000000-0000-0000-0000-000000000001', true);

insert into public.books (title, current_page, total_pages, status)
values ('Calendar correction', 8, 10, 'reading'), ('Missed reading', 9, 10, 'reading');
update public.reading_history set reading_date = reading_date - 2
  where book_id = (select id from public.books where title = 'Calendar correction');
delete from public.reading_history
  where book_id = (select id from public.books where title = 'Missed reading');

set local role authenticated;
do $$
declare
  today_kyiv date := (statement_timestamp() at time zone 'Europe/Kyiv')::date;
  book uuid;
  corrected uuid := (select id from public.books where title = 'Calendar correction');
  missed uuid := (select id from public.books where title = 'Missed reading');
begin
  insert into public.books (title, current_page, total_pages, status)
    values ('Already read', 10, 10, 'finished') returning id into book;
  if (select finished_on from public.books where id = book) is distinct from today_kyiv then
    raise exception 'A book added as finished should record today’s date';
  end if;

  perform public.correct_reading_entry(corrected, today_kyiv - 2, 10, 8);
  if (select finished_on from public.books where id = corrected) is distinct from today_kyiv - 2 then
    raise exception 'Finishing through a correction should use the entry date';
  end if;

  update public.books set title = 'Renamed book', current_page = 11, total_pages = 11, status = 'finished'
    where id = corrected;
  if (select finished_on from public.books where id = corrected) is distinct from today_kyiv - 2 then
    raise exception 'Editing a finished book should preserve its completion date';
  end if;

  update public.books set current_page = 9, status = 'reading' where id = corrected;
  if (select finished_on from public.books where id = corrected) is not null then
    raise exception 'Reopening a book should clear its completion date';
  end if;
  update public.books set current_page = 11, status = 'finished' where id = corrected;
  if (select finished_on from public.books where id = corrected) is distinct from today_kyiv then
    raise exception 'Finishing a reopened book should record today’s date';
  end if;

  perform public.add_lost_pages(missed, today_kyiv - 1, 1, null);
  if (select finished_on from public.books where id = missed) is distinct from today_kyiv - 1 then
    raise exception 'Finishing through missed reading should use the entry date';
  end if;
end;
$$;
rollback;
