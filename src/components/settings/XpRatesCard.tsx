import { useEffect, useMemo, useRef, useState } from 'react'
import { usePanelForced } from './panelContext'
import { XP_RATES, aggregatesFromRawRows } from '../../lib/xp'
import { useStore } from '../../store/useStore'
import { localDateStr } from '../../lib/utils'
import { EDITABLE_RATES, defaultRates, loadRateOverrides, maxRate, saveRateOverrides, type EditableRate } from '../../lib/xpRateOverrides'
import { LedgerCard, CardHead, MONO_LABEL } from './ledgerParts'

const FIXED: { label: string; xp: string }[] = [
  { label: 'Skate mile',          xp: `${XP_RATES.skate_per_mile}` },
  { label: 'Fortnite win',        xp: `${XP_RATES.fortnite_win}` },
  { label: 'Good sleep (7+ hrs)', xp: `+${XP_RATES.sleep_quality_bonus}` },
  { label: 'Body measurement',    xp: `${XP_RATES.measurement_log}` },
  { label: 'Challenge completed', xp: 'Varies' },
  { label: 'Goal completed',      xp: 'Varies' },
]

type Rates = Record<EditableRate, number>

function currentRates(): Rates {
  const r = defaultRates()
  const o = loadRateOverrides()
  for (const k of Object.keys(r) as EditableRate[]) if (typeof o[k] === 'number') r[k] = Math.min(o[k]!, maxRate(k))
  return r
}

const stepFor = (v: number) => (v >= 100 ? 10 : 5)

function Stepper({ label, value, max, onChange, big }: { label: string; value: number; max: number; onChange: (v: number) => void; big: boolean }) {
  const dim = big ? 44 : 32
  const btn = { width: dim, height: dim, borderRadius: dim / 2, border: '1.5px solid var(--border-default)', background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer', fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' } as const
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, borderBottom: '1px solid var(--border-default)' }}>
      <span style={{ flex: 1, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{label}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button type="button" className="font-mono" aria-label={`Decrease ${label}`} disabled={value <= 0} onClick={() => onChange(Math.max(0, value - (value > 100 ? 10 : 5)))} style={{ ...btn, opacity: value <= 0 ? 0.4 : 1 }}>-</button>
        <b className="font-mono" aria-live="polite" style={{ fontSize: 18, fontWeight: 700, minWidth: 40, textAlign: 'center', color: 'var(--text-primary)' }}>{value}</b>
        <button type="button" className="font-mono" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + stepFor(value)))} style={{ ...btn, opacity: value >= max ? 0.4 : 1 }}>+</button>
      </span>
    </div>
  )
}

export function XpRatesCard() {
  const forced = usePanelForced()
  const [xpOpenLocal, setXpOpen] = useState(false)
  const xpOpen = forced || xpOpenLocal
  const [rates, setRates] = useState<Rates>(currentRates)
  const rawRows = useStore(s => s.rawRows)
  const refreshXP = useStore(s => s.refreshXP)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  function commit(next: Rates) {
    setRates(next)
    saveRateOverrides(next)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => { void refreshXP() }, 600)
  }

  const weekXP = useMemo(() => {
    if (!rawRows) return null
    const since = new Date(); since.setDate(since.getDate() - 6)
    const a = aggregatesFromRawRows(rawRows, localDateStr(since))
    return Math.round(
      a.set_count * rates.per_set + a.workout_days * rates.workout_day + a.pr_count * rates.new_pr + a.book_count * rates.book_finished
      + a.cardio_run_mi * rates.cardio_run_per_mile + a.sleep_nights * rates.sleep_log + a.water_goal_days * rates.water_goal_reached + a.mood_count * rates.mood_log,
    )
  }, [rawRows, rates])

  const defaults = defaultRates()
  const isDefault = EDITABLE_RATES.every(r => rates[r.key] === defaults[r.key])

  const steppers = (
    <>
      <p style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.4, color: 'var(--text-secondary)', margin: forced ? '0 0 6px' : '12px 0 6px' }}>
        Changing a rate recalculates every past log and your level. Rates can be lowered freely but raised only up to 2x the default.
      </p>
      {EDITABLE_RATES.map(r => (
        <Stepper key={r.key} label={r.label} value={rates[r.key]} max={maxRate(r.key)} big={!forced} onChange={v => commit({ ...rates, [r.key]: v })} />
      ))}
      <p className="font-mono" style={{ ...MONO_LABEL, margin: '14px 0 2px' }}>Fixed rates</p>
      {FIXED.map((r, i) => (
        <div key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, borderBottom: i === FIXED.length - 1 ? 'none' : '1px solid var(--border-default)' }}>
          <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>{r.label}</span>
          <span className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{r.xp}</span>
          <span className="font-mono" style={{ ...MONO_LABEL, fontSize: 10 }}>XP</span>
        </div>
      ))}
    </>
  )

  const resetBtn = (
    <button
      type="button"
      disabled={isDefault}
      onClick={() => commit(defaultRates())}
      style={{ minHeight: 44, padding: '0 22px', borderRadius: 22, border: '1.5px solid var(--text-primary)', background: 'transparent', color: 'var(--text-primary)', fontSize: 14, fontWeight: 700, cursor: isDefault ? 'default' : 'pointer', opacity: isDefault ? 0.45 : 1 }}
    >
      Reset to defaults
    </button>
  )

  const preview = (
    <>
      <p className="font-mono" style={MONO_LABEL}>What your week would be</p>
      <p className="font-mono" aria-live="polite" style={{ fontSize: 64, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.04em', margin: '8px 0', color: 'var(--accent)' }}>
        {weekXP === null ? '--' : weekXP.toLocaleString()}
      </p>
      <p style={{ fontSize: 14, fontWeight: 500, lineHeight: 1.45, color: 'var(--text-secondary)' }}>
        At the current rates. Change a number and this updates before you save.
      </p>
      <div style={{ marginTop: 14 }}>{resetBtn}</div>
    </>
  )

  if (forced) {
    return (
      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
        <div style={{ flex: 1.3, minWidth: 0 }}>
          <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 20, boxSizing: 'border-box' }}>{steppers}</div>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 20, boxSizing: 'border-box' }}>{preview}</div>
        </div>
      </div>
    )
  }

  return (
    <LedgerCard>
      <CardHead title="XP rates" sub="Retroactive" open={xpOpen} onClick={() => setXpOpen(o => !o)} last={false} />
      {xpOpen && (
        <div className="pop-in" style={{ paddingBottom: 14 }}>
          {steppers}
          <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border-default)' }}>{preview}</div>
        </div>
      )}
    </LedgerCard>
  )
}
