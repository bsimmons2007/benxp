-- Phase 24: warm-up sets (lifting_log.set_type = 'warmup') earn no XP.
-- Patches the live get_xp_aggregates() in place so the rest of the function is untouched.
do $$
declare def text;
begin
  def := pg_get_functiondef('public.get_xp_aggregates(uuid, date)'::regprocedure);
  if def like '%set_type%' then return; end if;
  def := replace(def, 'from lifting_log where user_id = uid)', 'from lifting_log where user_id = uid and set_type <> ''warmup'')');
  def := replace(def, 'from lifting_log, y where user_id = uid and date >= y.jan1)', 'from lifting_log, y where user_id = uid and set_type <> ''warmup'' and date >= y.jan1)');
  execute def;
end $$;
