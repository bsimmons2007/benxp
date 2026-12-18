// Shared strength data loader — used by StrengthTab and useStrengthSnapshot
// to avoid duplicating the same 4 Supabase queries.

import { supabase } from './supabase'
import { fetchAll } from './fetchAll'
import { getLatestBodyweight } from './bodyweight'
import { customScoringData } from './customExercises'
import { computeMuscleScores, computeStrengthQuotient } from './muscleScore'
import type { LiftRow, ExerciseDef, ActivationRow, MuscleScoreResult } from './muscleScore'

export interface StrengthLoadResult {
  liftLog:     LiftRow[]
  exercises:   ExerciseDef[]
  activations: ActivationRow[]
  bodyweight:  number
  bodyweightLogged: boolean
  results:     MuscleScoreResult[]
  sq:          number
}

export async function loadStrengthData(userId: string): Promise<StrengthLoadResult> {
  const [logRes, latestBW, exRes, actRes] = await Promise.all([
    fetchAll(() => supabase.from('lifting_log').select('lift,weight,reps,sets,est_1rm,bodyweight,duration_secs,date').eq('user_id', userId)),
    getLatestBodyweight(userId),
    supabase.from('exercises').select('name,type,weight_multiplier,equipment'),
    supabase.from('exercise_muscle_activations').select('muscle_key, activation, exercises(name)').order('activation', { ascending: false }),
  ])

  const bodyweight = latestBW ?? 160

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const custom = customScoringData()
  const builtIn = new Set((exRes.data ?? []).map((e: { name: string }) => e.name))
  const activations: ActivationRow[] = (actRes.data ?? []).map((a: any) => ({
    exercise_name: a.exercises?.name ?? '',
    muscle_key:    a.muscle_key,
    activation:    Number(a.activation),
  })).filter((a: ActivationRow) => a.exercise_name)

  const liftLog   = (logRes.data ?? []) as LiftRow[]
  const exercises = [...((exRes.data ?? []) as ExerciseDef[]), ...custom.exercises.filter(e => !builtIn.has(e.name))]
  activations.push(...custom.activations.filter(a => !builtIn.has(a.exercise_name)))
  const results   = computeMuscleScores(liftLog, exercises, activations, bodyweight)
  const sq        = computeStrengthQuotient(results)

  return { liftLog, exercises, activations, bodyweight, bodyweightLogged: latestBW != null, results, sq }
}
