import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Card } from '../components/ui/Card'
import { supabase } from '../lib/supabase'
import { XP_RATES } from '../lib/xp'
import { useCountUp } from '../hooks/useCountUp'
import { localDateStr } from '../lib/utils'
import { DumbbellIcon, SkateIcon, GamepadIcon, MoonIcon, TrophyIcon, BookIcon, StarIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon } from '../components/ui/Icon'
import { LedgerCard, MONO_LABEL, BIG_NUM, toneAt } from '../components/stats-pages/ledger'

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December']

function monthRange(year: number, month: number): { start: string; end: string } {
  const start = `${year}-${String(month + 1).padStart(2, '0')}-01`
  const end   = localDateStr(new Date(year, month + 1, 0))
  return { start, end }
}

interface Highlight {
  icon:    ReactNode
  label:   string
  value:   string
  sub?:    string
  accent?: boolean
}

interface MonthlyData {
  xpEarned:    number
  highlights:  Highlight[]
  topMoments:  { icon: ReactNode; text: string }[]
  workoutDays: number
  newPRs:      { lift: string; est_1rm: number }[]
  wins:        number
  totalKills:  number
  milesSkated: number
  booksRead:   { title: string }[]
  sleepNights: number
  avgSleep:    number
}

export function MonthlyContent() {
  const now    = new Date()
  const [year,  setYear]  = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())
  const [data,  setData]  = useState<MonthlyData | null>(null)
  const [loading, setLoading] = useState(true)

  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth()

  function prevMonth() {
    if (month === 0) { setYear(y => y - 1); setMonth(11) }
    else setMonth(m => m - 1)
  }
  function nextMonth() {
    if (isCurrentMonth) return
    if (month === 11) { setYear(y => y + 1); setMonth(0) }
    else setMonth(m => m + 1)
  }

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }
      const { start, end } = monthRange(year, month)

      const [lifting, prs, skate, books, games, sleep] = await Promise.all([
        supabase.from('lifting_log').select('date, lift, weight, reps, est_1rm').eq('user_id', user.id).gte('date', start).lte('date', end),
        supabase.from('pr_history').select('lift, est_1rm, date').eq('user_id', user.id).gte('date', start).lte('date', end).order('est_1rm', { ascending: false }),
        supabase.from('skate_sessions').select('miles, date').eq('user_id', user.id).gte('date', start).lte('date', end).order('miles', { ascending: false }),
        supabase.from('books').select('title, date_finished').eq('user_id', user.id).not('date_finished', 'is', null).gte('date_finished', start).lte('date_finished', end),
        supabase.from('fortnite_games').select('date, kills, win, mode').eq('user_id', user.id).gte('date', start).lte('date', end).order('kills', { ascending: false }),
        supabase.from('sleep_log').select('date, hours_slept').eq('user_id', user.id).gte('date', start).lte('date', end),
      ])

      const liftRows  = lifting.data ?? []
      const prRows    = prs.data     ?? []
      const skateRows = skate.data   ?? []
      const bookRows  = books.data   ?? []
      const gameRows  = games.data   ?? []
      const sleepRows = sleep.data   ?? []

      const workoutDays = new Set(liftRows.map((r: { date: string }) => r.date)).size
      const totalSets   = liftRows.length
      const milesSkated = skateRows.reduce((s: number, r: { miles: number }) => s + r.miles, 0)
      const wins        = gameRows.filter((r: { win: boolean }) => r.win).length
      const totalKills  = gameRows.reduce((s: number, r: { kills: number }) => s + (r.kills ?? 0), 0)
      const sleepHours  = sleepRows.map((r: { hours_slept: number | null }) => r.hours_slept ?? 0)
      const avgSleep    = sleepHours.length ? sleepHours.reduce((a: number, b: number) => a + b, 0) / sleepHours.length : 0
      const booksRead   = bookRows.map((r: { title: string }) => ({ title: r.title }))
      const newPRs      = prRows.map((r: { lift: string; est_1rm: number }) => ({ lift: r.lift, est_1rm: r.est_1rm }))

      // XP for month
      const setXP    = totalSets * XP_RATES.per_set
      const dayXP    = workoutDays * XP_RATES.workout_day
      const prXP     = newPRs.length * XP_RATES.new_pr
      const bookXP   = booksRead.length * XP_RATES.book_finished
      const skateXP  = milesSkated * XP_RATES.skate_per_mile
      const fnXP     = gameRows.reduce((s: number, r: { win: boolean; kills: number; mode?: string | null }) => {
        const isBlitz = typeof r.mode === 'string' && r.mode.startsWith('Blitz')
        const winXP   = r.win ? (isBlitz ? XP_RATES.fortnite_blitz_win : XP_RATES.fortnite_win) : 0
        return s + winXP + (r.kills ?? 0) * XP_RATES.fortnite_kill
      }, 0)
      const sleepXP  = sleepRows.reduce((s: number, r: { hours_slept: number | null }) =>
        s + XP_RATES.sleep_log + ((r.hours_slept ?? 0) >= 7 ? XP_RATES.sleep_quality_bonus : 0), 0)
      const xpEarned = Math.round(setXP + dayXP + prXP + bookXP + skateXP + fnXP + sleepXP)

      // Best single session
      const bestSkateSession = skateRows[0]
      const bestKillGame     = gameRows[0]
      const bestLiftRow      = liftRows.reduce(
        (best: { lift: string; weight: number; reps: number; est_1rm: number | null } | null,
         r:    { lift: string; weight: number; reps: number; est_1rm: number | null }) =>
          !best || (r.est_1rm ?? 0) > (best.est_1rm ?? 0) ? r : best, null)

      // Build highlight cards
      const highlights: Highlight[] = []
      if (workoutDays > 0) highlights.push({ icon: <DumbbellIcon size={18} color="var(--text-secondary)" />, label: 'Workout Days', value: String(workoutDays), sub: `${totalSets} total sets` })
      if (milesSkated > 0) highlights.push({ icon: <SkateIcon size={18} color="var(--text-secondary)" />, label: 'Miles Skated', value: milesSkated.toFixed(1), sub: `${skateRows.length} sessions` })
      if (wins > 0)        highlights.push({ icon: <GamepadIcon size={18} color="var(--text-secondary)" />, label: 'Wins', value: String(wins), sub: totalKills > 0 ? `${totalKills} kills` : undefined })
      if (sleepRows.length > 0) highlights.push({ icon: <MoonIcon size={18} color="var(--text-secondary)" />, label: 'Avg Sleep', value: `${avgSleep.toFixed(1)}h`, sub: `${sleepRows.length} nights logged` })
      if (newPRs.length > 0)    highlights.push({ icon: <TrophyIcon size={18} color="var(--accent)" />, label: 'New PRs', value: String(newPRs.length), accent: true })
      if (booksRead.length > 0) highlights.push({ icon: <BookIcon size={18} color="var(--text-secondary)" />, label: 'Books Finished', value: String(booksRead.length) })

      // Top moments
      const topMoments: { icon: ReactNode; text: string }[] = []
      if (newPRs.length > 0) {
        const best = newPRs[0]
        topMoments.push({ icon: <TrophyIcon size={16} color="var(--accent)" />, text: `New ${best.lift} PR — ${best.est_1rm.toFixed(0)} lbs est. 1RM` })
      }
      if (bestSkateSession && bestSkateSession.miles >= 5) {
        topMoments.push({ icon: <SkateIcon size={16} color="var(--text-secondary)" />, text: `Best skate session — ${bestSkateSession.miles} miles` })
      }
      if (bestKillGame && (bestKillGame.kills ?? 0) >= 5) {
        topMoments.push({ icon: <GamepadIcon size={16} color="var(--text-secondary)" />, text: `Best game — ${bestKillGame.kills} kills${bestKillGame.win ? ' + WIN' : ''}` })
      }
      if (bestLiftRow) {
        topMoments.push({ icon: <DumbbellIcon size={16} color="var(--text-secondary)" />, text: `Top lift — ${bestLiftRow.lift} ${bestLiftRow.weight ? `${bestLiftRow.weight}lbs` : 'BW'} ×${bestLiftRow.reps}` })
      }
      booksRead.forEach(b => topMoments.push({ icon: <BookIcon size={16} color="var(--text-secondary)" />, text: `Finished "${b.title}"` }))

      if (!cancelled) {
        setData({ xpEarned, highlights, topMoments, workoutDays, newPRs, wins, totalKills, milesSkated, booksRead, sleepNights: sleepRows.length, avgSleep })
        setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [year, month])

  const animatedXP = useCountUp(data?.xpEarned ?? 0, 1000)

  return (
    <>
        {/* Month navigator */}
        <div className="flex items-center justify-between mb-3">
          <button type="button" aria-label="Previous month" onClick={prevMonth} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer' }}>
            <ChevronLeftIcon size={22} color="var(--accent)" />
          </button>
          <p style={{ ...MONO_LABEL, color: 'var(--text-secondary)' }}>{MONTH_NAMES[month]} {year}</p>
          <button
            type="button"
            aria-label="Next month"
            onClick={nextMonth}
            disabled={isCurrentMonth}
            style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: isCurrentMonth ? 'default' : 'pointer' }}
          ><ChevronRightIcon size={22} color={isCurrentMonth ? 'var(--text-disabled)' : 'var(--accent)'} /></button>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', paddingTop: 40 }}>Loading…</p>
        ) : !data || data.xpEarned === 0 ? (
          <Card>
            <p className="text-center text-sm py-4" style={{ color: 'var(--text-muted)' }}>No activity logged this month.</p>
          </Card>
        ) : (
          <>
            {/* XP hero */}
            <LedgerCard className="mb-3">
              <p style={{ ...MONO_LABEL, color: 'var(--text-secondary)', letterSpacing: '0.12em' }}>XP earned</p>
              <p style={{ ...BIG_NUM, fontSize: 40, color: 'var(--accent)', marginTop: 4 }}>
                {parseInt(animatedXP).toLocaleString()}
              </p>
              <p className="font-mono" style={{ fontSize: 11, marginTop: 4, color: 'var(--text-secondary)' }}>{MONTH_NAMES[month]} {year}</p>
            </LedgerCard>

            {/* Stat highlights grid */}
            {data.highlights.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5 mb-3">
                {data.highlights.map((h, i) => {
                  const t = toneAt(i + 1)
                  return (
                    <div key={h.label} className="card-animate" style={{ background: t.bg, color: t.fg, borderRadius: 22, padding: 14, minHeight: 120, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <p style={{ ...MONO_LABEL }}>{h.label}</p>
                      <p style={{ ...BIG_NUM, fontSize: 40 }}>{h.value}</p>
                      <p className="font-mono" style={{ fontSize: 11, fontWeight: 600, minHeight: 14 }}>{h.sub ?? ''}</p>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Top moments */}
            {data.topMoments.length > 0 && (
              <Card className="mb-3" style={{ borderRadius: 18 }}>
                <h3 className="font-semibold text-sm mb-3" style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-primary)' }}><StarIcon size={14} color="var(--accent)" /> Top Moments</h3>
                <div className="flex flex-col gap-2.5">
                  {data.topMoments.map((m, i) => (
                    <div key={i} className="flex items-center gap-3 slide-in" style={{ animationDelay: `${i * 0.06}s` }}>
                      <span style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>{m.icon}</span>
                      <span className="text-sm" style={{ color: 'var(--text-primary)' }}>{m.text}</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* PR list */}
            {data.newPRs.length > 0 && (
              <Card className="mb-4">
                <h3 className="font-semibold text-sm mb-3" style={{ color: 'var(--text-primary)' }}>Personal Records</h3>
                <div className="flex flex-col gap-2">
                  {data.newPRs.map((pr, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <span className="text-sm" style={{ color: 'var(--text-primary)' }}>{pr.lift}</span>
                      <span className="font-bold text-sm" style={{ color: 'var(--accent)' }}>{pr.est_1rm.toFixed(0)} lbs</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Books */}
            {data.booksRead.length > 0 && (
              <Card>
                <h3 className="font-semibold text-sm mb-3" style={{ color: 'var(--text-primary)' }}>Books Finished</h3>
                {data.booksRead.map((b, i) => (
                  <div key={i} className="flex items-center gap-2 py-1">
                    <span style={{ color: 'var(--accent)' }}><CheckIcon size={13} color="var(--accent)" /></span>
                    <span className="text-sm" style={{ color: 'var(--text-primary)' }}>{b.title}</span>
                  </div>
                ))}
              </Card>
            )}
          </>
        )}
    </>
  )
}
