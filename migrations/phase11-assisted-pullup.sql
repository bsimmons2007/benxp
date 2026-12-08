-- Assisted Pull-Up: logged by assistance (lbs); scored on bodyweight minus assistance.
alter table public.lifting_log add column if not exists assist_lbs numeric;

insert into public.exercises (name, muscle_group, equipment, type, weight_multiplier)
select 'Assisted Pull-Up', 'back', 'assisted', 'compound', 1.00
where not exists (select 1 from public.exercises where name = 'Assisted Pull-Up');

update public.exercises set equipment = 'assisted', weight_multiplier = 1.00 where name = 'Assisted Pull-Up';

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
