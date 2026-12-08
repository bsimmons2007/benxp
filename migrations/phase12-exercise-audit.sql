-- Exercise library audit: fix wrong muscle mappings/modifiers, add missing popular exercises.
begin;

-- ── Group fixes ──────────────────────────────────────────────────────────────
update public.exercises set muscle_group = 'legs' where name = 'Cable Pull-Through';
update public.exercises set muscle_group = 'back' where name in ('Towel Pull-Up', 'Rope Climb');
update public.exercises set muscle_group = 'arms' where name = 'Ring Support Hold';

-- ── Modifier fixes: timed holds had multiplier 0 so they never scored ────────
update public.exercises set weight_multiplier = 0.35 where name = 'Hollow Hold';
update public.exercises set weight_multiplier = 0.30 where name = 'Isometric Hold';
update public.exercises set weight_multiplier = 0.50 where name = 'L-Sit';
update public.exercises set weight_multiplier = 0.40 where name = 'Wall Sit';
update public.exercises set weight_multiplier = 0.30 where name = 'Superman Hold';
update public.exercises set weight_multiplier = 0.40 where name = 'Ring Support Hold';
update public.exercises set weight_multiplier = 0.40 where name in ('Bar Hang', 'Dead Hang');

-- ── New exercises ────────────────────────────────────────────────────────────
insert into public.exercises (name, muscle_group, equipment, type, weight_multiplier)
select v.name, v.grp, v.eq, v.typ, v.wm
from (values
  ('Smith Machine Squat',          'legs',      'machine',    'compound',  0.90),
  ('Zercher Squat',                'legs',      'barbell',    'compound',  0.95),
  ('Lying Leg Curl',               'legs',      'machine',    'isolation', 0.45),
  ('Cable Glute Kickback',         'legs',      'cable',      'isolation', 0.30),
  ('Sled Push',                    'legs',      'machine',    'compound',  0.55),
  ('Reverse Hyperextension',       'back',      'machine',    'compound',  0.60),
  ('Smith Machine Bench Press',    'chest',     'machine',    'compound',  0.90),
  ('Machine Incline Press',        'chest',     'machine',    'compound',  0.85),
  ('Incline Push-Up',              'chest',     'bodyweight', 'compound',  0.45),
  ('Floor Press',                  'chest',     'barbell',    'compound',  0.85),
  ('Landmine Press',               'shoulders', 'barbell',    'compound',  0.65),
  ('Cable Front Raise',            'shoulders', 'cable',      'isolation', 0.30),
  ('Smith Machine Shoulder Press', 'shoulders', 'machine',    'compound',  0.80),
  ('Thruster',                     'shoulders', 'barbell',    'compound',  0.85),
  ('Inverted Row',                 'back',      'bodyweight', 'compound',  0.60),
  ('Machine Row',                  'back',      'machine',    'compound',  0.80),
  ('Wide-Grip Pull-Up',            'back',      'bodyweight', 'compound',  0.90),
  ('Reverse-Grip Lat Pulldown',    'back',      'cable',      'compound',  0.80),
  ('Muscle-Up',                    'back',      'bodyweight', 'compound',  1.00),
  ('Dumbbell Pullover',            'back',      'dumbbell',   'compound',  0.45),
  ('Power Clean',                  'back',      'barbell',    'primary_compound', 0.85),
  ('Assisted Chin-Up',             'back',      'assisted',   'compound',  1.00),
  ('Assisted Dip',                 'arms',      'assisted',   'compound',  0.75),
  ('Bench Dip',                    'arms',      'bodyweight', 'compound',  0.50),
  ('Cable Hammer Curl',            'arms',      'cable',      'isolation', 0.40),
  ('Machine Curl',                 'arms',      'machine',    'isolation', 0.40),
  ('Sit-Up',                       'core',      'bodyweight', 'isolation', 0.40),
  ('Mountain Climber',             'core',      'bodyweight', 'isolation', 0.30),
  ('Machine Crunch',               'core',      'machine',    'isolation', 0.35)
) as v(name, grp, eq, typ, wm)
where not exists (select 1 from public.exercises e where e.name = v.name);

