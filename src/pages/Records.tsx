import { useEffect, useState } from 'react'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Card } from '../components/ui/Card'
import { BodyweightChart } from '../components/charts/BodyweightChart'
import { VolumeTrendChart } from '../components/charts/VolumeTrendChart'
import { StrengthTab } from '../components/StrengthTab'
import { supabase } from '../lib/supabase'
import { playTabSwitch } from '../lib/sounds'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { DumbbellIcon } from '../components/ui/Icon'
import type { LiftingLog, PrHistory } from '../types'
import { usePageTitle } from '../hooks/usePageTitle'
import { useStreak } from '../hooks/useStreak'
import { customExerciseMetas } from '../lib/customExercises'
import { fetchAll } from '../lib/fetchAll'
import { LogWorkoutPanel } from '../components/records/LogWorkoutPanel'
import { RecentWorkouts } from '../components/records/RecentWorkouts'
import { TrainingCalendar } from '../components/records/TrainingCalendar'
import { LiftCard } from '../components/records/LiftCard'
import { DesktopLogHeader, PhoneOnly, LogColumns } from '../components/logs/desktopLog'
import { today } from '../lib/utils'
import { TabPill } from '../components/records/TabPill'
import { MuscleGroupIcon } from '../components/records/ExercisePicker'
import { DesktopLift } from '../components/records/DesktopLift'
import type { ExerciseMeta } from '../components/records/ExercisePicker'

// ── Main page ─────────────────────────────────────────────────────

