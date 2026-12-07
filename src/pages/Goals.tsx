import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Toast } from '../components/ui/Toast'
import { useMetricValues, useGoalsList, insertGoal, removeGoal, markGoalComplete } from '../hooks/useGoals'
import type { MetricValues } from '../hooks/useGoals'
import { deleteWithUndo } from '../lib/deleteWithUndo'
import { useStore } from '../store/useStore'
import { playGoalComplete } from '../lib/sounds'
import type { Goal } from '../types'
import { DumbbellIcon, SkateIcon, RunIcon, BookIcon, GamepadIcon, TargetIcon, TrophyIcon, TrashIcon, MoonIcon, ArrowUpRightIcon, UtensilsIcon, BasketballIcon, ChessIcon, GolfIcon, MountainIcon } from '../components/ui/Icon'
import { usePageTitle } from '../hooks/usePageTitle'
import { TONES, MONO_LABEL, BIG_NUM } from '../components/stats-pages/ledger'

// ── Preset metric options ────────────────────────────────────
const GOAL_PRESETS = [
  { key: 'squat_1rm',          label: 'Squat 1RM',       unit: 'lbs',   defaultTarget: 315 },
  { key: 'bench_1rm',          label: 'Bench 1RM',       unit: 'lbs',   defaultTarget: 225 },
  { key: 'deadlift_1rm',       label: 'Deadlift 1RM',    unit: 'lbs',   defaultTarget: 405 },
  { key: 'total_skate_miles',  label: 'Skate Miles',     unit: 'miles', defaultTarget: 100 },
  { key: 'total_cardio_miles', label: 'Cardio Miles',    unit: 'miles', defaultTarget: 50  },
  { key: 'books_read',         label: 'Books Read',      unit: 'books', defaultTarget: 20  },
  { key: 'fn_wins',            label: 'Fortnite Wins',   unit: 'wins',  defaultTarget: 10  },
  { key: 'avg_sleep',          label: 'Avg Sleep',       unit: 'hrs',   defaultTarget: 7   },
  { key: 'meal_log_days',      label: 'Log Meals (days)',       unit: 'days',  defaultTarget: 20  },
  { key: 'nutrition_full_days',label: 'Full Days (3+ meals)',   unit: 'days',  defaultTarget: 10  },
  { key: 'bb_games',           label: 'Basketball Games',       unit: 'games', defaultTarget: 10  },
  { key: 'bb_points',          label: 'Basketball Points',      unit: 'pts',   defaultTarget: 200 },
  { key: 'chess_rating',       label: 'Chess Rating',           unit: 'elo',   defaultTarget: 1200 },
  { key: 'golf_best_vs_par',   label: 'Golf: Beat Par By',      unit: 'strokes', defaultTarget: 5 },
  { key: 'pb_wins',            label: 'Pickleball Wins',        unit: 'wins',  defaultTarget: 20  },
  { key: 'hike_miles',         label: 'Hiking Miles',           unit: 'miles', defaultTarget: 50  },
  { key: 'manual',             label: 'Custom Goal',     unit: '',      defaultTarget: 1   },
] as const

type MetricKey = typeof GOAL_PRESETS[number]['key']

function presetFor(key: string) {
  return GOAL_PRESETS.find(p => p.key === key) ?? GOAL_PRESETS[GOAL_PRESETS.length - 1]
}

function GoalIcon({ metricKey, size = 18, color = 'var(--text-muted)' }: { metricKey: string; size?: number; color?: string }) {
  if (metricKey === 'squat_1rm' || metricKey === 'bench_1rm' || metricKey === 'deadlift_1rm') return <DumbbellIcon size={size} color={color} />
  if (metricKey === 'total_skate_miles') return <SkateIcon size={size} color={color} />
  if (metricKey === 'total_cardio_miles') return <RunIcon size={size} color={color} />
  if (metricKey === 'books_read') return <BookIcon size={size} color={color} />
  if (metricKey === 'fn_wins') return <GamepadIcon size={size} color={color} />
  if (metricKey === 'avg_sleep') return <MoonIcon size={size} color={color} />
  if (metricKey === 'meal_log_days' || metricKey === 'nutrition_full_days') return <UtensilsIcon size={size} color={color} />
  if (metricKey === 'bb_games' || metricKey === 'bb_points') return <BasketballIcon size={size} color={color} />
  if (metricKey === 'chess_rating') return <ChessIcon size={size} color={color} />
  if (metricKey === 'golf_best_vs_par') return <GolfIcon size={size} color={color} />
  if (metricKey === 'pb_wins') return <TargetIcon size={size} color={color} />
  if (metricKey === 'hike_miles') return <MountainIcon size={size} color={color} />
  return <TargetIcon size={size} color={color} />
}

