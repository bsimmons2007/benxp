import { useEffect, useRef, useState } from 'react'
import { REST_CHOICES, fmtClock, secsLeft, setRestSecs } from '../../lib/restTimer'
import { playGoalComplete } from '../../lib/sounds'
import { buzz } from '../../lib/feedback'

interface Props {
  endAt: number
  total: number
  onChange: (endAt: number, total: number) => void
  onDismiss: () => void
}

const btn: React.CSSProperties = {
  minHeight: 44, minWidth: 44, padding: '0 12px', borderRadius: 22, fontSize: 13, fontWeight: 700, cursor: 'pointer',
  background: 'transparent', border: '1.5px solid var(--border-default)', color: 'var(--text-primary)',
}

export function RestTimerBar({ endAt, total, onChange, onDismiss }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const firedFor = useRef(0)
  const left = secsLeft(endAt, now)
  const done = left === 0

  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 250)
    const onVis = () => setNow(Date.now())
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis) }
  }, [endAt])

  useEffect(() => {
    if (done && firedFor.current !== endAt) {
      firedFor.current = endAt
      playGoalComplete()
      buzz('claim')
    }
  }, [done, endAt])

  const nudge = (d: number) => {
    const nextEnd = Math.max(Date.now() + 1000, endAt + d * 1000)
    onChange(nextEnd, Math.max(15, total + d))
  }
  const pct = total > 0 ? Math.min(1, Math.max(0, 1 - (endAt - now) / (total * 1000))) : 1

  return (
    <div
      role="timer"
      aria-label="Rest timer"
      style={{
        position: 'sticky', top: 8, zIndex: 20, margin: '0 0 12px', padding: '10px 12px', borderRadius: 20,
        background: done ? 'var(--accent)' : 'var(--text-primary)', color: done ? 'var(--color-ink)' : 'var(--surface-0)',
        boxShadow: 'var(--shadow-md, 0 6px 20px rgba(0,0,0,0.18))',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 96 }}>
          <div className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.75 }}>
            {done ? 'Rest over' : 'Rest'}
          </div>
          <div className="font-mono" style={{ fontSize: 30, fontWeight: 700, lineHeight: 1.05 }} aria-live="off">{done ? 'Go' : fmtClock(left)}</div>
        </div>
        <button type="button" onClick={() => nudge(-15)} aria-label="Subtract 15 seconds" style={{ ...btn, color: 'inherit', borderColor: 'currentColor' }}>-15</button>
        <button type="button" onClick={() => nudge(15)} aria-label="Add 15 seconds" style={{ ...btn, color: 'inherit', borderColor: 'currentColor' }}>+15</button>
        <button type="button" onClick={onDismiss} aria-label={done ? 'Dismiss rest timer' : 'Skip rest'} style={{ ...btn, color: 'inherit', borderColor: 'currentColor' }}>{done ? 'Done' : 'Skip'}</button>
      </div>
      <div aria-hidden style={{ height: 4, borderRadius: 2, marginTop: 8, background: 'color-mix(in srgb, currentColor 22%, transparent)' }}>
        <div style={{ width: `${pct * 100}%`, height: '100%', borderRadius: 2, background: 'currentColor' }} />
      </div>
      <div role="group" aria-label="Default rest length" style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        {REST_CHOICES.map(s => (
          <button key={s} type="button" aria-pressed={total === s}
            onClick={() => { setRestSecs(s); onChange(Date.now() + s * 1000, s) }}
            style={{ ...btn, minHeight: 36, padding: '0 10px', fontSize: 12, color: 'inherit',
              borderColor: 'currentColor', opacity: total === s ? 1 : 0.6, background: total === s ? 'color-mix(in srgb, currentColor 18%, transparent)' : 'transparent' }}>
            {fmtClock(s)}
          </button>
        ))}
      </div>
    </div>
  )
}
