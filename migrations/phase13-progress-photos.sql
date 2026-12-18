-- ============================================================
-- Phase 13 - Progress photos (private bucket + metadata table)
-- Run this in the Supabase SQL Editor. Safe to re-run.
-- The app works without it: the Progress photos card shows a setup note.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.progress_photos (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date       date NOT NULL,
  path       text NOT NULL,
  note       text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS progress_photos_user_date_idx ON public.progress_photos (user_id, date DESC);
ALTER TABLE public.progress_photos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "progress_photos owner" ON public.progress_photos;
CREATE POLICY "progress_photos owner" ON public.progress_photos
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('progress-photos', 'progress-photos', false, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "progress photos read own" ON storage.objects;
CREATE POLICY "progress photos read own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'progress-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "progress photos write own" ON storage.objects;
CREATE POLICY "progress photos write own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'progress-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "progress photos delete own" ON storage.objects;
CREATE POLICY "progress photos delete own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'progress-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
