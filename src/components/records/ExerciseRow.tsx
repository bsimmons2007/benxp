import { useStore } from '../../store/useStore'
import { ExercisePicker } from './ExercisePicker'
import type { ExerciseMeta } from './ExercisePicker'
import { TIMED_EXERCISES, FIELD_STYLE, parseDuration, fmtDuration } from './workoutSession'
import type { SessionEntry } from './workoutSession'

export function ExerciseRow({
  entry, exercises, index, canRemove, onChange, onRemove,
}: {
  entry: SessionEntry
  exercises: ExerciseMeta[]
  index: number
  canRemove: boolean
  onChange: (patch: Partial<SessionEntry>) => void
  onRemove: () => void
}) {
  const isTimed = entry.isTimed || TIMED_EXERCISES.has(entry.liftName)
  const liftingRows = useStore(st => st.rawRows?.liftingRows)

  // Prefill weight/sets/reps from the most recent session of this lift (when the lift changes).
  function prefillFromLast(name: string): Partial<SessionEntry> {
    const last = (liftingRows ?? []).filter(r => r.lift === name).reduce<(typeof liftingRows extends (infer T)[] | undefined ? T : never) | null>(
      (best, r) => (!best || r.date > best.date ? r : best), null)
    if (!last) return {}
    const patch: Partial<SessionEntry> = {}
    if (last.weight) patch.weight = String(last.weight)
    if (last.sets) patch.sets = String(last.sets)
    if (last.reps) patch.reps = String(last.reps)
    return patch
  }

  return (
    <div className="pop-in" style={{
      background: 'var(--surface-2)', border: '1px solid var(--border-subtle)',
      borderRadius: 12, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10,
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ color: 'var(--text-muted)', fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>
          Exercise {index + 1}
        </span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {/* Timed toggle */}
          <button
            type="button"
            onClick={() => onChange({ isTimed: !entry.isTimed })}
            style={{
              background: isTimed ? 'color-mix(in srgb, var(--accent) 15%, transparent)' : 'var(--input-bg)',
              border: isTimed ? '1px solid color-mix(in srgb, var(--accent) 40%, transparent)' : '1px solid var(--border)',
              color: isTimed ? 'var(--accent)' : 'var(--text-muted)',
              borderRadius: 6, padding: '3px 8px', fontSize: 11, fontWeight: 700,
              cursor: 'pointer', letterSpacing: '0.06em',
            }}
          >
            {isTimed ? 'TIMED' : 'REPS'}
          </button>
          {canRemove && (
            <button
              type="button"
              onClick={onRemove}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 16, lineHeight: 1, padding: 2 }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Exercise picker */}
      <ExercisePicker
        value={entry.liftName}
        exercises={exercises}
        onChange={(name, bw) => {
          onChange({ liftName: name, isBodyweight: bw, isTimed: TIMED_EXERCISES.has(name), ...(bw || name === entry.liftName ? {} : prefillFromLast(name)) })
        }}
      />

      {/* Fields row */}
      <div style={{ display: 'grid', gridTemplateColumns: isTimed ? '1fr 1fr 1fr' : (entry.isBodyweight ? '1fr 1fr 1fr' : '1.4fr 1fr 1fr 1fr'), gap: 8 }}>
        {/* Weight — hidden for bodyweight & timed (bodyweight) */}
        {!entry.isBodyweight && !isTimed && (
          <div>
            <label style={{ display: 'block', color: 'var(--text-muted)', fontSize: 11, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>Weight lbs</label>
            <input
              type="number" step="2.5" placeholder="135"
              value={entry.weight}
              onChange={e => onChange({ weight: e.target.value })}
              style={FIELD_STYLE}

            />
          </div>
        )}

        {/* Bodyweight field */}
        {entry.isBodyweight && (
          <div>
            <label style={{ display: 'block', color: 'var(--text-muted)', fontSize: 11, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>BW lbs</label>
            <input
              type="number" step="0.1" placeholder="160"
              value={entry.bodyweight}
              onChange={e => onChange({ bodyweight: e.target.value })}
              style={FIELD_STYLE}

            />
          </div>
        )}

        {/* Sets */}
        <div>
          <label style={{ display: 'block', color: 'var(--text-muted)', fontSize: 11, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'var(--font-mono)' }}>Sets</label>
          <input
            type="number" placeholder="3"
            value={entry.sets}
            onChange={e => onChange({ sets: e.target.value })}
            style={FIELD_STYLE}
            onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
            onBlur={e  => (e.target.style.borderColor = 'var(--border)')}
          />
        </div>

        {/* Reps or Duration */}
        {isTimed ? (
          <div>
            <label style={{ display: 'block', color: 'var(--accent)', fontSize: 11, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'var(--font-mono)' }}>Duration</label>
            <input
              type="text" placeholder="45s or 1:30"
              value={entry.duration}
              onChange={e => onChange({ duration: e.target.value })}
              style={{ ...FIELD_STYLE, borderColor: 'color-mix(in srgb, var(--accent) 30%, transparent)' }}
            />
            {entry.duration && parseDuration(entry.duration) > 0 && (
              <p style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 2 }}>{fmtDuration(parseDuration(entry.duration))}</p>
            )}
          </div>
        ) : (
          <div>
            <label style={{ display: 'block', color: 'var(--text-muted)', fontSize: 11, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>Reps</label>
            <input
              type="number" placeholder="8"
              value={entry.reps}
              onChange={e => onChange({ reps: e.target.value })}
              style={FIELD_STYLE}

            />
          </div>
        )}

        {/* RPE */}
        <div>
          <label style={{ display: 'block', color: 'var(--text-muted)', fontSize: 11, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'var(--font-mono)' }}>
            RPE
            <span title="Rate of Perceived Exertion — how hard the set felt on a scale of 1–10. 6 = easy, 8 = 2 reps left in tank, 10 = absolute max effort."
              style={{ marginLeft: 5, cursor: 'help', color: 'var(--text-muted)', fontSize: 11, fontStyle: 'normal' }}>ⓘ</span>
          </label>
          <input
            type="number" step="0.5" min="1" max="10" placeholder="8 (optional)"
            value={entry.rpe}
            onChange={e => onChange({ rpe: e.target.value })}
            style={FIELD_STYLE}
            onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
            onBlur={e  => (e.target.style.borderColor = 'var(--border)')}
          />
          <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>1–10 · How hard did that feel? (e.g. 8 = 2 reps left)</p>
        </div>
      </div>
    </div>
  )
}
