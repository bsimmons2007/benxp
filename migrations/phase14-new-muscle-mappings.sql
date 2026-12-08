-- Map exercises to the four new muscle tiles: adductors, glute_med, serratus, tibialis.
-- Activations are renormalised to the phase13 convention (compound 1.4 / isolation 1.0).

insert into public.muscles (key, name, group_name, body_side, size_weight)
select v.k, v.n, v.g, v.s, v.w
from (values
  ('adductors', 'Adductors',    'legs',  'front', 0.45),
  ('glute_med', 'Glute Medius', 'legs',  'back',  0.45),
  ('tibialis',  'Tibialis',     'legs',  'front', 0.25),
  ('serratus',  'Serratus',     'chest', 'front', 0.30)
) as v(k, n, g, s, w)
where not exists (select 1 from public.muscles m where m.key = v.k);

insert into public.exercises (name, muscle_group, equipment, type, weight_multiplier)
select v.name, v.grp, v.eq, v.typ, v.wm
from (values
  ('Push-Up Plus',        'chest', 'bodyweight', 'isolation', 0.35),
  ('Serratus Punch',      'chest', 'cable',      'isolation', 0.25),
  ('Copenhagen Plank',    'legs',  'bodyweight', 'isolation', 0.35),
  ('Lateral Band Walk',   'legs',  'bodyweight', 'isolation', 0.20),
  ('Cable Hip Abduction', 'legs',  'cable',      'isolation', 0.30),
  ('Cable Hip Adduction', 'legs',  'cable',      'isolation', 0.30)
) as v(name, grp, eq, typ, wm)
where not exists (select 1 from public.exercises e where e.name = v.name);

create temp table _t (name text, k text, a numeric);
insert into _t values
  ('Adductor Machine','adductors',1.0),
  ('Abductor Machine','glute_med',.7),('Abductor Machine','glutes',.3),
  ('Fire Hydrant','glute_med',.6),('Fire Hydrant','glutes',.4),
  ('Side Plank','obliques',.5),('Side Plank','glute_med',.3),('Side Plank','lower_back',.12),('Side Plank','upper_abs',.08),
  ('Tibialis Raise','tibialis',1.0),
  ('Push-Up Plus','serratus',.8),('Push-Up Plus','chest_mid',.2),
  ('Serratus Punch','serratus',.9),('Serratus Punch','delt_front',.1),
  ('Copenhagen Plank','adductors',.65),('Copenhagen Plank','obliques',.25),('Copenhagen Plank','glute_med',.1),
  ('Lateral Band Walk','glute_med',.7),('Lateral Band Walk','glutes',.3),
  ('Cable Hip Abduction','glute_med',.8),('Cable Hip Abduction','glutes',.2),
  ('Cable Hip Adduction','adductors',1.0);

delete from public.exercise_muscle_activations
where exercise_id in (select id from public.exercises where name in (select distinct name from _t));
insert into public.exercise_muscle_activations (exercise_id, muscle_key, activation)
select e.id, t.k, t.a from _t t join public.exercises e on e.name = t.name;

create temp table _extra (name text, k text, a numeric);
insert into _extra values
  ('Sumo Squat','adductors',.45),('Sumo Deadlift','adductors',.30),('Box Squat','adductors',.15),('Goblet Squat','adductors',.10),
  ('Push-Up','serratus',.15),('Landmine Press','serratus',.20),('Dumbbell Pullover','serratus',.15),('Overhead Press','serratus',.10),('Diamond Push-Up','serratus',.10),
  ('Bulgarian Split Squat','glute_med',.15),('Lunge','glute_med',.15),('Walking Lunge','glute_med',.15),('Reverse Lunge','glute_med',.15),('Step-Up','glute_med',.15);
insert into public.exercise_muscle_activations (exercise_id, muscle_key, activation)
select e.id, x.k, x.a from _extra x join public.exercises e on e.name = x.name
where not exists (select 1 from public.exercise_muscle_activations a where a.exercise_id = e.id and a.muscle_key = x.k);

update public.exercise_muscle_activations a
set activation = round(a.activation / t.tot * case when e.type = 'isolation' then 1.0 else 1.4 end, 3)
from public.exercises e
join (select exercise_id, sum(activation) tot from public.exercise_muscle_activations group by exercise_id) t on t.exercise_id = e.id
where a.exercise_id = e.id
  and e.name in (select name from _t union select name from _extra);

drop table _t;
drop table _extra;
