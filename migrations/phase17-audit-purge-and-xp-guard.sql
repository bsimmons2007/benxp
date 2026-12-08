-- Phase 17
-- 1) Audit log rows hold IP + user agent: purge after 90 days (matches the privacy policy wording).
select cron.schedule('purge-audit-log', '17 3 * * *', $cron$delete from public.user_audit_log where created_at < now() - interval '90 days'$cron$);

-- 2) Leaderboard XP plausibility guard. XP is computed client-side (rates live in TS), so the database cannot
--    recompute it; instead reject totals that no amount of logged activity could produce.
create or replace function public.check_profile_xp() returns trigger
language plpgsql as $$
declare
  n bigint;
  rows_total bigint := 0;
  t text;
begin
  if new.total_xp is null or new.total_xp <= 0 then return new; end if;
  foreach t in array array['lifting_log','pr_history','skate_sessions','fortnite_games','books','sleep_log','cardio_sessions','goals','challenges','mood_log','body_measurements','water_log','basketball_sessions','pickleball_games','golf_rounds','disc_golf_rounds','hiking_sessions','table_tennis_games','chess_games','volleyball_sessions','spikeball_games','pool_games','meals'] loop
    execute format('select count(*) from public.%I where user_id = $1', t) into n using new.user_id;
    rows_total := rows_total + n;
  end loop;
  if new.total_xp > 5000 + 3000 * rows_total then
    raise exception 'total_xp is not plausible for the logged activity';
  end if;
  return new;
end $$;

drop trigger if exists public_profiles_xp_guard on public.public_profiles;
create trigger public_profiles_xp_guard before insert or update of total_xp on public.public_profiles
  for each row execute function public.check_profile_xp();
