-- Personal API tokens for the read-only YouXP MCP connector (edge function youxp-mcp).
-- Only the SHA-256 hash is stored; the raw token is shown once in Settings.
create table if not exists public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'Claude',
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.api_tokens enable row level security;
drop policy if exists api_tokens_owner_select on public.api_tokens;
drop policy if exists api_tokens_owner_insert on public.api_tokens;
drop policy if exists api_tokens_owner_delete on public.api_tokens;
create policy api_tokens_owner_select on public.api_tokens for select using (auth.uid() = user_id);
create policy api_tokens_owner_insert on public.api_tokens for insert with check (auth.uid() = user_id);
create policy api_tokens_owner_delete on public.api_tokens for delete using (auth.uid() = user_id);
