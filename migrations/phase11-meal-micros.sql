-- Fiber, sugar and sodium per meal (nullable; older rows stay empty).
-- Paste into the Supabase SQL Editor. Until it runs, the app logs meals without these three fields.
alter table public.meals
  add column if not exists fiber_g numeric,
  add column if not exists sugar_g numeric,
  add column if not exists sodium_mg numeric;