function currentFor(key: string, vals: MetricValues | null): number {
  if (!vals || key === 'manual') return 0
  return (vals as unknown as Record<string, number>)[key] ?? 0
}

// ── Add Goal form ────────────────────────────────────────────
interface GoalForm { metric_key: MetricKey; target_value: string; title: string; xp_reward: string }

function AddGoalPanel({ onAdded, onToast }: { onAdded: () => void; onToast: (message: string, undo?: () => void) => void }) {
  const [open, setOpen] = useState(false)
  const { register, handleSubmit, watch, setValue, reset, formState: { isSubmitting } } = useForm<GoalForm>({
    defaultValues: { metric_key: 'squat_1rm', target_value: '315', title: '', xp_reward: '500' },
  })
  const metricKey = watch('metric_key')
  const preset = presetFor(metricKey)

  // Auto-fill title and target when preset changes
  const handleMetricChange = (key: MetricKey) => {
    const p = presetFor(key)
    setValue('metric_key', key)
    setValue('target_value', String(p.defaultTarget))
    setValue('title', key === 'manual' ? '' : `${p.label} ${p.defaultTarget}${p.unit ? ' ' + p.unit : ''}`)
  }

  const onSubmit = async (data: GoalForm) => {
    const p = presetFor(data.metric_key)
    const res = await insertGoal({
      title: data.title || `${p.label} goal`,
      metric_key: data.metric_key,
      target_value: parseFloat(data.target_value),
      target_unit: p.unit,
      xp_reward: parseInt(data.xp_reward) || 500,
    })
    if (res.kind === 'no-user') return
    if (res.kind === 'error') { onToast('Failed to save — try again'); return }
    const insertedId = res.id
    reset()
    setOpen(false)
    onAdded()
    onToast('Goal added', () => {
      removeGoal(insertedId).then(() => onAdded())
    })
  }

  return (
    <div className="mb-5">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-center gap-2 font-bold transition-all"
        style={{ height: 52, borderRadius: 26, background: open ? 'var(--text-primary)' : 'transparent', color: open ? 'var(--surface-0)' : 'var(--text-primary)', border: '1.5px solid var(--text-primary)', fontSize: 15 }}
      >
        {open ? 'Cancel' : 'New Goal'}
      </button>
      {open && (
        <Card className="mt-3 pop-in">
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>Type</label>
              <select
                {...register('metric_key')}
                onChange={e => handleMetricChange(e.target.value as MetricKey)}
                className="px-3 py-2 rounded-lg outline-none"
                style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
              >
                {GOAL_PRESETS.map(p => (
                  <option key={p.key} value={p.key}>{p.label}</option>
                ))}
              </select>
            </div>
            <Input
              label="Goal Title"
              type="text"
              placeholder={`e.g. ${preset.label} ${preset.defaultTarget}`}
              maxLength={120}
              {...register('title', { maxLength: 120 })}
            />
            <div className="flex gap-3">
              <Input
                label={`Target${preset.unit ? ` (${preset.unit})` : ''}`}
                type="number"
                step="any"
                placeholder={String(preset.defaultTarget)}
                className="flex-1"
                {...register('target_value', { required: true })}
              />
              <Input
                label="XP Reward"
                type="number"
                placeholder="500"
                className="flex-1"
                {...register('xp_reward')}
              />
            </div>
            <Button type="submit" fullWidth loading={isSubmitting} disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Add Goal'}
            </Button>
          </form>
        </Card>
      )}
    </div>
  )
}

// Which metric keys link to which page
const METRIC_LINK: Record<string, string> = {
  squat_1rm:          '/lifting',
  bench_1rm:          '/lifting',
  deadlift_1rm:       '/lifting',
  total_skate_miles:  '/skate',
  total_cardio_miles: '/cardio',
  books_read:         '/books',
  fn_wins:            '/fortnite',
  meal_log_days:       '/nutrition',
  nutrition_full_days: '/nutrition',
  bb_games:            '/basketball',
  bb_points:           '/basketball',
  chess_rating:        '/chess',
  golf_best_vs_par:    '/golf',
  pb_wins:             '/pickleball',
  hike_miles:          '/hiking',
}

// ── Goal card ────────────────────────────────────────────────
const GOAL_TONE_ORDER = [1, 4, 3, 2, 0]

