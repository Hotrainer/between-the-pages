begin;

create table public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 250),
  author text not null default '' check (char_length(author) <= 200),
  total_pages integer not null check (total_pages between 1 and 1000000),
  current_page integer not null default 0 check (current_page between 0 and total_pages),
  status text not null default 'want' check (status in ('want', 'reading', 'finished')),
  rating smallint check (rating between 1 and 5),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  check (
    (status = 'want' and current_page = 0)
    or (status = 'reading' and current_page < total_pages)
    or (status = 'finished' and current_page = total_pages)
  )
);

create index books_owner_created on public.books (user_id, created_at desc, id desc);

create table public.reading_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id uuid not null,
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  foreign key (book_id, user_id) references public.books (id, user_id) on delete cascade
);

create index reading_notes_owner_book on public.reading_notes (user_id, book_id, created_at, id);

alter table public.books enable row level security;
alter table public.reading_notes enable row level security;

revoke all on public.books, public.reading_notes from public, anon, authenticated;
grant select, delete on public.books, public.reading_notes to authenticated;
grant insert (title, author, total_pages, current_page, status, rating, tags),
      update (title, author, total_pages, current_page, status, rating, tags)
  on public.books to authenticated;
grant insert (book_id, body), update (body) on public.reading_notes to authenticated;

create policy "Read own books" on public.books
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own books" on public.books
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own books" on public.books
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Remove own books" on public.books
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Read own notes" on public.reading_notes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own notes" on public.reading_notes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own notes" on public.reading_notes
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Remove own notes" on public.reading_notes
  for delete to authenticated using ((select auth.uid()) = user_id);

commit;
