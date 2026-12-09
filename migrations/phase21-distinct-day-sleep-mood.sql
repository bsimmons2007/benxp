-- Phase 21: sleep and mood XP count distinct days, so a second log on the same date (a duplicate or a
-- double-tap) cannot earn XP twice. Sleep quality counts a day when its longest non-nap sleep is >= 7h.
-- Re-creates get_xp_aggregates from the live definition; client fallback (aggregatesFromRawRows) and the
-- edge function recap were changed in the same commit.
do $$
declare d text;
begin
  select pg_get_functiondef('public.get_xp_aggregates(uuid,date)'::regprocedure) into d;
  d := replace(d, '(select count(*) from sleep_log where user_id = uid and not is_nap),', '(select count(distinct date) from sleep_log where user_id = uid and not is_nap),');
  d := replace(d, '(select count(*) from sleep_log, y where user_id = uid and not is_nap and date >= y.jan1),', '(select count(distinct date) from sleep_log, y where user_id = uid and not is_nap and date >= y.jan1),');
  d := replace(d, '(select count(*) from sleep_log where user_id = uid and not is_nap and coalesce(hours_slept, 0) >= 7),', '(select count(*) from (select date from sleep_log where user_id = uid and not is_nap group by date having max(coalesce(hours_slept, 0)) >= 7) q),');
  d := replace(d, '(select count(*) from sleep_log, y where user_id = uid and not is_nap and coalesce(hours_slept, 0) >= 7 and date >= y.jan1)', '(select count(*) from (select date from sleep_log, y where user_id = uid and not is_nap and date >= y.jan1 group by date having max(coalesce(hours_slept, 0)) >= 7) q)');
  d := replace(d, '(select count(*) from mood_log where user_id = uid),', '(select count(distinct date) from mood_log where user_id = uid),');
  d := replace(d, '(select count(*) from mood_log, y where user_id = uid and date >= y.jan1),', '(select count(distinct date) from mood_log, y where user_id = uid and date >= y.jan1),');
  if position('count(distinct date) from sleep_log where' in d) = 0 or position('count(distinct date) from mood_log where' in d) = 0 then
    raise exception 'get_xp_aggregates definition did not match; nothing changed';
  end if;
  execute d;
end $$;
