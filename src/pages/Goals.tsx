import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Card } from '../components/ui/Card'
import { ProgressBar } from '../components/ui/ProgressBar'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Toast } from '../components/ui/Toast'
import { supabase } from '../lib/supabase'
import { deleteWithUndo } from '../lib/deleteWithUndo'
import { useStore } from '../store/useStore'
import { playGoalComplete } from '../lib/sounds'
import type { Goal } from '../types'
import { DumbbellIcon, SkateIcon, RunIcon, BookIcon, GamepadIcon, TargetIcon, TrophyIcon, TrashIcon, MoonIcon, ArrowUpRightIcon, UtensilsIcon, BasketballIcon, ChessIcon, GolfIcon, MountainIcon } from '../components/ui/Icon'
import { localDateStr } from '../lib/utils'
import { usePageTitle } from '../hooks/usePageTitle'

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

// ── Current values hook ──────────────────────────────────────
interface MetricValues {
  squat_1rm:          number
  bench_1rm:          number
  deadlift_1rm:       number
  total_skate_miles:  number
  total_cardio_miles: number
  books_read:         number
  fn_wins:            number
  avg_sleep:          number
  meal_log_days:      number
  nutrition_full_days: number
  bb_games:           number
  bb_points:          number
  chess_rating:       number
  golf_best_vs_par:   number
  pb_wins:            number
  hike_miles:         number
}

