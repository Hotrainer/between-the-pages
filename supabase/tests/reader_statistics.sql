begin;

insert into auth.users (id) values ('10000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
insert into public.books (id, user_id, title, total_pages) values
  ('20000000-0000-0000-0000-000000000001', auth.uid(), 'First book', 500),
  ('20000000-0000-0000-0000-000000000002', auth.uid(), 'Second book', 500);

create function pg_temp.log_day(book uuid, day date, starting integer, ending integer)
returns void language sql as $$
  insert into public.reading_history (user_id, book_id, reading_date, start_page, current_page, total_pages, updated_at)
  values (auth.uid(), book, day, starting, ending, 500, statement_timestamp());
$$;

do $$
declare
  first_book uuid := '20000000-0000-0000-0000-000000000001';
  second_book uuid := '20000000-0000-0000-0000-000000000002';
  today date := (statement_timestamp() at time zone 'Europe/Kyiv')::date;
  stats record;
begin
  select * into stats from public.reader_statistics();
  if stats.streak_days <> 0 or stats.best_day is not null or stats.best_day_pages is not null then
    raise exception 'Zero-page baselines produced a reading record: %', stats;
  end if;

  delete from public.reading_history where user_id = auth.uid();
  perform pg_temp.log_day(first_book, date '2026-12-02', 0, 200);
  select * into stats from public.reader_statistics();
  if stats.best_day is not null then raise exception 'Launch day won: %', stats; end if;

  perform pg_temp.log_day(first_book, date '2026-12-03', 200, 235);
  perform pg_temp.log_day(first_book, date '2026-12-04', 235, 245);
  perform pg_temp.log_day(second_book, date '2026-12-04', 40, 65);
  select * into stats from public.reader_statistics();
  if (stats.best_day, stats.best_day_pages) is distinct from (date '2026-12-04', 35::bigint) then
    raise exception 'Expected latest tied day across both books: %', stats;
  end if;

  delete from public.reading_history where user_id = auth.uid();
  perform pg_temp.log_day(first_book, today - 4, 0, 5);
  perform pg_temp.log_day(first_book, today - 3, 5, 4);
  perform pg_temp.log_day(first_book, today - 2, 4, 9);
  select * into stats from public.reader_statistics();
  if stats.streak_days <> 0 then raise exception 'Expired streak: %', stats; end if;

  perform pg_temp.log_day(first_book, today - 1, 9, 10);
  perform pg_temp.log_day(second_book, today, 70, 70);
  select * into stats from public.reader_statistics();
  if stats.streak_days <> 2 then raise exception 'Streak through yesterday: %', stats; end if;

  perform pg_temp.log_day(first_book, today, 10, 20);
  select * into stats from public.reader_statistics();
  if stats.streak_days <> 3 then raise exception 'Streak through today: %', stats; end if;

  perform pg_temp.log_day(second_book, today - 3, 0, 3);
  select * into stats from public.reader_statistics();
  if stats.streak_days <> 5 then raise exception 'Backfilled streak: %', stats; end if;
end;
$$;

rollback;
