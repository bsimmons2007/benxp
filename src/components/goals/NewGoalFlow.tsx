import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { TopBar } from '../layout/TopBar'
import { PageWrapper } from '../layout/PageWrapper'
import { MONO_LABEL, LedgerCard } from '../stats-pages/ledger'
import { ChevronRightIcon, DumbbellIcon, RunIcon, BookIcon, MoonIcon, TargetIcon } from '../ui/Icon'

export interface GoalPreset { key: string; label: string; unit: string; defaultTarget: number }

interface Area { id: string; label: string; sub: string; icon: ReactNode; keys: string[] }

const VERB: Record<string, string> = {
  squat_1rm: 'squat', bench_1rm: 'bench', deadlift_1rm: 'deadlift',
  total_skate_miles: 'skate', total_cardio_miles: 'run', hike_miles: 'hike',
  books_read: 'read', avg_sleep: 'sleep', fn_wins: 'win', pb_wins: 'win',
  meal_log_days: 'log meals on', nutrition_full_days: 'fill', bb_games: 'play', bb_points: 'score',
  chess_rating: 'reach', golf_best_vs_par: 'beat par by', manual: '',
}

const CHIP: Record<string, string> = {
  squat_1rm: 'Squat', bench_1rm: 'Bench', deadlift_1rm: 'Deadlift',
  total_skate_miles: 'Skate', total_cardio_miles: 'Run', hike_miles: 'Hike',
  books_read: 'Read', avg_sleep: 'Sleep', manual: 'Custom',
}

const AREAS: Area[] = [
  { id: 'strong', label: 'Get stronger', sub: 'Bench, squat, deadlift', icon: <DumbbellIcon size={22} />, keys: ['bench_1rm', 'squat_1rm', 'deadlift_1rm'] },
  { id: 'run', label: 'Run more', sub: 'Run, skate or hike miles', icon: <RunIcon size={22} />, keys: ['total_cardio_miles', 'total_skate_miles', 'hike_miles'] },
  { id: 'read', label: 'Read more', sub: 'Books finished', icon: <BookIcon size={22} />, keys: ['books_read'] },
  { id: 'sleep', label: 'Sleep better', sub: 'Average hours a night', icon: <MoonIcon size={22} />, keys: ['avg_sleep'] },
  { id: 'other', label: 'Something else', sub: 'Games, meals, or a custom goal', icon: <TargetIcon size={22} />, keys: [] },
]

const OTHER_EXCLUDE = new Set(['bench_1rm', 'squat_1rm', 'deadlift_1rm', 'total_cardio_miles', 'total_skate_miles', 'hike_miles', 'books_read', 'avg_sleep'])

function fmtDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export interface NewGoalDraft { title: string; metric_key: string; target_value: number; target_unit: string; xp_reward: number }

