-- Assisted Pull-Up: bodyweight pull-up with band/machine help.
-- Earns the same per-set XP as any lift; counts toward lats/biceps strength scores
-- at a reduced multiplier (0.60) since part of bodyweight is offset.
insert into public.exercises (name, muscle_group, equipment, type, weight_multiplier)
select 'Assisted Pull-Up', 'back', 'bodyweight', 'compound', 0.60
where not exists (select 1 from public.exercises where name = 'Assisted Pull-Up');

insert into public.exercise_muscle_activations (exercise_id, muscle_key, activation)
select e.id, v.muscle_key, v.activation
from public.exercises e
cross join (values
  ('lats', 0.55), ('biceps', 0.30), ('rhomboids', 0.15), ('traps', 0.05), ('forearms', 0.40)
) as v(muscle_key, activation)
where e.name = 'Assisted Pull-Up'
  and not exists (
    select 1 from public.exercise_muscle_activations a
    where a.exercise_id = e.id and a.muscle_key = v.muscle_key
  );
