-- ============================================================
-- Phase 12 - Workout session record (title, duration, volume, notes)
-- Run this in the Supabase SQL Editor (youxp project).
-- Safe to re-run. The app works without it: sessions are simply not saved
-- and the Recent workouts card stays hidden until this has run.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.workout_sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date          date NOT NULL,
  title         text,
  notes         text,
  started_at    timestamptz,
  ended_at      timestamptz,
  duration_secs integer,
  total_volume  numeric,
  set_count     integer,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS workout_sessions_user_date_idx ON public.workout_sessions (user_id, date DESC);

ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "workout_sessions owner" ON public.workout_sessions;
CREATE POLICY "workout_sessions owner" ON public.workout_sessions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

ALTER TABLE public.lifting_log
  ADD COLUMN IF NOT EXISTS session_id uuid REFERENCES public.workout_sessions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS lifting_log_session_idx ON public.lifting_log (session_id);