export function NewGoalFlow({ presets, onCancel, onCreate }: {
  presets: readonly GoalPreset[]
  onCancel: () => void
  onCreate: (g: NewGoalDraft) => Promise<void>
}) {
  const [step, setStep] = useState(1)
  const [areaId, setAreaId] = useState<string | null>(null)
  const [metric, setMetric] = useState<GoalPreset | null>(null)
  const [target, setTarget] = useState('')
  const [by, setBy] = useState('')
  const [custom, setCustom] = useState('')
  const [xp, setXp] = useState('500')
  const [saving, setSaving] = useState(false)

  const area = AREAS.find(a => a.id === areaId) ?? null
  const options = useMemo(() => {
    if (!area) return []
    const keys = area.id === 'other' ? presets.filter(p => !OTHER_EXCLUDE.has(p.key)).map(p => p.key) : area.keys
    return keys.map(k => presets.find(p => p.key === k)).filter((p): p is GoalPreset => !!p)
  }, [area, presets])

  function pickArea(a: Area) {
    setAreaId(a.id)
    const first = a.id === 'other'
      ? presets.find(p => !OTHER_EXCLUDE.has(p.key))
      : presets.find(p => p.key === a.keys[0])
    if (first) pickMetric(first)
    setStep(2)
  }

  function pickMetric(p: GoalPreset) {
    setMetric(p)
    setTarget(String(p.defaultTarget))
  }

  const isManual = metric?.key === 'manual'
  const targetNum = parseFloat(target)
  const valid = !!metric && (isManual ? custom.trim().length > 0 : targetNum > 0)
  const unit = metric?.unit ?? ''
  const byText = by ? ` by ${fmtDate(by)}` : ''
  const sentence = metric
    ? isManual ? `${custom.trim() || '...'}${byText}` : `${VERB[metric.key] || metric.label.toLowerCase()} ${target || '...'}${unit ? ' ' + unit : ''}${byText}`
    : ''

  async function create() {
    if (!metric || !valid || saving) return
    setSaving(true)
    const base = isManual ? custom.trim() : `${CHIP[metric.key] ?? metric.label} ${targetNum}${unit ? ' ' + unit : ''}`
    await onCreate({
      title: `${base}${byText}`.slice(0, 120),
      metric_key: metric.key,
      target_value: isManual ? 1 : targetNum,
      target_unit: unit,
      xp_reward: parseInt(xp) || 500,
    })
    setSaving(false)
  }

  const field = { height: 48, borderRadius: 12, border: '1.5px solid var(--border-default)', background: 'var(--surface-1)', color: 'var(--text-primary)', padding: '0 12px', fontSize: 17, fontWeight: 700, minWidth: 0 } as const
  const pill = { minHeight: 52, borderRadius: 26, fontSize: 15, fontWeight: 700, cursor: 'pointer' } as const

  return (
    <>
      <TopBar title="New goal" back={false} />
      <PageWrapper>
        <div style={{ maxWidth: 560, margin: '0 auto' }}>
          <button type="button" onClick={step === 1 ? onCancel : () => setStep(step - 1)} className="font-mono" style={{ minHeight: 44, background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', cursor: 'pointer', padding: 0 }}>
            {step === 1 ? 'CANCEL' : 'BACK'}
          </button>
          <p style={{ ...MONO_LABEL, color: 'var(--text-secondary)', marginTop: 4 }}>Step {step} of 3</p>

          {step === 1 && (
            <>
              <h2 style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.1, letterSpacing: '-0.03em', margin: '8px 0 18px', color: 'var(--text-primary)' }}>
                What do you want<br />to get better at?
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {AREAS.map(a => (
                  <button key={a.id} type="button" onClick={() => pickArea(a)} style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 72, padding: '0 16px', borderRadius: 20, background: 'var(--surface-1)', border: '1px solid var(--border-default)', cursor: 'pointer', textAlign: 'left', color: 'var(--text-primary)' }}>
                    <span style={{ width: 44, height: 44, borderRadius: 14, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{a.icon}</span>
                    <span style={{ flex: 1 }}>
                      <span style={{ display: 'block', fontSize: 17, fontWeight: 700 }}>{a.label}</span>
                      <span className="font-mono" style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{a.sub}</span>
                    </span>
                    <ChevronRightIcon size={18} color="var(--text-secondary)" />
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 2 && metric && (
            <>
              <h2 style={{ fontSize: 22, fontWeight: 700, margin: '8px 0 14px', color: 'var(--text-primary)' }}>{area?.label}</h2>
              <LedgerCard style={{ padding: 20 }}>
                <p style={{ fontSize: 26, lineHeight: 1.35, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
                  I want to <span style={{ color: 'var(--accent-text, var(--accent))' }}>{sentence || '...'}</span>.
                </p>
              </LedgerCard>

              {options.length > 1 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }} role="group" aria-label="Goal type">
                  {options.map(p => {
                    const on = p.key === metric.key
                    return (
                      <button key={p.key} type="button" aria-pressed={on} onClick={() => pickMetric(p)} style={{ minHeight: 44, padding: '0 16px', borderRadius: 22, fontSize: 14, fontWeight: 700, cursor: 'pointer', background: on ? 'var(--text-primary)' : 'transparent', color: on ? 'var(--surface-0)' : 'var(--text-primary)', border: `1.5px solid ${on ? 'var(--text-primary)' : 'var(--border-default)'}` }}>
                        {CHIP[p.key] ?? p.label}
                      </button>
                    )
                  })}
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
                {isManual ? (
                  <label style={{ flex: '1 1 100%' }}>
                    <span style={{ ...MONO_LABEL, color: 'var(--text-secondary)' }}>Your goal</span>
                    <input value={custom} onChange={e => setCustom(e.target.value)} maxLength={100} placeholder="Run a 5K" style={{ ...field, width: '100%', marginTop: 4, boxSizing: 'border-box' }} />
                  </label>
                ) : (
                  <label style={{ flex: '1 1 120px' }}>
                    <span style={{ ...MONO_LABEL, color: 'var(--text-secondary)' }}>Target{unit ? ` (${unit})` : ''}</span>
                    <input type="number" inputMode="decimal" step="any" value={target} onChange={e => setTarget(e.target.value)} className="font-mono" style={{ ...field, width: '100%', marginTop: 4, boxSizing: 'border-box' }} />
                  </label>
                )}
                <label style={{ flex: '1 1 160px' }}>
                  <span style={{ ...MONO_LABEL, color: 'var(--text-secondary)' }}>By (optional)</span>
                  <input type="date" value={by} onChange={e => setBy(e.target.value)} className="font-mono" style={{ ...field, width: '100%', marginTop: 4, boxSizing: 'border-box' }} />
                </label>
              </div>

              <button type="button" disabled={!valid} onClick={() => setStep(3)} style={{ ...pill, width: '100%', marginTop: 20, border: 'none', background: 'var(--accent)', color: 'var(--text-primary)', opacity: valid ? 1 : 0.5 }}>
                Continue
              </button>
            </>
          )}

          {step === 3 && metric && (
            <>
              <h2 style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.02em', margin: '8px 0 16px', color: 'var(--text-primary)' }}>
                Ready to commit?
              </h2>
              <LedgerCard style={{ padding: 20 }}>
                <p style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>I want to {sentence}.</p>
                <label style={{ display: 'block', marginTop: 16 }}>
                  <span style={{ ...MONO_LABEL, color: 'var(--text-secondary)' }}>XP reward</span>
                  <input type="number" inputMode="numeric" value={xp} onChange={e => setXp(e.target.value)} className="font-mono" style={{ ...field, width: '100%', marginTop: 4, boxSizing: 'border-box' }} />
                </label>
              </LedgerCard>
              <button type="button" disabled={saving} onClick={() => void create()} style={{ ...pill, width: '100%', marginTop: 20, border: 'none', background: 'var(--accent)', color: 'var(--text-primary)', opacity: saving ? 0.6 : 1 }}>
                {saving ? 'Saving...' : 'Create goal'}
              </button>
            </>
          )}
        </div>
      </PageWrapper>
    </>
  )
}
