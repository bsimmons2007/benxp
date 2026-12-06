-- Cron auth without handling the service role key.
-- A random secret lives in a table nobody but the service role / postgres can
-- read (RLS on, no policies). The hourly cron sends it as the bearer token and
-- send-notifications accepts it (or the service role key) -- see index.ts.
create table if not exists public.cron_auth (
  id int primary key default 1 check (id = 1),
  secret text not null
);
alter table public.cron_auth enable row level security;
revoke all on public.cron_auth from anon, authenticated;

insert into public.cron_auth (id, secret)
values (1, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (id) do nothing;

select cron.unschedule(jobid) from cron.job where jobname = 'youxp-send-notifications';
select cron.schedule(
  'youxp-send-notifications',
  '0 * * * *',
  $$
  select net.http_post(
    url     := 'https://vgizwizpqfjcptyyfmvi.functions.supabase.co/send-notifications',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || (select secret from public.cron_auth where id = 1)
    ),
    body    := '{}'::jsonb
  );
  $$
);
