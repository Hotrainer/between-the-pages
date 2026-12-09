begin;

-- Every account requires an explicit grant, including accounts that already exist.
create table reading_internal.approved_readers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  is_admin boolean not null default false
);

alter table reading_internal.approved_readers enable row level security;
revoke all on reading_internal.approved_readers from public, anon, authenticated;

create function public.reading_access()
returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select case when is_admin then 'admin' else 'reader' end
    from reading_internal.approved_readers
    where user_id = (select auth.uid())
  ), 'pending');
$$;

create policy "Approved readers only" on public.books
  as restrictive for all to authenticated
  using ((select public.reading_access()) <> 'pending');

create policy "Approved readers only" on public.reading_notes
  as restrictive for all to authenticated
  using ((select public.reading_access()) <> 'pending');

create policy "Approved readers only" on public.reading_history
  as restrictive for select to authenticated
  using ((select public.reading_access()) <> 'pending');

-- History edits run with elevated privileges, so guard these entry points too.
alter function public.correct_reading_entry(uuid, date, integer, integer) set schema reading_internal;
alter function public.add_lost_pages(uuid, date, integer, integer) set schema reading_internal;

create function public.correct_reading_entry(
  target_book_id uuid, target_date date, corrected_page integer, expected_page integer
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.reading_access() = 'pending' then
    raise exception 'Reading access requires approval.' using errcode = '42501';
  end if;
  perform reading_internal.correct_reading_entry(target_book_id, target_date, corrected_page, expected_page);
end;
$$;

create function public.add_lost_pages(
  target_book_id uuid, target_date date, pages_read integer, expected_page integer
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.reading_access() = 'pending' then
    raise exception 'Reading access requires approval.' using errcode = '42501';
  end if;
  perform reading_internal.add_lost_pages(target_book_id, target_date, pages_read, expected_page);
end;
$$;

create function public.pending_readers()
returns table (id uuid, email text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.reading_access() <> 'admin' then
    raise exception 'Only administrators can review requests.' using errcode = '42501';
  end if;

  return query
    select account.id, account.email::text
    from auth.users account
    where account.email is not null and account.email_confirmed_at is not null
      and not exists (select 1 from reading_internal.approved_readers where user_id = account.id)
    order by account.created_at, account.id;
end;
$$;

create function public.approve_reader(reader_id uuid, reader_email text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.reading_access() <> 'admin' then
    raise exception 'Only administrators can approve requests.' using errcode = '42501';
  end if;

  -- Approve the verified email shown to the administrator.
  perform 1 from auth.users
  where id = reader_id and email = reader_email and email_confirmed_at is not null
  for share;
  if not found then
    raise exception 'The verified account changed. Reload the requests.' using errcode = '22023';
  end if;

  insert into reading_internal.approved_readers (user_id) values (reader_id)
  on conflict (user_id) do nothing;
end;
$$;

revoke all on function reading_internal.correct_reading_entry(uuid, date, integer, integer),
  reading_internal.add_lost_pages(uuid, date, integer, integer) from public, anon, authenticated;

revoke all on function public.reading_access(), public.pending_readers(), public.approve_reader(uuid, text),
  public.correct_reading_entry(uuid, date, integer, integer), public.add_lost_pages(uuid, date, integer, integer)
  from public, anon, authenticated;
grant execute on function public.reading_access(), public.pending_readers(), public.approve_reader(uuid, text),
  public.correct_reading_entry(uuid, date, integer, integer), public.add_lost_pages(uuid, date, integer, integer)
  to authenticated;

notify pgrst, 'reload schema';

commit;