-- ── Muscle activations (rewrites of wrong rows + rows for new exercises) ─────
create temp table _act (name text, muscle_key text, activation numeric) on commit drop;
insert into _act values
  -- rewrites
  ('Bench Press','chest_mid',.45),('Bench Press','chest_lower',.30),('Bench Press','chest_upper',.20),('Bench Press','triceps',.25),('Bench Press','delt_front',.20),('Bench Press','forearms',.05),
  ('Deadlift','glutes',.40),('Deadlift','hamstrings',.35),('Deadlift','lower_back',.35),('Deadlift','quads',.25),('Deadlift','traps',.25),('Deadlift','lats',.20),('Deadlift','forearms',.15),
  ('Sumo Deadlift','glutes',.40),('Sumo Deadlift','quads',.30),('Sumo Deadlift','hamstrings',.30),('Sumo Deadlift','lower_back',.25),('Sumo Deadlift','traps',.20),('Sumo Deadlift','lats',.15),('Sumo Deadlift','forearms',.10),
  ('Barbell Row','lats',.40),('Barbell Row','rhomboids',.30),('Barbell Row','traps',.15),('Barbell Row','biceps',.15),('Barbell Row','lower_back',.15),('Barbell Row','forearms',.10),
  ('Romanian Deadlift','hamstrings',.50),('Romanian Deadlift','glutes',.40),('Romanian Deadlift','lower_back',.25),('Romanian Deadlift','lats',.10),('Romanian Deadlift','forearms',.05),
  ('Hip Thrust','glutes',.75),('Hip Thrust','hamstrings',.30),('Hip Thrust','lower_back',.10),
  ('Face Pull','delt_rear',.55),('Face Pull','rhomboids',.25),('Face Pull','traps',.20),
  ('Pull-Up','lats',.55),('Pull-Up','biceps',.30),('Pull-Up','rhomboids',.15),('Pull-Up','forearms',.25),('Pull-Up','traps',.05),
  ('Chin-Up','lats',.45),('Chin-Up','biceps',.40),('Chin-Up','rhomboids',.15),('Chin-Up','forearms',.25),
  ('Assisted Pull-Up','lats',.55),('Assisted Pull-Up','biceps',.30),('Assisted Pull-Up','rhomboids',.15),('Assisted Pull-Up','forearms',.20),('Assisted Pull-Up','traps',.05),
  ('Neutral-Grip Pull-Up','lats',.85),('Neutral-Grip Pull-Up','biceps',.72),('Neutral-Grip Pull-Up','rhomboids',.45),('Neutral-Grip Pull-Up','forearms',.30),
  ('Weighted Pull-Up','lats',.90),('Weighted Pull-Up','biceps',.65),('Weighted Pull-Up','rhomboids',.50),('Weighted Pull-Up','traps',.40),('Weighted Pull-Up','forearms',.30),
  ('Cross-Body Hammer Curl','biceps',.75),('Cross-Body Hammer Curl','forearms',.45),
  ('Zottman Curl','biceps',.75),('Zottman Curl','forearms',.50),
  ('Ab Wheel Rollout','upper_abs',.90),('Ab Wheel Rollout','lower_abs',.85),('Ab Wheel Rollout','lats',.15),
  -- new exercises
  ('Smith Machine Squat','quads',.85),('Smith Machine Squat','glutes',.70),('Smith Machine Squat','hamstrings',.45),
  ('Zercher Squat','quads',.85),('Zercher Squat','glutes',.75),('Zercher Squat','hamstrings',.45),('Zercher Squat','lower_back',.40),('Zercher Squat','upper_abs',.25),
  ('Lying Leg Curl','hamstrings',.99),
  ('Cable Glute Kickback','glutes',.90),('Cable Glute Kickback','hamstrings',.20),
  ('Sled Push','quads',.70),('Sled Push','glutes',.60),('Sled Push','hamstrings',.30),('Sled Push','calves_gastro',.30),
  ('Reverse Hyperextension','glutes',.70),('Reverse Hyperextension','lower_back',.65),('Reverse Hyperextension','hamstrings',.45),
  ('Smith Machine Bench Press','chest_mid',.85),('Smith Machine Bench Press','triceps',.60),('Smith Machine Bench Press','chest_upper',.45),('Smith Machine Bench Press','delt_front',.45),
  ('Machine Incline Press','chest_upper',.85),('Machine Incline Press','delt_front',.55),('Machine Incline Press','triceps',.55),('Machine Incline Press','chest_mid',.45),
  ('Incline Push-Up','chest_mid',.60),('Incline Push-Up','chest_lower',.50),('Incline Push-Up','triceps',.45),('Incline Push-Up','delt_front',.35),
  ('Floor Press','chest_mid',.75),('Floor Press','triceps',.65),('Floor Press','delt_front',.35),('Floor Press','chest_upper',.30),
  ('Landmine Press','delt_front',.75),('Landmine Press','triceps',.50),('Landmine Press','chest_upper',.45),('Landmine Press','delt_side',.30),
  ('Cable Front Raise','delt_front',.90),('Cable Front Raise','chest_upper',.20),
  ('Smith Machine Shoulder Press','delt_front',.75),('Smith Machine Shoulder Press','triceps',.60),('Smith Machine Shoulder Press','delt_side',.55),
  ('Thruster','delt_front',.70),('Thruster','quads',.70),('Thruster','glutes',.55),('Thruster','triceps',.50),('Thruster','delt_side',.35),
  ('Inverted Row','rhomboids',.80),('Inverted Row','lats',.65),('Inverted Row','traps',.55),('Inverted Row','biceps',.50),('Inverted Row','forearms',.30),
  ('Machine Row','lats',.75),('Machine Row','rhomboids',.75),('Machine Row','traps',.50),('Machine Row','biceps',.50),
  ('Wide-Grip Pull-Up','lats',.85),('Wide-Grip Pull-Up','biceps',.45),('Wide-Grip Pull-Up','rhomboids',.35),('Wide-Grip Pull-Up','forearms',.30),('Wide-Grip Pull-Up','traps',.20),
  ('Reverse-Grip Lat Pulldown','lats',.85),('Reverse-Grip Lat Pulldown','biceps',.70),('Reverse-Grip Lat Pulldown','rhomboids',.40),
  ('Muscle-Up','lats',.80),('Muscle-Up','triceps',.60),('Muscle-Up','biceps',.50),('Muscle-Up','chest_lower',.45),('Muscle-Up','delt_front',.40),('Muscle-Up','forearms',.40),
  ('Dumbbell Pullover','lats',.70),('Dumbbell Pullover','chest_mid',.55),('Dumbbell Pullover','triceps',.35),
  ('Power Clean','traps',.65),('Power Clean','glutes',.50),('Power Clean','hamstrings',.45),('Power Clean','quads',.45),('Power Clean','lower_back',.40),('Power Clean','delt_front',.30),('Power Clean','forearms',.30),
  ('Assisted Chin-Up','lats',.45),('Assisted Chin-Up','biceps',.40),('Assisted Chin-Up','rhomboids',.15),('Assisted Chin-Up','forearms',.20),
  ('Assisted Dip','triceps',.70),('Assisted Dip','chest_lower',.60),('Assisted Dip','chest_mid',.40),('Assisted Dip','delt_front',.35),
  ('Bench Dip','triceps',.85),('Bench Dip','delt_front',.35),('Bench Dip','chest_lower',.30),
  ('Cable Hammer Curl','biceps',.75),('Cable Hammer Curl','forearms',.50),
  ('Machine Curl','biceps',.93),('Machine Curl','forearms',.20),
  ('Sit-Up','upper_abs',.75),('Sit-Up','lower_abs',.35),('Sit-Up','obliques',.15),
  ('Mountain Climber','lower_abs',.65),('Mountain Climber','upper_abs',.45),('Mountain Climber','obliques',.30),('Mountain Climber','delt_front',.15),
  ('Machine Crunch','upper_abs',.90),('Machine Crunch','lower_abs',.45),('Machine Crunch','obliques',.15);

delete from public.exercise_muscle_activations
where exercise_id in (select e.id from public.exercises e where e.name in (select name from _act))
   or exercise_id in (select e.id from public.exercises e where e.name in ('Tibialis Raise', 'Adductor Machine'));

insert into public.exercise_muscle_activations (exercise_id, muscle_key, activation)
select e.id, a.muscle_key, a.activation
from _act a join public.exercises e on e.name = a.name;

commit;
