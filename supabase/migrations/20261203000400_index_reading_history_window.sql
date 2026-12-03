begin;

-- Backfill the window index for databases that already ran reading_calendar.
create index if not exists reading_history_user_book_date
  on public.reading_history (user_id, book_id, reading_date);

commit;
