// Older logs used short names (Bench, PullUps); the exercise picker logs full names (Bench Press, Pull-Up).
// Milestones, goals, boss quests and achievements are keyed by the short name, so every name in a
// family counts toward the same key.
export const LIFT_FAMILIES: Record<string, string[]> = {
  Bench:    ['Bench', 'Bench Press'],
  Squat:    ['Squat', 'Back Squat'],
  Deadlift: ['Deadlift'],
  PullUps:  ['PullUps', 'Pull-Up', 'Pull-Ups', 'Pull Ups'],
  PushUps:  ['PushUps', 'Push-Up', 'Push-Ups', 'Push Ups'],
  OHP:      ['OHP', 'Overhead Press'],
}

const TO_KEY: Record<string, string> = {}
for (const [key, names] of Object.entries(LIFT_FAMILIES)) for (const n of names) TO_KEY[n] = key

/** Canonical key for a logged lift name; unknown names map to themselves. */
export function liftKey(name: string): string {
  return TO_KEY[name] ?? name
}

/** Every logged name that counts toward this key. */
export function liftNamesFor(key: string): string[] {
  return LIFT_FAMILIES[key] ?? [key]
}
