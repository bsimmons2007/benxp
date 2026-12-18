import { CloseIcon } from '../ui/Icon'
import { getWeightUnit, weightInputValue } from '../../lib/units'
import { useStore } from '../../store/useStore'
import { ExercisePicker } from './ExercisePicker'
import type { ExerciseMeta } from './ExercisePicker'
import { Chip } from '../logs/LogHero'
import { TIMED_EXERCISES, ASSISTED_EXERCISES, WEIGHTED_EXERCISES, FIELD_STYLE, parseDuration, fmtDuration } from './workoutSession'
import type { SessionEntry, SetKind } from './workoutSession'
import { SET_KIND_LABEL } from './workoutSession'

export function ExerciseRow({
  entry, exercises, index, canRemove, onChange, onRemove, onSetLogged,
}: {
  entry: SessionEntry
  exercises: ExerciseMeta[]
  index: number
  canRemove: boolean
  onChange: (patch: Partial<SessionEntry>) => void
  onRemove: () => void
  onSetLogged?: (kind?: SetKind) => void
}) {
  const isTimed = entry.isTimed || TIMED_EXERCISES.has(entry.liftName)
  const liftingRows = useStore(st => st.rawRows?.liftingRows)

  // Prefill weight/sets/reps from the most recent session of this lift (when the lift changes).
  function prefillFromLast(name: string): Partial<SessionEntry> {
    const last = (liftingRows ?? []).filter(r => r.lift === name).reduce<(typeof liftingRows extends (infer T)[] | undefined ? T : never) | null>(
      (best, r) => (!best || r.date > best.date ? r : best), null)
    if (!last) return {}
    const patch: Partial<SessionEntry> = {}
    if (last.weight) patch.weight = weightInputValue(last.weight)
    if (last.sets) patch.sets = String(last.sets)
    if (last.reps) patch.reps = String(last.reps)
    return patch
  }

  const assisted = ASSISTED_EXERCISES.has(entry.liftName)
  const weightedBW = WEIGHTED_EXERCISES.has(entry.liftName)
  const live = !!entry.liftName && !isTimed && !entry.isBodyweight
  const setLog = entry.setLog ?? []
  const lastSet = setLog[setLog.length - 1]
  const lastFromHistory = prefillFromLast(entry.liftName)
  const num = (v: string) => parseFloat(v) || 0
  const bump = (key: 'weight' | 'reps', d: number) =>
    onChange({ [key]: String(Math.max(0, Math.round((num(entry[key]) + d) * 100) / 100)) })
  const unit = getWeightUnit()
  const step = unit === 'kg' ? 2.5 : 5
  const unitWord = unit === 'kg' ? 'kilograms' : 'pounds'
  const sameAsLast = () => {
    const src = lastSet ?? { weight: lastFromHistory.weight ?? '', reps: lastFromHistory.reps ?? '' }
    onChange({ weight: src.weight, reps: src.reps })
  }
  const logSet = () => {
    if (!num(entry.weight) && !num(entry.reps)) return
    const kind = entry.nextKind
    const next = [...setLog, { weight: entry.weight, reps: entry.reps, ...(kind ? { kind } : {}) }]
    onChange({ setLog: next, sets: String(next.length), lastLogged: `${entry.weight}|${entry.reps}` })
    onSetLogged?.(kind)
  }
  const bigBox: React.CSSProperties = {
    flex: 1, minWidth: 0, height: 72, border: '2px solid var(--text-primary)', borderRadius: 16,
    display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--surface-1)', padding: '0 8px',
  }
  const bigInput: React.CSSProperties = {
    width: '100%', minWidth: 0, background: 'transparent', border: 0, outline: 'none', textAlign: 'right',
    color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 34,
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

      {live && (
        <div>
          <div className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
            Set {setLog.length + 1}
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
            <label style={bigBox}>
              <input type="number" inputMode="decimal" step="2.5" aria-label={assisted ? `Assistance in ${unitWord}` : weightedBW ? `Added weight in ${unitWord}` : `Weight in ${unitWord}`} placeholder="0" value={entry.weight}
                onChange={e => onChange({ weight: e.target.value })} style={bigInput} />
              <span className="font-mono" style={{ fontSize: 13, color: 'var(--text-secondary)', marginLeft: 4 }}>{assisted ? `${unit} assist` : weightedBW ? `${unit} added` : unit}</span>
            </label>
            <label style={bigBox}>
              <input type="number" inputMode="numeric" aria-label="Reps" placeholder="0" value={entry.reps}
                onChange={e => onChange({ reps: e.target.value })} style={bigInput} />
              <span className="font-mono" style={{ fontSize: 13, color: 'var(--text-secondary)', marginLeft: 4 }}>reps</span>
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
            <Chip onClick={() => bump('weight', -step)} ariaLabel={`Minus ${step} ${unitWord}`}>-{step}</Chip>
            <Chip onClick={() => bump('weight', step)} ariaLabel={`Plus ${step} ${unitWord}`}>+{step}</Chip>
            <Chip onClick={() => bump('reps', -1)} ariaLabel="Minus 1 rep">-1 rep</Chip>
            <Chip onClick={() => bump('reps', 1)} ariaLabel="Plus 1 rep">+1 rep</Chip>
            {(lastSet || lastFromHistory.weight) && (
              <Chip active color="var(--accent)" onClick={sameAsLast}>Same as last</Chip>
            )}
          </div>
          <div role="group" aria-label="Type of the next set" style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
            {(['warmup', 'dropset', 'failure'] as SetKind[]).map(k => {
              const on = entry.nextKind === k
              return (
                <button key={k} type="button" aria-pressed={on} onClick={() => onChange({ nextKind: on ? undefined : k })}
                  style={{ minHeight: 36, padding: '0 14px', borderRadius: 18, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                    background: on ? 'var(--text-primary)' : 'transparent', color: on ? 'var(--surface-0)' : 'var(--text-primary)',
                    border: '1.5px solid var(--text-primary)' }}>
                  {SET_KIND_LABEL[k]}
                </button>
              )
            })}
          </div>
          <button type="button" onClick={logSet}
            style={{ width: '100%', height: 56, borderRadius: 28, border: 0, marginTop: 8, background: 'var(--accent)', color: 'var(--surface-0)', fontWeight: 700, fontSize: 15 }}>
            Log set
          </button>
          {setLog.length > 0 && (
            <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: '4px 16px', marginTop: 10 }}>
              {setLog.map((st, i) => (
                <div key={i} className="font-mono" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, borderBottom: i < setLog.length - 1 ? '1px solid var(--border-default)' : 0, fontWeight: 700, fontSize: 14 }}>
                  <span>Set {i + 1}{st.kind ? <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>{SET_KIND_LABEL[st.kind]}</span> : null}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {assisted ? `-${st.weight || 0}` : weightedBW ? `+${st.weight || 0}` : (st.weight || 0)} x {st.reps || 0}
                    <button type="button" aria-label={`Remove set ${i + 1}`}
                      onClick={() => { const next = setLog.filter((_, j) => j !== i); onChange({ setLog: next, sets: next.length ? String(next.length) : '' }) }}
                      style={{ width: 44, height: 44, background: 'none', border: 0, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                      <CloseIcon size={14} />
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Fields row */}
      <div style={{ display: 'grid', gridTemplateColumns: live ? '1fr 1fr' : isTimed ? '1fr 1fr 1fr' : (entry.isBodyweight ? '1fr 1fr 1fr' : '1.4fr 1fr 1fr 1fr'), gap: 8 }}>
        {/* Weight — hidden for bodyweight & timed (bodyweight) */}
        {!entry.isBodyweight && !isTimed && !live && (
          <div>
            <label style={{ display: 'block', color: 'var(--text-muted)', fontSize: 11, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>Weight {getWeightUnit()}</label>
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
            <label style={{ display: 'block', color: 'var(--text-muted)', fontSize: 11, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>BW {getWeightUnit()}</label>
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
        {live ? null : isTimed ? (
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
        <label className="flex items-center gap-3" style={{ minHeight: 44, cursor: 'pointer' }}>
          <input type="checkbox" checked={!!entry.warmup} onChange={e => onChange({ warmup: e.target.checked })}
            style={{ position: 'absolute', opacity: 0, width: 24, height: 24, margin: 0 }} aria-label="Warm-up set, earns no XP and never counts as a PR" />
          <span aria-hidden="true" style={{ width: 24, height: 24, flexShrink: 0, borderRadius: 7, boxSizing: 'border-box', border: '2.5px solid var(--text-primary)', background: entry.warmup ? 'var(--accent)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {entry.warmup && <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M3 8.5l3.2 3L13 4.5" stroke="var(--card-bg)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}
          </span>
          <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>Warm-up set</span>
          <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>no XP</span>
        </label>
        {!entry.warmup && (
          <div role="group" aria-label="Set type" className="flex gap-2" style={{ paddingBottom: 4 }}>
            {([['dropset', 'Drop set'], ['failure', 'To failure']] as const).map(([k, label]) => {
              const on = entry.setType === k
              return (
                <button key={k} type="button" aria-pressed={on} onClick={() => onChange({ setType: on ? undefined : k })}
                  style={{ minHeight: 36, padding: '0 14px', borderRadius: 18, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                    background: on ? 'var(--text-primary)' : 'transparent', color: on ? 'var(--surface-0)' : 'var(--text-primary)',
                    border: '1.5px solid var(--text-primary)' }}>
                  {label}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
