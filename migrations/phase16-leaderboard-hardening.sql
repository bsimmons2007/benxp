-- Phase 16: leaderboard hardening
-- 1) Opted-out profiles were readable by every signed-in user via public_profiles_select_all. Drop it;
--    "Public profiles readable by authenticated users" (is_public OR own row) remains the single select policy.
drop policy if exists public_profiles_select_all on public.public_profiles;

-- 2) total_xp overflowed at 2.1 billion (int4).
alter table public.public_profiles alter column total_xp type bigint;

-- 3) Display names must be unique ignoring case (previously case-sensitive, so "Ben" and "ben" could coexist).
create unique index if not exists public_profiles_display_name_ci
  on public.public_profiles (lower(display_name));

-- 4) Overlapping legacy policies: "Users manage own profile" (ALL) already covers insert/update/delete own.
drop policy if exists public_profiles_insert_own on public.public_profiles;
drop policy if exists public_profiles_update_own on public.public_profiles;
drop policy if exists public_profiles_delete_own on public.public_profiles;