function GoalCard({ goal, current, tone, onComplete, onDelete, onNavigate }: {
  goal: Goal
  current: number
  tone: number
  onComplete: () => void
  onDelete: () => void
  onNavigate: (path: string) => void
}) {
  const [confirming, setConfirming] = useState(false)
  const linkedPage = METRIC_LINK[goal.metric_key]
  const pct = goal.metric_key === 'manual'
    ? (goal.status === 'completed' ? 100 : 0)
    : Math.min((current / goal.target_value) * 100, 100)
  const isAutoComplete = pct >= 100 && goal.status === 'active'
  const t = TONES[GOAL_TONE_ORDER[tone % GOAL_TONE_ORDER.length]]
  const btn = { minHeight: 44, borderRadius: 22, fontSize: 13, fontWeight: 700, border: `1.5px solid ${t.fg}`, background: 'transparent', color: t.fg } as const

  return (
    <div className="mb-3" style={{ background: t.bg, color: t.fg, borderRadius: 24, padding: 16 }}>
      <div className="flex items-center gap-4">
        <div style={{ ...BIG_NUM, fontSize: 48, minWidth: 96 }} className="font-mono">
          {goal.metric_key === 'manual' ? (pct >= 100 ? '100' : '0') : Math.round(pct)}<span style={{ fontSize: 20 }}>%</span>
        </div>
        <div className="flex-1 min-w-0">
          <p style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.2 }}>{goal.title}</p>
          <p className="font-mono" style={{ fontSize: 12, opacity: 0.85, marginTop: 2 }}>
            {goal.metric_key === 'manual'
              ? `+${goal.xp_reward} XP`
              : `${current.toFixed(current % 1 === 0 ? 0 : 1)} / ${goal.target_value} ${goal.target_unit} / +${goal.xp_reward} XP`}
          </p>
        </div>
        <GoalIcon metricKey={goal.metric_key} size={20} color={t.fg} />
      </div>

      {goal.metric_key !== 'manual' && (
        <div style={{ height: 6, borderRadius: 3, background: `color-mix(in srgb, ${t.fg} 22%, transparent)`, marginTop: 12 }}>
          <div style={{ width: `${pct}%`, height: 6, borderRadius: 3, background: t.fg }} />
        </div>
      )}

      {isAutoComplete && (
        <p className="font-mono" style={{ fontSize: 12, fontWeight: 700, marginTop: 10 }}>Target reached! Mark it complete.</p>
      )}

      <div className="flex gap-2 mt-3">
        {!confirming ? (
          <>
            {linkedPage && (
              <button
                type="button"
                onClick={() => onNavigate(linkedPage)}
                className="px-3 flex items-center gap-1"
                style={{ ...btn, flexShrink: 0 }}
                title="View history for this metric"
              >
                History <ArrowUpRightIcon size={12} color={t.fg} />
              </button>
            )}
            <button
              type="button"
              onClick={onComplete}
              className="flex-1 transition-all flex items-center justify-center gap-1.5"
              style={isAutoComplete ? { ...btn, background: t.fg, color: t.bg } : btn}
            >
              {isAutoComplete ? <><TrophyIcon size={12} color="currentColor" /> Complete!</> : 'Mark complete'}
            </button>
            <button
              type="button"
              aria-label="Delete goal"
              onClick={() => setConfirming(true)}
              className="flex items-center justify-center"
              style={{ ...btn, width: 44, flexShrink: 0 }}
            >
              <TrashIcon size={14} color={t.fg} />
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onDelete} className="flex-1" style={{ ...btn, background: 'var(--red)', borderColor: 'var(--red)', color: 'var(--color-paper)' }}>Delete</button>
            <button type="button" onClick={() => setConfirming(false)} className="flex-1" style={btn}>Cancel</button>
          </>
        )}
      </div>
    </div>
  )
}

