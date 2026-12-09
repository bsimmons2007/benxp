-- Phase 19: account deletion leaves nothing behind.
-- meals.user_id was created without a foreign key (phase7), so phase15 never re-pointed it and
-- deleting the auth user orphaned those rows. Clean orphans, add the cascading FK, and make
-- delete_my_account() sweep every public table that has a user_id column before removing the user.

do $$
begin
  if to_regclass('public.meals') is not null then
    delete from public.meals m where not exists (select 1 from auth.users u where u.id = m.user_id);
    if not exists (
      select 1 from pg_constraint c
      where c.conrelid = 'public.meals'::regclass and c.contype = 'f' and c.confrelid = 'auth.users'::regclass
    ) then
      alter table public.meals
        add constraint meals_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
    end if;
  end if;
end $$;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare r record;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  for r in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'user_id' and t.table_type = 'BASE TABLE'
  loop
    execute format('delete from public.%I where user_id = $1', r.table_name) using auth.uid();
  end loop;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
