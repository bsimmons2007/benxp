-- Phase 18: let the client say which calendar year "season" means (its local Jan 1) instead of the server's UTC year.
-- Re-creates get_xp_aggregates(uid, jan1_in date default null) from the live definition, so no logic is retyped.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.get_xp_aggregates(uuid)'::regprocedure);
  if position('get_xp_aggregates(uid uuid)' in d) = 0 or position('date_trunc(''year'', now())::date as jan1' in d) = 0 then
    raise exception 'unexpected function definition';
  end if;
  d := replace(d, 'get_xp_aggregates(uid uuid)', 'get_xp_aggregates(uid uuid, jan1_in date DEFAULT NULL::date)');
  d := replace(d, 'select date_trunc(''year'', now())::date as jan1', 'select coalesce(jan1_in, date_trunc(''year'', now())::date) as jan1');
  execute 'drop function public.get_xp_aggregates(uuid)';
  execute d;
end $$;