export function Records() {
  usePageTitle('Lifting')
  const streak = useStreak()
  const [tab,             setTab]           = useState<'log' | 'strength'>('log')
  const [strengthLoaded,  setStrengthLoaded] = useState(false)
  const [prs,             setPrs]           = useState<Record<string, PrHistory>>({})
  const [history,         setHistory]       = useState<LiftingLog[]>([])
  const [exercises,       setExercises]     = useState<ExerciseMeta[]>([])
  const [muscleFilter,    setMuscleFilter]  = useState<string | null>(null)
  const [loadError,       setLoadError]     = useState(false)
  const [openSignal,      setOpenSignal]    = useState(0)

  async function load() {
    setLoadError(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const [prData, historyData, exData] = await Promise.all([
      supabase.from('pr_history').select('*').eq('user_id', user.id).order('est_1rm', { ascending: false }),
      fetchAll(() => supabase.from('lifting_log').select('*').eq('user_id', user.id)),
      supabase.from('exercises').select('name,muscle_group,equipment,type').order('muscle_group').order('name'),
    ])

    if (historyData.error) { setLoadError(true); return }

    const prMap: Record<string, PrHistory> = {}
    prData.data?.forEach((r: PrHistory) => { if (!prMap[r.lift]) prMap[r.lift] = r })
    setPrs(prMap)
    setHistory([...(historyData.data ?? [])].sort((a, b) => (a.date === b.date ? (b.created_at ?? '').localeCompare(a.created_at ?? '') : b.date.localeCompare(a.date))))
    setExercises([...(exData.data ?? []), ...customExerciseMetas().filter(c => !(exData.data ?? []).some((e: { name: string }) => e.name === c.name))])
  }

  useEffect(() => { load() }, [])

  function switchTab(t: 'log' | 'strength') {
    if (t === tab) return
    playTabSwitch()
    setTab(t)
    if (t === 'strength' && !strengthLoaded) setStrengthLoaded(true)
  }

  const exerciseGroupMap: Record<string, string> = Object.fromEntries(exercises.map(e => [e.name, e.muscle_group] as [string, string]))
  const allLoggedLifts = [...new Set(history.map(r => r.lift))]
  const liftGroups = [...new Set(allLoggedLifts.map(l => exerciseGroupMap[l]).filter((g): g is string => Boolean(g)))].sort()
  const loggedLifts = muscleFilter
    ? allLoggedLifts.filter(l => exerciseGroupMap[l] === muscleFilter)
    : allLoggedLifts

  const todayStr = today()
  const setsToday = history.filter(r => r.date === todayStr).length

  return (
    <>
      <TopBar title="Lifting" />
      <PageWrapper>

        <DesktopLogHeader title="Lifting" sub={`${setsToday} ${setsToday === 1 ? 'set' : 'sets'} today`} />

        {tab === 'log' && (
          <DesktopLift
            history={history}
            today={todayStr}
            groupByLift={exerciseGroupMap}
            onAddSet={() => setOpenSignal(n => n + 1)}
          />
        )}

        <PhoneOnly>
        {/* ── Gym streak banner ── */}
        {!streak.loading && (streak.gymCurrent > 0 || streak.gymLongest > 0) && (
          <div
            className="flex items-center justify-between"
            style={{ background: 'var(--text-primary)', color: 'var(--surface-0)', margin: '-8px -20px 18px', padding: '22px 20px', borderRadius: '0 0 32px 32px' }}
          >
            <div>
              <p className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', opacity: 0.75, marginBottom: 6 }}>GYM STREAK</p>
              <p className="font-mono" style={{ fontSize: 42, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.03em' }}>
                {streak.gymCurrent} <span style={{ fontSize: 13, fontWeight: 500, opacity: 0.75 }}>days</span>
              </p>
            </div>
            {streak.gymLongest > 0 && (
              <div style={{ textAlign: 'right' }}>
                <p className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', opacity: 0.75, marginBottom: 6 }}>BEST</p>
                <p className="font-mono" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1 }}>{streak.gymLongest}</p>
              </div>
            )}
          </div>
        )}
        </PhoneOnly>

        {/* ── Tab switcher ── */}
        <div style={{
          display: 'flex', gap: 4, marginBottom: 20,
          background: 'var(--surface-1)', borderRadius: 26,
          padding: 4, border: '1px solid var(--border-default)',
        }}>
          <TabPill label="Log" active={tab === 'log'}      onClick={() => switchTab('log')} />
          <TabPill label="Strength Map" active={tab === 'strength'} onClick={() => switchTab('strength')} />
        </div>

        {/* ── Log tab ── */}
        <div style={{ display: tab === 'log' ? 'block' : 'none' }}>
          <LogColumns
            side={<LogWorkoutPanel onLogged={load} exercises={exercises} prs={prs} openSignal={openSignal} />}
            main={<>
          <TrainingCalendar />
          <RecentWorkouts reloadKey={allLoggedLifts.length} />
          {allLoggedLifts.length > 0 && (
            <>
              <p className="section-label mb-2">Your Lifts — tap to expand</p>
              {liftGroups.length > 1 && (
                <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 8, marginBottom: 8, scrollbarWidth: 'none' }}>
                  <button
                    onClick={() => setMuscleFilter(null)}
                    style={{
                      flexShrink: 0, padding: '5px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                      display: 'inline-flex', alignItems: 'center',
                      background: muscleFilter === null ? 'var(--accent)' : 'var(--surface-2)',
                      color: muscleFilter === null ? 'var(--base-bg)' : 'var(--text-secondary)',
                      border: `1px solid ${muscleFilter === null ? 'var(--accent)' : 'var(--border-subtle)'}`,
                      cursor: 'pointer', transition: 'all 0.12s ease',
                    }}
                  >All</button>
                  {liftGroups.map(grp => (
                    <button
                      key={grp}
                      onClick={() => setMuscleFilter(g => g === grp ? null : grp)}
                      style={{
                        flexShrink: 0, padding: '5px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                        display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap',
                        background: muscleFilter === grp ? 'var(--accent)' : 'var(--surface-2)',
                        color: muscleFilter === grp ? 'var(--base-bg)' : 'var(--text-secondary)',
                        border: `1px solid ${muscleFilter === grp ? 'var(--accent)' : 'var(--border-subtle)'}`,
                        cursor: 'pointer', transition: 'all 0.12s ease',
                      }}
                    ><MuscleGroupIcon group={grp} color={muscleFilter === grp ? 'var(--base-bg)' : 'var(--text-secondary)'} /> {grp}</button>
                  ))}
                </div>
              )}
            </>
          )}

          {loggedLifts.map(lift => (
            <LiftCard key={lift} lift={lift} pr={prs[lift]} history={history} onSaved={load} />
          ))}

          {loadError && allLoggedLifts.length === 0 && (
            <ErrorState
              icon={<DumbbellIcon size={64} color="var(--text-muted)" />}
              title="Could not load lifts"
              sub="Check your connection and try again."
              onRetry={load}
            />
          )}

          {!loadError && allLoggedLifts.length === 0 && (
            <EmptyState
              icon={<DumbbellIcon size={64} color="var(--text-muted)" />}
              title="No lifts logged yet"
              sub="Pick an exercise above and log your first set to start tracking PRs and volume."
            />
          )}

          {/* Charts */}
          <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Card>
              <div style={{ marginBottom: 12 }}>
                <p style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>Weekly Volume</p>
                <p className="section-label mt-0.5">lbs lifted (weight × sets × reps) per week</p>
              </div>
              <VolumeTrendChart />
            </Card>
            <Card>
              <p style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', marginBottom: 12 }}>Bodyweight</p>
              <BodyweightChart />
            </Card>
          </div>
            </>}
          />
        </div>

        {/* ── Strength Map tab ── */}
        <div style={{ display: tab === 'strength' ? 'block' : 'none' }}>
          <StrengthTab triggerLoad={strengthLoaded} />
        </div>

      </PageWrapper>
    </>
  )
}

