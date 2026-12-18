import { getPref, setPref } from './prefs'
import { MUSCLES, type ActivationRow, type ExerciseDef } from './muscleScore'

export interface CustomExercise {
  name: string
  equipment: string
  primary: string
  secondary?: string
}

const KEY = 'customExercises'
export const CUSTOM_EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'other'] as const
export const PRIMARY_ACT = 0.85
export const SECONDARY_ACT = 0.3

export function getCustomExercises(): CustomExercise[] {
  const raw = getPref<unknown>(KEY, [])
  if (!Array.isArray(raw)) return []
  return raw.filter((c): c is CustomExercise =>
    !!c && typeof c.name === 'string' && typeof c.primary === 'string' && MUSCLES.some(m => m.key === c.primary))
}

export function saveCustomExercise(c: CustomExercise): void {
  const name = c.name.trim().slice(0, 60)
  if (!name) return
  const rest = getCustomExercises().filter(x => x.name.toLowerCase() !== name.toLowerCase())
  setPref(KEY, [...rest, { ...c, name }])
}

export function removeCustomExercise(name: string): void {
  setPref(KEY, getCustomExercises().filter(x => x.name !== name))
}

export function customExerciseMetas(): { name: string; muscle_group: string; equipment: string; type: string }[] {
  return getCustomExercises().map(c => ({
    name: c.name,
    muscle_group: MUSCLES.find(m => m.key === c.primary)?.group ?? 'other',
    equipment: c.equipment,
    type: 'isolation',
  }))
}

/** Extra rows so custom lifts score on, and light up, the Strength Map like built-in ones. */
export function customScoringData(list: CustomExercise[] = getCustomExercises()): { exercises: ExerciseDef[]; activations: ActivationRow[] } {
  const exercises: ExerciseDef[] = list.map(c => ({ name: c.name, type: 'isolation', weight_multiplier: 1, equipment: c.equipment }))
  const activations: ActivationRow[] = []
  for (const c of list) {
    activations.push({ exercise_name: c.name, muscle_key: c.primary, activation: PRIMARY_ACT })
    if (c.secondary && c.secondary !== c.primary) activations.push({ exercise_name: c.name, muscle_key: c.secondary, activation: SECONDARY_ACT })
  }
  return { exercises, activations }
}
