-- Phase 23: lifting_log.set_type ('working' default, 'warmup', 'dropset', 'failure'). Warm-up rows never count as PRs.
alter table public.lifting_log add column if not exists set_type text not null default 'working' check (set_type in ('working','warmup','dropset','failure'));
