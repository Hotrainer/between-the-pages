-- Run after all migrations in a disposable PostgreSQL/Supabase database.
begin;
insert into auth.users (id) values ('70000000-0000-0000-0000-000000000001');
insert into reading_internal.approved_readers (user_id) values ('70000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub', '70000000-0000-0000-0000-000000000001', true);
set local role authenticated;

insert into public.books (title, total_pages) values ('Tag boundaries', 1);
update public.books set tags = array(
  select repeat('📚', 48) || lpad(i::text, 2, '0') from generate_series(1, 20) as i
) where title = 'Tag boundaries';

do $$
declare
  invalid_tags text[];
  failed_constraint text;
begin
  for invalid_tags in
    select tags from (values
      (array['']), (array['  ']), (array[E'\t']), (array[null]::text[]),
      (array[' fiction']), (array[U&'fiction\00A0']),
      (array[repeat('📚', 51)]), (array['Fiction', 'fiction']),
      (array[['fiction', 'history']])
    ) as examples(tags)
  loop
    begin
      insert into public.books (title, total_pages, tags) values ('Invalid tags', 1, invalid_tags);
      raise exception 'Accepted invalid tags: %', invalid_tags;
    exception when check_violation then
      get stacked diagnostics failed_constraint = constraint_name;
      if failed_constraint <> 'books_tags_valid' then raise; end if;
    end;
  end loop;

  begin
    update public.books set tags = array['memoir', 'memoir'] where title = 'Tag boundaries';
    raise exception 'Accepted duplicate tags on update';
  exception when check_violation then
    get stacked diagnostics failed_constraint = constraint_name;
    if failed_constraint <> 'books_tags_valid' then raise; end if;
  end;

  begin
    update public.books set tags = array(select i::text from generate_series(1, 21) as i)
    where title = 'Tag boundaries';
    raise exception 'Accepted more than 20 distinct tags';
  exception when check_violation then null;
  end;
end;
$$;
rollback;
