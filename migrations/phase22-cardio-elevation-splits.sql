-- Phase 22: elevation gain and run splits live on the cardio row (splits were device-local before).
alter table public.cardio_sessions add column if not exists elevation_gain_ft numeric check (elevation_gain_ft is null or (elevation_gain_ft >= 0 and elevation_gain_ft <= 60000));
alter table public.cardio_sessions add column if not exists splits text;