function useMetricValues() {
  const [vals, setVals] = useState<MetricValues | null>(null)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
      const cutoff = localDateStr(thirtyDaysAgo)

      const [prs, skate, cardio, books, wins, sleep, meals, basketball, chess, golf, pickleball, hiking] = await Promise.all([
        supabase.from('pr_history').select('lift, est_1rm').eq('user_id', user.id),
        supabase.from('skate_sessions').select('miles').eq('user_id', user.id),
        supabase.from('cardio_sessions').select('distance_miles').eq('user_id', user.id),
        supabase.from('books').select('id').eq('user_id', user.id).not('date_finished', 'is', null),
        supabase.from('fortnite_games').select('id').eq('user_id', user.id).eq('win', true),
        supabase.from('sleep_log').select('hours_slept').eq('user_id', user.id).eq('is_nap', false).gte('date', cutoff),
        supabase.from('meals').select('date').eq('user_id', user.id),
        supabase.from('basketball_sessions').select('points').eq('user_id', user.id),
        supabase.from('chess_games').select('rating_after').eq('user_id', user.id),
        supabase.from('golf_rounds').select('score, par').eq('user_id', user.id),
        supabase.from('pickleball_games').select('id').eq('user_id', user.id).eq('win', true),
        supabase.from('hiking_sessions').select('distance_miles').eq('user_id', user.id),
      ])

      const bestPR = (lift: string) =>
        (prs.data ?? [])
          .filter((r: { lift: string; est_1rm: number }) => r.lift === lift)
          .reduce((m: number, r: { lift: string; est_1rm: number }) => Math.max(m, r.est_1rm), 0)

      const sleepRows = sleep.data ?? []
      const avgSleep  = sleepRows.length
        ? sleepRows.reduce((s: number, r: { hours_slept: number }) => s + (r.hours_slept ?? 0), 0) / sleepRows.length
        : 0

      // meals table may not exist yet (phase7 migration) — error -> empty rows, degrades silently
      const mealsByDate: Record<string, number> = {}
      for (const r of (meals.data ?? []) as { date: string }[]) mealsByDate[r.date] = (mealsByDate[r.date] ?? 0) + 1
      const mealLogDays  = Object.keys(mealsByDate).length
      const fullDays     = Object.values(mealsByDate).filter(c => c >= 3).length

      const chessRatings = (chess.data ?? []).map((r: { rating_after: number | null }) => r.rating_after).filter((r): r is number => r != null)
      const bestChessRating = chessRatings.length ? Math.max(...chessRatings) : 0

      const golfVsPar = (golf.data ?? []).map((r: { score: number; par: number }) => r.par - r.score)
      const bestGolfVsPar = golfVsPar.length ? Math.max(...golfVsPar) : 0

      setVals({
        squat_1rm:          bestPR('Squat'),
        bench_1rm:          bestPR('Bench'),
        deadlift_1rm:       bestPR('Deadlift'),
        total_skate_miles:  (skate.data ?? []).reduce((s: number, r: { miles: number }) => s + r.miles, 0),
        total_cardio_miles: (cardio.data ?? []).reduce((s: number, r: { distance_miles: number }) => s + r.distance_miles, 0),
        books_read:         books.data?.length ?? 0,
        fn_wins:            wins.data?.length ?? 0,
        avg_sleep:          Math.round(avgSleep * 10) / 10,
        meal_log_days:      mealLogDays,
        nutrition_full_days: fullDays,
        bb_games:           basketball.data?.length ?? 0,
        bb_points:          (basketball.data ?? []).reduce((s: number, r: { points: number }) => s + (r.points ?? 0), 0),
        chess_rating:       bestChessRating,
        golf_best_vs_par:   bestGolfVsPar,
        pb_wins:            pickleball.data?.length ?? 0,
        hike_miles:         (hiking.data ?? []).reduce((s: number, r: { distance_miles: number }) => s + (r.distance_miles ?? 0), 0),
      })
    }
    load()
  }, [])

  return vals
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
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const p = presetFor(data.metric_key)
    const { data: inserted, error } = await supabase.from('goals').insert({
      user_id: user.id,
      title: data.title || `${p.label} goal`,
      metric_key: data.metric_key,
      target_value: parseFloat(data.target_value),
      target_unit: p.unit,
      xp_reward: parseInt(data.xp_reward) || 500,
    }).select('id').single()
    if (error || !inserted) { onToast('Failed to save — try again'); return }
    const insertedId = inserted.id
    reset()
    setOpen(false)
    onAdded()
    onToast('Goal added', () => {
      supabase.from('goals').delete().eq('id', insertedId).then(() => onAdded())
    })
  }

  return (
    <div className="mb-5">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold transition-all"
        style={{ background: open ? 'var(--accent)' : 'var(--input-bg)', color: open ? 'var(--base-bg)' : 'var(--accent)', border: '1px solid var(--accent)', fontSize: 15 }}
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
function GoalCard({ goal, current, onComplete, onDelete, onNavigate }: {
  goal: Goal
  current: number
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

  return (
    <Card
      className="mb-3"
      style={{
        border: isAutoComplete ? '1px solid var(--accent)' : undefined,
        boxShadow: isAutoComplete ? 'var(--shadow-sm)' : 'none',
      }}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 8, background: 'var(--input-bg)', flexShrink: 0 }}>
            <GoalIcon metricKey={goal.metric_key} size={17} color="var(--text-secondary)" />
          </div>
          <p className="font-semibold text-sm truncate" style={{ color: 'var(--text-primary)' }}>{goal.title}</p>
        </div>
        <span className="text-xs font-bold ml-2 shrink-0" style={{ color: 'var(--accent)' }}>
          +{goal.xp_reward} XP
        </span>
      </div>

      {goal.metric_key !== 'manual' && (
        <div className="mb-2">
          <div className="flex justify-between text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
            <span>{current.toFixed(current % 1 === 0 ? 0 : 1)} {goal.target_unit}</span>
            <span>{goal.target_value} {goal.target_unit}</span>
          </div>
          <ProgressBar value={pct / 100} height={8} />
        </div>
      )}

      {isAutoComplete && (
        <p className="text-xs font-bold mb-2" style={{ color: 'var(--accent)' }}>Target reached! Mark it complete.</p>
      )}

      <div className="flex gap-2 mt-2">
        {!confirming ? (
          <>
            {linkedPage && (
              <button
                type="button"
                onClick={() => onNavigate(linkedPage)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1"
                style={{ background: 'var(--input-bg)', color: 'var(--accent)', border: '1px solid var(--border)', flexShrink: 0 }}
                title="View history for this metric"
              >
                History <ArrowUpRightIcon size={12} color="var(--accent)" />
              </button>
            )}
            <button
              onClick={onComplete}
              className="flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5"
              style={{
                background: isAutoComplete ? 'var(--accent)' : 'var(--input-bg)',
                color: isAutoComplete ? 'var(--base-bg)' : 'var(--text-muted)',
                border: isAutoComplete ? 'none' : '1px solid var(--border)',
              }}
            >
              {isAutoComplete ? <><TrophyIcon size={12} color="currentColor" /> Complete!</> : 'Mark Complete'}
            </button>
            <button
              onClick={() => setConfirming(true)}
              className="px-3 py-1.5 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--input-bg)', color: 'var(--text-muted)', border: '1px solid var(--border-faint)' }}
            >
              <TrashIcon size={14} color="#666" />
            </button>
          </>
        ) : (
          <>
            <button onClick={onDelete} className="flex-1 py-1.5 rounded-lg text-xs font-bold" style={{ background: '#E94560', color: 'var(--text-primary)' }}>Delete</button>
            <button onClick={() => setConfirming(false)} className="flex-1 py-1.5 rounded-lg text-xs" style={{ background: 'var(--input-bg)', color: 'var(--text-muted)' }}>Cancel</button>
          </>
        )}
      </div>
    </Card>
  )
}

// ── Main page ────────────────────────────────────────────────
export function Goals() {
  usePageTitle('Goals')
  const navigate = useNavigate()
  const [goals, setGoals] = useState<Goal[]>([])
  const [toast, setToast] = useState<string | null>(null)
  const [undo,  setUndo]  = useState<(() => void) | null>(null)
  const vals = useMetricValues()
  const refreshXP = useStore(s => s.refreshXP)

  function showToast(message: string, undoFn?: () => void) {
    setToast(message)
    setUndo(() => undoFn ?? null)
  }

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data } = await supabase.from('goals').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    setGoals((data ?? []) as Goal[])
  }

  useEffect(() => { load() }, [])

  async function complete(goal: Goal) {
    const { error } = await supabase.from('goals').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('id', goal.id)
    if (error) return
    playGoalComplete()
    showToast(`+${goal.xp_reward} XP — Goal complete!`)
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
            <div key={s.label} className="rounded-xl p-3 text-center" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-subtle)' }}>
              <p style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--font-mono)', lineHeight: 1 }}>{s.value.toLocaleString()}</p>
              <p className="section-label mt-1">{s.label}</p>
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
                    const { data: { user } } = await supabase.auth.getUser()
                    if (!user) return
                    const { data: inserted, error } = await supabase.from('goals').insert({
                      user_id: user.id, title: t.label,
                      metric_key: t.metric, target_value: t.target,
                      target_unit: t.unit, xp_reward: t.xp,        // P1-10: required fields
                      status: 'active',
                    }).select('id').single()
                    if (error || !inserted) { showToast('Failed to add — try again'); return }
                    await load()  // P1-11: await so list refreshes immediately
                    const insertedId = inserted.id
                    showToast('Goal added', () => {
                      supabase.from('goals').delete().eq('id', insertedId).then(() => load())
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
          active.map(g => (
            <GoalCard
              key={g.id}
              goal={g}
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
