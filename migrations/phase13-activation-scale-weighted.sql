-- 1. One activation scale: each exercise's activations are shares of the work that
--    sum to a fixed total (compounds 1.4, isolations 1.0). Weight multiplier then only
--    carries load difficulty. Idempotent: re-running renormalises to the same totals.
alter table public.exercise_muscle_activations drop constraint if exists exercise_muscle_activations_activation_check;
alter table public.exercise_muscle_activations add constraint exercise_muscle_activations_activation_check check (activation > 0 and activation <= 2);

update public.exercise_muscle_activations a
set activation = round(a.activation / t.tot * case when e.type = 'isolation' then 1.0 else 1.4 end, 3)
from public.exercises e
join (
  select exercise_id, sum(activation) as tot
  from public.exercise_muscle_activations
  group by exercise_id
) t on t.exercise_id = e.id
where a.exercise_id = e.id and t.tot > 0;

-- 2. Weighted Chin-Up (weighted lifts now score on bodyweight + added load)
insert into public.exercises (name, muscle_group, equipment, type, weight_multiplier)
select 'Weighted Chin-Up', 'back', 'barbell', 'compound', 1.00
where not exists (select 1 from public.exercises where name = 'Weighted Chin-Up');

insert into public.exercise_muscle_activations (exercise_id, muscle_key, activation)
select e.id, v.k, round(v.a / 1.75 * 1.4, 3)
from public.exercises e
cross join (values ('lats', 0.45), ('biceps', 0.50), ('rhomboids', 0.30), ('traps', 0.20), ('forearms', 0.30)) v(k, a)
where e.name = 'Weighted Chin-Up'
  and not exists (select 1 from public.exercise_muscle_activations x where x.exercise_id = e.id and x.muscle_key = v.k);

-- 3. Convert earlier Assisted Pull-Up rows (assistance was stored in weight) to assist_lbs
update public.lifting_log l
set assist_lbs = l.weight,
    weight = null,
    bodyweight = bw.v,
    est_1rm = round(((1 + least(l.reps, 12) / 30.0) * greatest(bw.v * 0.1, bw.v - l.weight))::numeric, 1)
from (
  select coalesce(
    (select weight_lbs from public.bodyweight_log order by date desc limit 1),
    (select bodyweight from public.lifting_log where bodyweight > 50 order by date desc limit 1),
    160
  ) as v
) bw
where l.lift in ('Assisted Pull-Up', 'Assisted Chin-Up', 'Assisted Dip')
  and l.assist_lbs is null and l.weight is not null and l.reps is not null;
