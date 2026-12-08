-- Ledger sport pages: optional columns the new logs write. Safe to re-run.
-- The app degrades gracefully (silently drops these fields) until this has been run.

-- Pickleball: doubles partner (Add card + "With Sam" history rows)
alter table pickleball_games add column if not exists partner text;

-- Chess: opponent ELO (Add card + "Win vs 1310" history rows)
alter table chess_games add column if not exists opponent_rating integer;

-- Basketball: optional game result so a box score can be a win or a loss (null = practice / shootaround)
alter table basketball_sessions add column if not exists win boolean;
alter table basketball_sessions add column if not exists my_score integer;
alter table basketball_sessions add column if not exists opp_score integer;

-- Volleyball: allow the Grass format next to Indoor / Sand (Beach). Drops a format check constraint only if one exists.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'volleyball_sessions'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%format%'
  loop
    execute format('alter table volleyball_sessions drop constraint %I', c.conname);
  end loop;
end $$;
