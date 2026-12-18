import { useState } from 'react'
import { CloseIcon } from '../ui/Icon'

const KEY = 'youxp-first-workout-guide-done'

const STEPS: [string, string][] = [
  ['Pick a template', 'The starter templates below are simple full-body days. Tap one, or build your own with Log Workout.'],
  ['Set, rep, weight', 'A rep is one lift. A set is a group of reps in a row. Log the weight you used for each set. Bodyweight moves like push-ups need no weight.'],
  ['Start light', 'Choose a weight you could lift about 10 times. Leave 2 or 3 reps in the tank. Form beats weight.'],
  ['RPE is optional', 'RPE is how hard a set felt from 1 to 10. 8 means you could have done about 2 more reps.'],
  ['Rest 1 to 3 minutes', 'Between sets. A rest timer starts by itself each time you log a set, and it keeps your screen awake.'],
]

export function FirstWorkoutGuide() {
  const [done, setDone] = useState(() => { try { return localStorage.getItem(KEY) === '1' } catch { return false } })
  if (done) return null
  const close = () => { try { localStorage.setItem(KEY, '1') } catch { /* ignore */ } setDone(true) }
  return (
    <section aria-label="Your first workout" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 16, marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <p style={{ flex: 1, fontSize: 17, fontWeight: 700, color: 'var(--text-primary)' }}>Your first workout</p>
        <button type="button" onClick={close} aria-label="Dismiss first workout guide" style={{ minHeight: 44, minWidth: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <CloseIcon size={16} color="var(--text-secondary)" />
        </button>
      </div>
      <ol style={{ margin: '8px 0 0', paddingLeft: 20, display: 'grid', gap: 8 }}>
        {STEPS.map(([t, b]) => (
          <li key={t} style={{ fontSize: 13, lineHeight: 1.45, color: 'var(--text-secondary)' }}>
            <b style={{ color: 'var(--text-primary)' }}>{t}.</b> {b}
          </li>
        ))}
      </ol>
    </section>
  )
}
