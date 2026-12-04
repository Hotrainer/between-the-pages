begin;

create function reading_internal.valid_book_tags(book_tags text[])
returns boolean
language sql immutable strict set search_path = ''
as $$
  select coalesce(array_ndims(book_tags), 1) = 1
    and cardinality(book_tags) = (
      select count(distinct lower(tag))
      from unnest(book_tags) as entries(tag)
      where char_length(tag) between 1 and 50
        -- Require the same trimmed form that the editor's String.trim() saves.
        and tag = btrim(tag, U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')
    );
$$;

-- Any role allowed to write books must be able to evaluate the check.
grant execute on function reading_internal.valid_book_tags(text[]) to public;

alter table public.books add constraint books_tags_valid
  check (reading_internal.valid_book_tags(tags));

commit;
