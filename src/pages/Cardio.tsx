import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, CartesianGrid } from 'recharts'
import { TopBar } from '../components/layout/TopBar'
import { LogHero } from '../components/logs/LogHero'
import { CardioWeekQuestCard } from '../components/logs/CardioQuest'
import { DeskCard, DeskRow, DeskBars, weeklyBars } from '../components/logs/desktopCharts'
import { DesktopLogHeader, PhoneOnly, LogColumns } from '../components/logs/desktopLog'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Card } from '../components/ui/Card'
import { DetailsToggle } from '../components/ui/DetailsToggle'
import { Input } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { Toast } from '../components/ui/Toast'
import { EditModal } from '../components/ui/EditModal'
import { fetchAll } from '../lib/fetchAll'
import { supabase } from '../lib/supabase'
import { enqueueWrite } from '../lib/offlineQueue'
import { deleteWithUndo } from '../lib/deleteWithUndo'
import { XP_RATES } from '../lib/xp'
import { CHART_TOOLTIP_STYLE, today, formatDate, formatDateTooltip, localDateStr } from '../lib/utils'
import { getLastUsed, setLastUsed } from '../lib/lastUsed'
import { useStore } from '../store/useStore'
import { playXPGain } from '../lib/sounds'
import { ActivityIconComp, EditIcon, ZapIcon } from '../components/ui/Icon'
import { usePageTitle } from '../hooks/usePageTitle'
import { useStreak } from '../hooks/useStreak'
import { ChartSkeleton, ChartEmptyState } from '../components/ui/Skeleton'
import { FirstUseTip } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { HistoryControls, useHistoryFilter } from '../components/ui/HistoryControls'
import { fromDisplayDistance, toDisplayDistance, fromDisplayPace, toDisplayPace, distanceLabel, paceLabel, fmtPace } from '../lib/units'

const SPLITS_KEY = 'youxp-run-splits'
function getSplitsMap(): Record<string, string[]> {
  try { return JSON.parse(localStorage.getItem(SPLITS_KEY) ?? '{}') } catch { return {} }
}
function saveSplitsForSession(id: string, raw: string) {
  const splits = raw.split(',').map(s => s.trim()).filter(Boolean)
  if (!splits.length) return
  const m = getSplitsMap()
  m[id] = splits
  localStorage.setItem(SPLITS_KEY, JSON.stringify(m))
}

const ACTIVITIES = [
  { key: 'run',   label: 'Run'   },
  { key: 'bike',  label: 'Bike'  },
  { key: 'swim',  label: 'Swim'  },
  { key: 'walk',  label: 'Walk'  },
  { key: 'skate', label: 'Skate' },
] as const

type ActivityKey = typeof ACTIVITIES[number]['key']

function activityMeta(key: string) {
  return ACTIVITIES.find(a => a.key === key) ?? { key: 'run', label: 'Run' }
}

// ── Unified session type ──────────────────────────────────────
interface Session {
  id: string
  date: string
  activity: ActivityKey
  distance: number
  duration_mins: number | null
  notes: string | null
  elevation?: number | null
  source: 'cardio' | 'skate'
  fastest_mile?: number | null
}

function cardioRate(activity: string): number {
  if (activity === 'run')  return XP_RATES.cardio_run_per_mile
  if (activity === 'bike') return XP_RATES.cardio_bike_per_mile
  if (activity === 'swim') return XP_RATES.cardio_swim_per_mile
  if (activity === 'walk') return XP_RATES.cardio_walk_per_mile
  return XP_RATES.cardio_per_mile
}

function sessionXP(s: Session) {
  return s.source === 'skate'
    ? Math.round(s.distance * XP_RATES.skate_per_mile)
    : Math.round(s.distance * cardioRate(s.activity))
}

// ── Log form ─────────────────────────────────────────────────
interface CardioForm {
  date: string
  activity: ActivityKey
  distance: string
  duration_mins: string
  fastest_mile: string
  notes: string
  elevation: string
  splits: string
}

