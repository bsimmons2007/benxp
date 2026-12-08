-- Optional: lets Settings > Privacy > "Allow follows" be read by other clients.
-- The app already degrades gracefully (pref only) until this runs.
alter table public.public_profiles
  add column if not exists allow_follows boolean not null default true;