// ── Main page ────────────────────────────────────────────────
export function Goals() {
  usePageTitle('Goals')
  const navigate = useNavigate()
  const { goals, load } = useGoalsList()
  const [toast, setToast] = useState<string | null>(null)
  const [undo,  setUndo]  = useState<(() => void) | null>(null)
  const vals = useMetricValues()
  const refreshXP = useStore(s => s.refreshXP)

  function showToast(message: string, undoFn?: () => void) {
    setToast(message)
    setUndo(() => undoFn ?? null)
  }

  async function complete(goal: Goal) {
    if (!(await markGoalComplete(goal.id))) return
    playGoalComplete()
    showToast(`+${goal.xp_reward} XP · Goal complete!`)
    await refreshXP()
    await load()  // P1-11: must await so goal list reflects completion immediately
  }

  async function deleteGoal(id: string) {
    if (await deleteWithUndo('goals', id, load)) await load()
  }

  const active    = goals.filter(g => g.status === 'active')
  const completed = goals.filter(g => g.status === 'completed')

  return (
    <>
      <TopBar title="Goals" />
      <PageWrapper>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-2 mb-5">
          {[
            { label: 'Active',    value: active.length    },
            { label: 'Complete',  value: completed.length },
            { label: 'XP Earned', value: completed.reduce((s, g) => s + g.xp_reward, 0) },
          ].map(s => (
            <div key={s.label} className="text-center" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 16, padding: '10px 4px' }}>
              <p style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', lineHeight: 1 }}>{s.value.toLocaleString()}</p>
              <p style={{ ...MONO_LABEL, fontSize: 10, letterSpacing: '0.06em', color: 'var(--text-secondary)', marginTop: 4 }}>{s.label}</p>
            </div>
          ))}
        </div>

        <AddGoalPanel onAdded={load} onToast={showToast} />

        {/* Active goals */}
        {active.length === 0 ? (
          <div style={{ padding: '12px 0' }}>
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', marginBottom: 14, fontSize: 13 }}>No active goals yet — try one of these:</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { label: 'Bench 225 lbs',   metric: 'bench_1rm',         target: 225, unit: 'lbs',   xp: 500 },
                { label: 'Skate 100 miles', metric: 'total_skate_miles', target: 100, unit: 'miles', xp: 400 },
                { label: 'Run 50 miles',    metric: 'total_cardio_miles', target: 50,  unit: 'miles', xp: 300 },
                { label: 'Read 5 books',    metric: 'books_read',         target: 5,   unit: 'books', xp: 250 },
                { label: 'Sleep 7h avg',    metric: 'avg_sleep',          target: 7,   unit: 'hrs',   xp: 200 },
              ].map(t => (
                <button
                  key={t.metric}
                  onClick={async () => {
                    const res = await insertGoal({
                      title: t.label,
                      metric_key: t.metric, target_value: t.target,
                      target_unit: t.unit, xp_reward: t.xp,        // P1-10: required fields
                      status: 'active',
                    })
                    if (res.kind === 'no-user') return
                    if (res.kind === 'error') { showToast('Failed to add — try again'); return }
                    await load()  // P1-11: await so list refreshes immediately
                    const insertedId = res.id
                    showToast('Goal added', () => {
                      removeGoal(insertedId).then(() => load())
                    })
                  }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '12px 14px', borderRadius: 12, textAlign: 'left',
                    background: 'var(--input-bg)', border: '1px dashed var(--border)',
                    color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 13, fontWeight: 600,
                    transition: 'all 0.15s',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--accent)')}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}
                >
                  <GoalIcon metricKey={t.metric} size={16} color="var(--accent)" />
                  <span>{t.label}</span>
                  <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>+ Add</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          active.map((g, gi) => (
            <GoalCard
              key={g.id}
              goal={g}
              tone={gi}
              current={currentFor(g.metric_key, vals)}
              onComplete={() => complete(g)}
              onDelete={() => deleteGoal(g.id)}
              onNavigate={navigate}
            />
          ))
        )}

        {/* Completed goals */}
        {completed.length > 0 && (
          <>
            <p className="text-xs uppercase tracking-widest font-mono mt-4 mb-3 font-semibold" style={{ color: 'var(--text-tertiary)' }}>Completed</p>
            {completed.map(g => (
              <div
                key={g.id}
                className="rounded-xl px-4 py-3 mb-2 flex items-center justify-between"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border-subtle)', opacity: 0.6 }}
              >
                <div className="flex items-center gap-2">
                  <GoalIcon metricKey={g.metric_key} size={15} color="var(--text-muted)" />
                  <div>
                    <p className="text-sm" style={{ color: 'var(--text-primary)' }}>{g.title}</p>
                    {g.completed_at && (
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {new Date(g.completed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </p>
                    )}
                  </div>
                </div>
                <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>+{g.xp_reward} XP</span>
              </div>
            ))}
          </>
        )}
      </PageWrapper>
      {toast && <Toast message={toast} onUndo={undo ?? undefined} onDone={() => { setToast(null); setUndo(null) }} />}
    </>
  )
}