function LogCardioPanel({ onLogged }: { onLogged: () => void }) {
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [unusualOk, setUnusualOk] = useState('')
  const [more, setMore] = useState(false)
  const [undo, setUndo]   = useState<(() => void) | null>(null)
  const refreshXP             = useStore(s => s.refreshXP)
  const refreshActivity       = useStore(s => s.refreshActivity)
  const addOptimisticActivity = useStore(s => s.addOptimisticActivity)
  const { register, handleSubmit, watch, reset, setValue, formState: { isSubmitting } } = useForm<CardioForm>({
    defaultValues: { date: today(), activity: getLastUsed('cardio-type', 'run') as ActivityKey, distance: '', duration_mins: '', fastest_mile: '', notes: '', splits: '', elevation: '' },
  })
  const activity = watch('activity')
  const isSkate  = activity === 'skate'
  const draftMiles = parseFloat(watch('distance')) || 0
  const draftMins  = parseFloat(watch('duration_mins')) || 0
  const draftXP    = Math.round(fromDisplayDistance(draftMiles) * (isSkate ? XP_RATES.skate_per_mile : cardioRate(activity)))
  const draftPace  = draftMiles > 0 && draftMins > 0 ? draftMins / draftMiles : 0
  const paceStr    = draftPace ? `${Math.floor(draftPace)}:${String(Math.round((draftPace % 1) * 60) % 60).padStart(2, '0')}` : null
  const stepMiles  = (d: number) => setValue('distance', String(Math.max(0, Math.round((draftMiles + d) * 100) / 100)), { shouldDirty: true })

  const onSubmit = async (data: CardioForm) => {
    const { data: { user } } = navigator.onLine ? await supabase.auth.getUser() : { data: { user: (await supabase.auth.getSession()).data.session?.user ?? null } }
    if (!user) return
    const miles = fromDisplayDistance(parseFloat(data.distance))
    // Guard against NaN / negative values from cleared or malformed input (P1-13)
    if (!isFinite(miles) || miles <= 0) return
    if (miles > 100 && unusualOk !== data.distance) {
      setUnusualOk(data.distance)
      setToast('That distance looks unusually large. Tap Log again to save it anyway.')
      return
    }

    setLastUsed('cardio-type', data.activity)
    if (!navigator.onLine) {
      if (isSkate) enqueueWrite('skate_sessions', {
        user_id: user.id, date: data.date, miles, duration: data.duration_mins ? `${data.duration_mins}m` : null,
        fastest_mile: data.fastest_mile ? fromDisplayPace(parseFloat(data.fastest_mile)) : null,
      })
      else enqueueWrite('cardio_sessions', {
        user_id: user.id, date: data.date, activity: data.activity, distance_miles: miles,
        duration_mins: data.duration_mins ? parseInt(data.duration_mins) : null, notes: data.notes || null,
      })
      setToast('Saved offline - will sync when online')
      return
    }
    let insertedTable = 'cardio_sessions'
    let insertedId: string | null = null
    if (isSkate) {
      const { data: inserted, error } = await supabase.from('skate_sessions').insert({
        user_id: user.id,
        date: data.date,
        miles,
        duration: data.duration_mins ? `${data.duration_mins}m` : null,
        fastest_mile: data.fastest_mile ? fromDisplayPace(parseFloat(data.fastest_mile)) : null,
      }).select('id').single()
      if (error || !inserted) { setToast('Failed to save. Please try again.'); return }
      insertedTable = 'skate_sessions'; insertedId = inserted.id
    } else {
      const { data: inserted, error } = await supabase.from('cardio_sessions').insert({
        user_id: user.id,
        date: data.date,
        activity: data.activity,
        distance_miles: miles,
        duration_mins: data.duration_mins ? parseInt(data.duration_mins) : null,
        notes: data.notes || null,
        elevation_gain_ft: data.elevation ? Math.max(0, parseFloat(data.elevation)) : null,
        splits: data.activity === 'run' && data.splits.trim() ? data.splits.trim() : null,
      }).select('id').single()
      if (error || !inserted) { setToast('Failed to save. Please try again.'); return }
      insertedId = inserted.id
      if (data.splits.trim() && data.activity === 'run') {
        saveSplitsForSession(inserted.id, data.splits)
      }
    }

    const xp = isSkate
      ? Math.round(miles * XP_RATES.skate_per_mile)
      : Math.round(miles * cardioRate(data.activity))
    const { label } = activityMeta(data.activity)
    playXPGain()
    setUndo(() => async () => {
      await supabase.from(insertedTable).delete().eq('id', insertedId)
      await refreshXP(); refreshActivity(); onLogged()
    })
    setToast(`+${xp} XP · ${label} logged!`)
    addOptimisticActivity({ type: 'cardio', label: `${toDisplayDistance(miles).toFixed(2)} ${distanceLabel()} ${label.toLowerCase()}`, date: data.date, icon: data.activity })
    await refreshXP()
    refreshActivity()
    reset({ date: today(), activity: data.activity, distance: '', duration_mins: '', fastest_mile: '', notes: '', splits: '', elevation: '' })
    setOpen(false)
    onLogged()
  }

  return (
    <div className="mb-4">
      <button
        type="button"
        data-tutorial="log-cardio-btn"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-center gap-2 font-bold transition-all"
        style={{ height: 60, borderRadius: 30, background: open ? 'transparent' : 'var(--text-primary)', color: open ? 'var(--text-primary)' : 'var(--surface-0)', border: open ? '1.5px solid var(--border-default)' : 0, fontSize: 15 }}
      >
        {open ? 'Cancel' : 'Log Session'}
      </button>
      {open && (
        <div className="mt-3 rounded-xl p-4 pop-in" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-subtle)' }}>
          <FirstUseTip formKey="cardio" tip="Each activity has its own XP rate — runs earn more than walks. Log duration to track pace. Each mile brings you closer to your next level." />
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>Activity</label>
              <div className="flex flex-wrap gap-2">
                {ACTIVITIES.map(a => {
                  const isSelected = activity === a.key
                  return (
                    <label
                      key={a.key}
                      className="flex items-center gap-1.5 px-3.5 cursor-pointer transition-all"
                      style={{
                        height: 44, borderRadius: 22,
                        background: isSelected ? 'var(--text-primary)' : 'transparent',
                        border: isSelected ? '1.5px solid var(--text-primary)' : '1.5px solid var(--border-default)',
                      }}
                    >
                      <input type="radio" value={a.key} {...register('activity')} className="sr-only" />
                      <ActivityIconComp activityKey={a.key} size={16} color={isSelected ? 'var(--surface-0)' : 'var(--text-secondary)'} />
                      <span style={{ fontSize: 13, color: isSelected ? 'var(--surface-0)' : 'var(--text-primary)', fontWeight: 700 }}>{a.label}</span>
                    </label>
                  )
                })}
              </div>
            </div>
            <div className="font-mono" style={{ fontWeight: 600, fontSize: 15 }}>
              {draftMiles.toFixed(1)} {distanceLabel().toUpperCase()}{draftMins ? ` / ${draftMins} MIN` : ''}{paceStr ? ` / ${paceStr} PACE` : ''}
            </div>
            <div className="flex gap-3">
              {[-0.5, 0.5].map(d => (
                <button key={d} type="button" onClick={() => stepMiles(d)} aria-label={`${d > 0 ? 'Add' : 'Subtract'} half a ${distanceLabel() === 'km' ? 'kilometer' : 'mile'}`}
                  style={{ flex: 1, height: 52, borderRadius: 26, border: '1.5px solid var(--text-primary)', background: 'transparent', color: 'var(--text-primary)', fontWeight: 700, fontSize: 15 }}>
                  {d > 0 ? '+0.5' : '-0.5'}
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <Input label={distanceLabel() === 'km' ? 'Kilometers' : 'Miles'} type="number" step="0.01" placeholder="3.1" className="flex-1" {...register('distance', { required: true })} />
              <Input label="Duration (mins)" type="number" placeholder="30" className="flex-1" {...register('duration_mins')} />
            </div>
            <DetailsToggle label="Add date, splits, notes" open={more} onToggle={() => setMore(m => !m)} />
            <div className="flex flex-col gap-4" style={{ display: more ? 'flex' : 'none' }}>
            <Input label="Date" type="date" {...register('date', { required: true })} />
            {isSkate && (
              <Input label={`Fastest ${distanceLabel() === 'km' ? 'km' : 'mile'} (${paceLabel()})`} type="number" step="0.01" placeholder="5.15" {...register('fastest_mile')} />
            )}
            {activity === 'run' && (
              <Input label="Mile Splits (optional)" type="text" placeholder="8:30, 8:15, 8:45…" {...register('splits')} />
            )}
            {!isSkate && activity !== 'swim' && (
              <Input label="Elevation gain (ft, optional)" type="number" placeholder="350" {...register('elevation')} />
            )}
            {!isSkate && (
              <Input label="Notes (optional)" type="text" placeholder="Morning run…" {...register('notes')} />
            )}
            </div>
            <Button type="submit" fullWidth loading={isSubmitting} disabled={isSubmitting}>{isSubmitting ? 'Logging…' : `Log ${activityMeta(activity).label.toLowerCase()}${draftXP > 0 ? `, +${draftXP} XP` : ''}`}</Button>
          </form>
        </div>
      )}
      {toast && <Toast message={toast} onUndo={undo ?? undefined} onDone={() => { setToast(null); setUndo(null) }} />}
    </div>
  )
}

// ── Edit modal ────────────────────────────────────────────────
function EditSessionModal({ session, onClose, onSaved }: { session: Session; onClose: () => void; onSaved: () => void }) {
  const [miles, setMiles]   = useState(String(session.distance))
  const [mins, setMins]     = useState(String(session.duration_mins ?? ''))
  const [fastest, setFastest] = useState(String(session.fastest_mile ?? ''))
  const [notes, setNotes]   = useState(session.notes ?? '')
  const [saving, setSaving] = useState(false)

  const inputStyle = { background: 'var(--input-bg)', border: '1px solid var(--border)' }
  const labelStyle = { color: 'var(--text-secondary)' }

  async function save() {
    setSaving(true)
    let error: { message: string } | null = null
    if (session.source === 'skate') {
      const { error: e } = await supabase.from('skate_sessions').update({
        miles: fromDisplayDistance(parseFloat(miles)),
        duration: mins ? `${mins}m` : null,
        fastest_mile: fastest ? fromDisplayPace(parseFloat(fastest)) : null,
      }).eq('id', session.id)
      error = e
    } else {
      const { error: e } = await supabase.from('cardio_sessions').update({
        distance_miles: fromDisplayDistance(parseFloat(miles)),
        duration_mins: mins ? parseInt(mins) : null,
        notes: notes || null,
      }).eq('id', session.id)
      error = e
    }
    setSaving(false)
    if (!error) { onSaved(); onClose() }
  }

  async function del() {
    const table = session.source === 'skate' ? 'skate_sessions' : 'cardio_sessions'
    const ok = await deleteWithUndo(table, session.id, onSaved)
    if (ok) { onSaved(); onClose() }
  }

  const { label } = activityMeta(session.activity)
  return (
    <EditModal title={`${label} — ${formatDate(session.date)}`} onClose={onClose} onDelete={del} onSave={save} saving={saving}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-base font-medium" style={labelStyle}>{distanceLabel() === 'km' ? 'Kilometers' : 'Miles'}</label>
          <input type="number" step="0.01" value={miles} onChange={e => setMiles(e.target.value)} className="px-3 py-3 rounded-lg outline-none text-base" style={{ ...inputStyle, color: 'var(--text-primary)' }} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-base font-medium" style={labelStyle}>Duration (mins)</label>
          <input type="number" value={mins} onChange={e => setMins(e.target.value)} className="px-3 py-3 rounded-lg outline-none text-base" style={{ ...inputStyle, color: 'var(--text-primary)' }} />
        </div>
        {session.source === 'skate' && (
          <div className="flex flex-col gap-1">
            <label className="text-base font-medium" style={labelStyle}>Fastest ({paceLabel()})</label>
            <input type="number" step="0.01" value={fastest} onChange={e => setFastest(e.target.value)} className="px-3 py-3 rounded-lg outline-none text-base" style={{ ...inputStyle, color: 'var(--text-primary)' }} />
          </div>
        )}
        {session.source === 'cardio' && (
          <div className="flex flex-col gap-1">
            <label className="text-base font-medium" style={labelStyle}>Notes</label>
            <input type="text" value={notes} onChange={e => setNotes(e.target.value)} className="px-3 py-3 rounded-lg outline-none text-base" style={{ ...inputStyle, color: 'var(--text-primary)' }} />
          </div>
        )}
      </div>
    </EditModal>
  )
}

// ── Main page ─────────────────────────────────────────────────
export function Cardio() {
  usePageTitle('Cardio')
  const streak = useStreak()
  const [sessions, setSessions] = useState<Session[]>([])
  const [filter, setFilter]     = useState<ActivityKey | 'all'>('all')
  const [editing, setEditing]   = useState<Session | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [visible, setVisible]   = useState(10)
  const [chartLoading, setChartLoading] = useState(true)
  const [splitsMap, setSplitsMap] = useState<Record<string, string[]>>(() => getSplitsMap())

  async function load() {
    setLoadError(false)
    setSplitsMap(getSplitsMap())
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setChartLoading(false); return }
    const [cardio, skate] = await Promise.all([
      fetchAll(() => supabase.from('cardio_sessions').select('*').eq('user_id', user.id)),
      fetchAll(() => supabase.from('skate_sessions').select('*').eq('user_id', user.id)),
    ])

    // Splits live on the row now; fold in DB values and upload any device-local ones once.
    {
      const local = getSplitsMap()
      const merged: Record<string, string[]> = { ...local }
      const uploads: Promise<unknown>[] = []
      for (const r of (cardio.data ?? []) as { id: string; splits?: string | null }[]) {
        if (r.splits) merged[r.id] = r.splits.split(',').map(x => x.trim()).filter(Boolean)
        else if (local[r.id]?.length) uploads.push(Promise.resolve(supabase.from('cardio_sessions').update({ splits: local[r.id].join(', ') }).eq('id', r.id)))
      }
      setSplitsMap(merged)
      if (uploads.length) void Promise.allSettled(uploads)
    }

    const cardioSessions: Session[] = (cardio.data ?? []).map((r: {
      id: string; date: string; activity: string; distance_miles: number;
      duration_mins: number | null; notes: string | null; elevation_gain_ft?: number | null; splits?: string | null
    }) => ({
      id: r.id, date: r.date, activity: r.activity as ActivityKey,
      distance: toDisplayDistance(r.distance_miles), duration_mins: r.duration_mins,
      notes: r.notes, elevation: r.elevation_gain_ft ?? null, source: 'cardio' as const,
    }))

    const skateSessions: Session[] = (skate.data ?? []).map((r: {
      id: string; date: string; miles: number;
      duration: string | null; fastest_mile: number | null
    }) => ({
      id: r.id, date: r.date, activity: 'skate' as ActivityKey,
      distance: toDisplayDistance(r.miles), duration_mins: r.duration ? parseInt(r.duration) : null,
      notes: null, source: 'skate' as const,
      fastest_mile: r.fastest_mile == null ? r.fastest_mile : toDisplayPace(r.fastest_mile),
    }))

    if (cardio.error || skate.error) { setLoadError(true); setChartLoading(false); return }
    const all = [...cardioSessions, ...skateSessions].sort((a, b) => b.date.localeCompare(a.date))
    setSessions(all)
    setChartLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered  = filter === 'all' ? sessions : sessions.filter(s => s.activity === filter)
  const hist      = useHistoryFilter(filtered, ['notes', 'activity'])
  useEffect(() => { setVisible(10) }, [filter, hist.search, hist.range])
  const totalMiles = sessions.reduce((s, r) => s + r.distance, 0)
  const totalXP    = sessions.reduce((s, r) => s + sessionXP(r), 0)

  const chartData = [...filtered]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(s => ({ date: s.date, miles: s.distance }))
  const avgMiles = filtered.length ? filtered.reduce((s, r) => s + r.distance, 0) / filtered.length : 0

  // Cardio PRs (run sessions only for pace/distance)
  const runSessions = sessions.filter(s => s.activity === 'run')
  const fastestMileVal = runSessions.filter(s => s.fastest_mile).length
    ? Math.min(...runSessions.filter(s => s.fastest_mile).map(s => s.fastest_mile!))
    : null
  const longestRun = runSessions.length
    ? Math.max(...runSessions.map(s => s.distance))
    : null
  const weekTotals: Record<string, number> = {}
  for (const s of sessions) {
    const d = new Date(s.date + 'T12:00:00')
    const jan1 = new Date(d.getFullYear(), 0, 1)
    const week = `${d.getFullYear()}-W${Math.ceil(((d.getTime() - jan1.getTime()) / 86400000 + jan1.getDay() + 1) / 7)}`
    weekTotals[week] = (weekTotals[week] ?? 0) + s.distance
  }
  const weekStart = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return localDateStr(d) })()
  const weekMiles = sessions.filter(s => s.date >= weekStart).reduce((sum, s) => sum + s.distance, 0)
  const mostMilesWeek = Object.values(weekTotals).length ? Math.max(...Object.values(weekTotals)) : null

  const monthPrefix = localDateStr(new Date()).slice(0, 7)
  const monthSessions = sessions.filter(s => s.date.startsWith(monthPrefix))
  const monthMiles = monthSessions.reduce((sum, s) => sum + s.distance, 0)
  const monthRuns = monthSessions.filter(s => s.activity === 'run')
  const pacedRuns = monthRuns.filter(s => s.duration_mins && s.distance)
  const paceMiles = pacedRuns.reduce((sum, s) => sum + s.distance, 0)
  const avgPace = paceMiles ? pacedRuns.reduce((sum, s) => sum + (s.duration_mins ?? 0), 0) / paceMiles : 0
  const avgPaceStr = avgPace ? `${Math.floor(avgPace)}:${String(Math.round((avgPace % 1) * 60) % 60).padStart(2, '0')}` : '—'

  return (
    <>
      <TopBar title="Cardio" />
      <PageWrapper>

        {loadError && sessions.length === 0 && (
          <ErrorState
            icon={<ActivityIconComp activityKey="run" size={56} color="var(--text-muted)" />}
            title="Could not load sessions"
            sub="Check your connection and try again."
            onRetry={load}
          />
        )}

        <DesktopLogHeader
          title="Cardio"
          sub={`This month: ${monthMiles.toFixed(0)} ${distanceLabel() === 'km' ? 'km' : 'miles'}`}
          stats={[
            { label: 'Miles', value: monthMiles.toFixed(0), unit: distanceLabel(), color: 'var(--cat-cardio)' },
            { label: 'Runs', value: monthRuns.length },
            { label: 'Pace', value: avgPaceStr, unit: avgPace ? `/${distanceLabel()}` : undefined },
            { label: 'Longest', value: longestRun !== null ? longestRun.toFixed(1) : '—', unit: longestRun !== null ? distanceLabel() : undefined },
          ]}
        />

        <DeskRow marginTop={0}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <DeskCard label="Miles per week">
              <DeskBars
                color="var(--cat-cardio)"
                ariaLabel="Cardio miles per week, last 8 weeks"
                data={weeklyBars(sessions.map(x => ({ date: x.date, value: x.distance })), today(), 8)}
              />
            </DeskCard>
          </div>
        </DeskRow>

        <PhoneOnly>
        <LogHero color="var(--cat-cardio)" label="Cardio / all time" value={totalMiles.toFixed(1)} unit={distanceLabel()}>
          <div className="grid grid-cols-2 gap-2" style={{ marginTop: 16 }}>
            {[
              { label: 'Sessions', value: sessions.length },
              { label: 'Total XP', value: totalXP.toLocaleString() },
            ].map(st => (
              <div key={st.label}>
                <p className="font-mono" style={{ fontSize: 20, fontWeight: 700, lineHeight: 1 }}>{st.value}</p>
                <p className="font-mono" style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.8, marginTop: 4 }}>{st.label}</p>
              </div>
            ))}
          </div>
        </LogHero>

        <CardioWeekQuestCard weekMiles={weekMiles} refreshKey={sessions.length} />
        </PhoneOnly>

        <LogColumns
          side={<>
        {/* Cardio streak */}
        {!streak.loading && (streak.cardioCurrent > 0 || streak.cardioLongest > 0) && (
          <Card className="flex items-center justify-between mb-4" style={{ padding: '12px 16px' }}>
            <div>
              <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Cardio Streak</p>
              <p style={{ fontSize: 22, fontWeight: 700, color: streak.cardioCurrent > 0 ? '#3b82f6' : 'var(--text-muted)', lineHeight: 1.2 }}>
                {streak.cardioCurrent} <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--text-muted)' }}>days</span>
              </p>
            </div>
            {streak.cardioLongest > 0 && (
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Best</p>
                <p style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-secondary)', lineHeight: 1.2 }}>
                  {streak.cardioLongest}
                </p>
              </div>
            )}
          </Card>
        )}

        {/* Cardio PRs */}
        {(fastestMileVal !== null || longestRun !== null || mostMilesWeek !== null) && (
          <Card className="mb-4">
            <p className="font-bold mb-3" style={{ fontSize: 15, color: 'var(--text-primary)' }}>Personal Records</p>
            <div className="grid grid-cols-3 gap-2">
              {fastestMileVal !== null && (
                <div className="rounded-lg p-3 text-center" style={{ background: 'var(--input-bg)' }}>
                  <p className="text-base font-bold" style={{ color: '#3b82f6' }}>{fastestMileVal.toFixed(2)}</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Fastest {distanceLabel() === 'km' ? 'Km' : 'Mile'}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{paceLabel()}</p>
                </div>
              )}
              {longestRun !== null && (
                <div className="rounded-lg p-3 text-center" style={{ background: 'var(--input-bg)' }}>
                  <p className="text-base font-bold" style={{ color: '#3b82f6' }}>{longestRun.toFixed(1)}</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Longest Run</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{distanceLabel() === 'km' ? 'km' : 'miles'}</p>
                </div>
              )}
              {mostMilesWeek !== null && (
                <div className="rounded-lg p-3 text-center" style={{ background: 'var(--input-bg)' }}>
                  <p className="text-base font-bold" style={{ color: '#3b82f6' }}>{mostMilesWeek.toFixed(1)}</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Best Week</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{distanceLabel() === 'km' ? 'km' : 'miles'}</p>
                </div>
              )}
            </div>
          </Card>
        )}

        <LogCardioPanel onLogged={load} />
          </>}
          main={<>
        {/* Activity filter tabs */}
        <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
          {(['all', ...ACTIVITIES.map(a => a.key)] as const).map(k => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className="shrink-0 px-4 py-2 rounded-full text-sm font-semibold transition-all flex items-center gap-1.5"
              style={{ background: filter === k ? 'var(--accent)' : 'var(--input-bg)', color: filter === k ? 'var(--base-bg)' : 'var(--text-secondary)', border: `1px solid ${filter === k ? 'transparent' : 'var(--border-subtle)'}` }}
            >
              {k === 'all' ? 'All' : (
                <>
                  <ActivityIconComp activityKey={k} size={11} color="currentColor" />
                  {activityMeta(k).label}
                </>
              )}
            </button>
          ))}
        </div>

        {/* Distance trend */}
        {chartLoading && <ChartSkeleton height={150} title="Distance Trend" />}
        {!chartLoading && sessions.length === 0 && (
          <ChartEmptyState title="Distance Trend" message="Log your first session to start building your trend chart" color="#3b82f6" />
        )}
        {!chartLoading && chartData.length > 0 && chartData.length < 3 && (
          <Card className="mb-4">
            <p className="font-bold mb-2" style={{ fontSize: 15, color: 'var(--text-primary)' }}>Distance Trend</p>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', padding: '16px 0' }}>
              {chartData.map(d => (
                <div key={d.date} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#3b82f6' }} />
                  <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{d.miles.toFixed(1)}</p>
                </div>
              ))}
            </div>
            <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-muted)' }}>
              Log {3 - chartData.length} more session{3 - chartData.length > 1 ? 's' : ''} to unlock your trend chart
            </p>
          </Card>
        )}
        {!chartLoading && chartData.length >= 3 && (
          <Card className="mb-4">
            <p className="font-bold mb-1" style={{ fontSize: 15, color: 'var(--text-primary)' }}>Distance Trend</p>
            <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>Avg {avgMiles.toFixed(1)} {distanceLabel()}/session</p>
            <ResponsiveContainer width="100%" height={150}>
              <AreaChart accessibilityLayer data={chartData} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="cardio-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.15} />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 6" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(d: string) => formatDate(d)} tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.25)]} tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} width={30} />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  labelFormatter={(l: any) => typeof l === 'string' ? formatDateTooltip(l) : l}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  formatter={(v: any) => [`${Number(v).toFixed(2)} ${distanceLabel()}`, 'Distance']}
                  cursor={{ stroke: 'var(--border-subtle)', strokeWidth: 1 }}
                />
                <ReferenceLine y={avgMiles} stroke="#3b82f6" strokeDasharray="4 2" strokeOpacity={0.4} />
                <Area type="monotone" dataKey="miles" stroke="#3b82f6" strokeWidth={2.5} fill="url(#cardio-grad)" dot={{ fill: '#3b82f6', r: 3, fillOpacity: 0.8 }} activeDot={{ r: 5, fill: '#3b82f6', stroke: 'var(--base-bg)', strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>
        )}

        {/* Session history */}
        {sessions.length > 5 && (
          <HistoryControls search={hist.search} onSearch={hist.setSearch} range={hist.range} onRange={hist.setRange} placeholder="Search notes, type..." />
        )}
        {filtered.length > 0 ? (
          <Card noPadding className="overflow-hidden">
            <p className="px-4 pt-4 pb-2 font-bold" style={{ fontSize: 15, color: 'var(--text-primary)' }}>Sessions</p>
            {hist.filtered.slice(0, visible).map(s => {
              const pace = s.duration_mins && s.distance ? fmtPace(s.duration_mins / s.distance) : null
              return (
                <div key={`${s.source}-${s.id}`} className="flex items-center justify-between px-4 py-3" style={{ borderTop: '1px solid var(--border-faint)' }}>
                  <div>
                    <p className="text-sm font-semibold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                      <ActivityIconComp activityKey={s.activity} size={14} color="var(--text-secondary)" />
                      {s.distance.toFixed(2)} {distanceLabel()}
                      {s.fastest_mile && (
                        <span className="flex items-center gap-1 ml-1 text-xs font-normal" style={{ color: 'var(--green)' }}>
                          <ZapIcon size={11} color="var(--green)" /> {fmtPace(s.fastest_mile)} {paceLabel()}
                        </span>
                      )}
                      {pace && !s.fastest_mile && <span className="ml-1 text-xs font-normal" style={{ color: 'var(--text-muted)' }}>{pace} {paceLabel()}</span>}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {formatDate(s.date)}
                      {s.duration_mins ? ` · ${s.duration_mins}min` : ''}
                      {s.elevation ? ` · ${Math.round(s.elevation).toLocaleString()} ft gain` : ''}
                      {s.notes ? ` · ${s.notes}` : ''}
                    </p>
                    {splitsMap[s.id] && s.source === 'cardio' && s.activity === 'run' && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {splitsMap[s.id].map((split, i) => (
                          <span key={i} className="text-xs px-1.5 py-0.5 rounded" style={{ background: 'var(--input-bg)', color: 'var(--cat-cardio)', fontFamily: 'var(--font-sans)' }}>
                            {i + 1}: {split}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold" style={{ color: 'var(--accent)' }}>+{sessionXP(s)} XP</span>
                    <button
                      type="button"
                      aria-label="Edit session"
                      onClick={() => setEditing(s)}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 8, background: 'var(--input-bg)', border: 'none', cursor: 'pointer' }}
                    >
                      <EditIcon size={13} color="var(--text-muted)" />
                    </button>
                  </div>
                </div>
              )
            })}
            {hist.filtered.length > visible && (
              <button
                type="button"
                onClick={() => setVisible(v => v + 20)}
                className="w-full py-3 font-semibold"
                style={{ background: 'var(--input-bg)', color: 'var(--text-secondary)', border: 'none', borderTop: '1px solid var(--border-faint)', fontSize: 14, cursor: 'pointer' }}
              >
                Show more ({hist.filtered.length - visible} left)
              </button>
            )}
            {hist.filtered.length === 0 && (
              <p className="text-center py-6" style={{ color: 'var(--text-muted)', fontSize: 13 }}>No sessions match your search.</p>
            )}
          </Card>
        ) : (
          <p className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
            {sessions.length === 0 ? 'No sessions yet.' : 'No sessions for this activity.'}
          </p>
        )}

          </>}
        />

        {editing && <EditSessionModal session={editing} onClose={() => setEditing(null)} onSaved={load} />}
      </PageWrapper>
    </>
  )
}
