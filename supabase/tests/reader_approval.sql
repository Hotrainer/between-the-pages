-- Run after all migrations in a disposable PostgreSQL/Supabase database.
begin;

insert into auth.users (id, email, email_confirmed_at, created_at) values
  ('81000000-0000-0000-0000-000000000001', 'owner@example.invalid', now(), now()),
  ('81000000-0000-0000-0000-000000000002', 'friend@example.invalid', now(), now()),
  ('81000000-0000-0000-0000-000000000003', 'unverified@example.invalid', null, now());
insert into reading_internal.approved_readers (user_id, is_admin)
  values ('81000000-0000-0000-0000-000000000001', true);

insert into public.books (id, user_id, title, total_pages) values
  ('82000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000001', 'Owner book', 10),
  ('82000000-0000-0000-0000-000000000002', '81000000-0000-0000-0000-000000000002', 'Friend book', 10);
insert into public.reading_notes (user_id, book_id, body) values
  ('81000000-0000-0000-0000-000000000002', '82000000-0000-0000-0000-000000000002', 'Friend note');

create function pg_temp.expect_denied(command text) returns void language plpgsql as $$
begin
  execute command;
  raise exception 'Expected permission denied for %', command;
exception when insufficient_privilege then null;
end;
$$;

set local role anon;
select pg_temp.expect_denied('select public.reading_access()');
select pg_temp.expect_denied('select public.pending_readers()');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000002', true);
do $$ begin
  if public.reading_access() <> 'pending' then raise exception 'New reader was approved by default'; end if;
  if exists (select from public.books) or exists (select from public.reading_notes)
    or exists (select from public.reading_history) then
    raise exception 'Pending reader can see reading data';
  end if;
  update public.books set title = 'Pending edit';
  if found then raise exception 'Pending reader can edit books'; end if;
end $$;

select pg_temp.expect_denied($sql$ insert into public.books (title, total_pages) values ('Pending insert', 10) $sql$);
select pg_temp.expect_denied($sql$ insert into public.reading_notes (book_id, body) values ('82000000-0000-0000-0000-000000000002', 'Denied') $sql$);
select pg_temp.expect_denied($sql$ select public.correct_reading_entry('82000000-0000-0000-0000-000000000002', (now() at time zone 'Europe/Kyiv')::date, 2, 0) $sql$);
select pg_temp.expect_denied($sql$ select public.add_lost_pages('82000000-0000-0000-0000-000000000002', (now() at time zone 'Europe/Kyiv')::date - 1, 2, null) $sql$);
select pg_temp.expect_denied($sql$ select reading_internal.add_lost_pages('82000000-0000-0000-0000-000000000002', (now() at time zone 'Europe/Kyiv')::date - 1, 2, null) $sql$);
select pg_temp.expect_denied('select public.pending_readers()');
select pg_temp.expect_denied($sql$ select public.approve_reader(auth.uid(), 'friend@example.invalid') $sql$);

select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000001', true);
do $$ begin
  if public.reading_access() <> 'admin' then raise exception 'Owner cannot administer requests'; end if;
  if (select array_agg(email) from public.pending_readers() where id in (
    '81000000-0000-0000-0000-000000000002', '81000000-0000-0000-0000-000000000003'
  )) is distinct from array['friend@example.invalid'] then
    raise exception 'Only verified pending accounts should be listed';
  end if;
  begin
    perform public.approve_reader('81000000-0000-0000-0000-000000000003', 'unverified@example.invalid');
    raise exception 'Unverified email was approved';
  exception when invalid_parameter_value then null;
  end;
end $$;

select public.approve_reader('81000000-0000-0000-0000-000000000002', 'friend@example.invalid');
select public.approve_reader('81000000-0000-0000-0000-000000000002', 'friend@example.invalid');

select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000002', true);
do $$ begin
  if public.reading_access() <> 'reader' then raise exception 'Approved account cannot read'; end if;
  if (select array_agg(title) from public.books) is distinct from array['Friend book']
    or not exists (select from public.reading_notes where body = 'Friend note')
    or not exists (select from public.reading_history where book_id = '82000000-0000-0000-0000-000000000002') then
    raise exception 'Approved reader should see their own data only';
  end if;
  update public.books set current_page = 2, status = 'reading' where title = 'Friend book';
  if not found then raise exception 'Approved reader cannot save progress'; end if;
end $$;
select pg_temp.expect_denied('select public.pending_readers()');
select pg_temp.expect_denied($sql$ select public.approve_reader(auth.uid(), 'friend@example.invalid') $sql$);

rollback;
