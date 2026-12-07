begin;

alter table public.books
  drop constraint books_rating_check,
  add constraint books_rating_1_to_10_check check (rating between 1 and 10);

-- Preserve the share of the old five-star scale for existing ratings.
update public.books set rating = rating * 2 where rating is not null;

commit;
