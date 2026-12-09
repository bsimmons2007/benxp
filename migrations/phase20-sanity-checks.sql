-- Phase 20: server-side sanity bounds so absurd values cannot farm XP (clients already cap these in the UI).
-- Idempotent; each constraint is skipped if the table/column is missing or the constraint exists.
do $$
declare spec text[]; t text; c text; cn text; expr text;
begin
  foreach spec slice 1 in array array[
    ['skate_sessions','miles','0','500'],
    ['cardio_sessions','distance_miles','0','500'],
    ['hiking_sessions','distance_miles','0','500'],
    ['water_log','oz','0','200'],
    ['fortnite_games','kills','0','100'],
    ['sleep_log','hours_slept','0','24']
  ] loop
    t := spec[1]; c := spec[2]; cn := t || '_' || c || '_sane';
    expr := format('%I >= %s and %I <= %s', c, spec[3], c, spec[4]);
    if to_regclass('public.' || t) is not null
       and exists (select 1 from information_schema.columns where table_schema='public' and table_name=t and column_name=c)
       and not exists (select 1 from pg_constraint where conname = cn) then
      execute format('alter table public.%I add constraint %I check (%s) not valid', t, cn, expr);
      execute format('alter table public.%I validate constraint %I', t, cn);
    end if;
  end loop;
end $$;
