import { useEffect, useState } from 'react'
import { Card } from '../components/ui/Card'
import { ProgressBar } from '../components/ui/ProgressBar'
import { ChevronLeftIcon, ChevronRightIcon, CheckIcon } from '../components/ui/Icon'
import { LedgerCard, BarRow, MONO_LABEL, BIG_NUM } from '../components/stats-pages/ledger'
import { supabase } from '../lib/supabase'
import { XP_RATES } from '../lib/xp'
import { today as appToday, localDateStr, isNextCalendarDay } from '../lib/utils'

function getMondayOfWeek(date: Date): string {
  const d = new Date(date)
  const day = d.getDay()
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day))
  return localDateStr(d)
}

function getSundayOfWeek(monday: string): string {
  const d = new Date(monday + 'T12:00:00')
  d.setDate(d.getDate() + 6)
  return localDateStr(d)
}

function formatDateShort(iso: string): string {
  const [, m, d] = iso.split('-')
  return `${parseInt(m)}/${parseInt(d)}`
}

interface WeeklyData {
  xpEarned:       number
  workoutDays:    number
  totalSets:      number
  bestLift:       { lift: string; weight: number; reps: number } | null
  newPRs:         number
  milesSkated:   number
  skateSessions:  number
  wins:           number
  kills:          number
  booksFinished:  { title: string }[]
  sleepNights:    number
  avgSleep:       number
  goodSleepNights:number
  streak:         number   // consecutive active days this week
  activeDays:     string[] // which days had activity
  catXP:          { label: string; xp: number; color: string }[]
}

export function WeeklyContent() {
  const [data, setData]         = useState<WeeklyData | null>(null)
  const [loading, setLoading]   = useState(true)
  const [weekOffset, setWeekOffset] = useState(0) // 0 = this week, -1 = last week

  // Respect the 1AM day boundary by deriving the anchor from appToday()
  const todayStr = appToday()
  const today  = new Date(todayStr + 'T12:00:00')
  const target = new Date(today)
  target.setDate(today.getDate() + weekOffset * 7)
  const monday = getMondayOfWeek(target)
  const sunday = getSundayOfWeek(monday)
  const isCurrentWeek = weekOffset === 0

  const weekLabel = isCurrentWeek
    ? 'This Week'
    : `${formatDateShort(monday)} – ${formatDateShort(sunday)}`

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }
      const [lifting, prs, skate, books, games, sleep] = await Promise.all([
        supabase.from('lifting_log').select('date, lift, weight, reps, est_1rm').eq('user_id', user.id).gte('date', monday).lte('date', sunday),
        supabase.from('pr_history').select('lift, est_1rm, date').eq('user_id', user.id).gte('date', monday).lte('date', sunday),
        supabase.from('skate_sessions').select('miles, date').eq('user_id', user.id).gte('date', monday).lte('date', sunday),
        supabase.from('books').select('title, date_finished').eq('user_id', user.id).not('date_finished', 'is', null).gte('date_finished', monday).lte('date_finished', sunday),
        supabase.from('fortnite_games').select('date, kills, win, mode').eq('user_id', user.id).gte('date', monday).lte('date', sunday),
        supabase.from('sleep_log').select('date, hours_slept').eq('user_id', user.id).gte('date', monday).lte('date', sunday),
      ])

      const liftRows  = lifting.data ?? []
      const prRows    = prs.data ?? []
      const skateRows = skate.data ?? []
      const bookRows  = books.data ?? []
      const gameRows  = games.data ?? []
      const sleepRows = sleep.data ?? []

      const workoutDays = new Set(liftRows.map((r: { date: string }) => r.date)).size
      const totalSets   = liftRows.length

      // best lift by est_1rm this week
      const bestLiftRow = liftRows.reduce((best: { lift: string; weight: number; reps: number; est_1rm: number | null } | null,
        r: { lift: string; weight: number; reps: number; est_1rm: number | null }) => {
        if (!best) return r
        return (r.est_1rm ?? 0) > (best.est_1rm ?? 0) ? r : best
      }, null)

      const totalMiles = skateRows.reduce((s: number, r: { miles: number }) => s + r.miles, 0)
      const wins  = gameRows.filter((r: { win: boolean }) => r.win).length
      const kills = gameRows.reduce((s: number, r: { kills: number }) => s + (r.kills ?? 0), 0)

      const sleepHours  = sleepRows.map((r: { hours_slept: number | null }) => r.hours_slept ?? 0)
      const avgSleep    = sleepHours.length ? sleepHours.reduce((a: number, b: number) => a + b, 0) / sleepHours.length : 0
      const goodNights  = sleepHours.filter((h: number) => h >= 7).length

      // XP calc for this week
      const setXP        = totalSets * XP_RATES.per_set
      const dayXP        = workoutDays * XP_RATES.workout_day
      const prXP         = prRows.length * XP_RATES.new_pr
      const bookXP       = bookRows.length * XP_RATES.book_finished
      const skateXP      = totalMiles * XP_RATES.skate_per_mile
      const fnXP         = gameRows.reduce((s: number, r: { win: boolean; kills: number; mode?: string | null }) => {
        const isBlitz = typeof r.mode === 'string' && r.mode.startsWith('Blitz')
        const winXP   = r.win ? (isBlitz ? XP_RATES.fortnite_blitz_win : XP_RATES.fortnite_win) : 0
        return s + winXP + (r.kills ?? 0) * XP_RATES.fortnite_kill
      }, 0)
      const sleepXP      = sleepRows.reduce((s: number, r: { hours_slept: number | null }) =>
        s + XP_RATES.sleep_log + ((r.hours_slept ?? 0) >= 7 ? XP_RATES.sleep_quality_bonus : 0), 0)
      const xpEarned     = Math.round(setXP + dayXP + prXP + bookXP + skateXP + fnXP + sleepXP)

      // active days and streak
      const activeDays = new Set([
        ...liftRows.map((r: { date: string }) => r.date),
        ...skateRows.map((r: { date: string }) => r.date),
        ...bookRows.map((r: { date_finished: string }) => r.date_finished ?? ''),
        ...gameRows.map((r: { date: string }) => r.date),
        ...sleepRows.map((r: { date: string }) => r.date),
      ])
      const activeSorted = [...activeDays].filter(Boolean).sort()
      let streak = activeSorted.length > 0 ? 1 : 0
      let cur = 1
      for (let i = 1; i < activeSorted.length; i++) {
        cur = isNextCalendarDay(activeSorted[i - 1], activeSorted[i]) ? cur + 1 : 1
        streak = Math.max(streak, cur)
      }

      const catXP = [
        { label: 'Lifting', xp: Math.round(setXP + dayXP + prXP), color: 'var(--accent)' },
        { label: 'Skate',   xp: Math.round(skateXP),             color: 'var(--cat-cardio)' },
        { label: 'Sleep',   xp: Math.round(sleepXP),             color: 'var(--cat-sleep)' },
        { label: 'Games',   xp: Math.round(fnXP),                color: 'var(--cat-gaming)' },
        { label: 'Books',   xp: Math.round(bookXP),              color: 'var(--cat-books)' },
      ].filter(c => c.xp > 0).sort((a, b) => b.xp - a.xp)

      if (!cancelled) {
        setData({
          catXP,
          xpEarned, workoutDays, totalSets, newPRs: prRows.length,
          bestLift: bestLiftRow ? { lift: bestLiftRow.lift, weight: bestLiftRow.weight, reps: bestLiftRow.reps } : null,
          milesSkated: totalMiles, skateSessions: skateRows.length,
          wins, kills,
          booksFinished: bookRows.map((r: { title: string }) => ({ title: r.title })),
          sleepNights: sleepRows.length, avgSleep, goodSleepNights: goodNights,
          streak, activeDays: activeSorted,
        })
        setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
   
  }, [monday, sunday])

  const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

  return (
    <>
        {/* Week navigator */}
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            aria-label="Previous week"
            onClick={() => setWeekOffset(w => w - 1)}
            style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer' }}
          ><ChevronLeftIcon size={22} color="var(--accent)" /></button>
          <p className="font-mono" style={{ ...MONO_LABEL, color: 'var(--text-secondary)' }}>{weekLabel}</p>
          <button
            type="button"
            aria-label="Next week"
            onClick={() => setWeekOffset(w => Math.min(0, w + 1))}
            disabled={isCurrentWeek}
            style={{
              width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'none', border: 'none', cursor: isCurrentWeek ? 'default' : 'pointer',
            }}
          ><ChevronRightIcon size={22} color={isCurrentWeek ? 'var(--text-disabled)' : 'var(--accent)'} /></button>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', paddingTop: 40 }}>Loading…</p>
        ) : !data ? null : (
          <>
            {/* XP Earned hero */}
            <LedgerCard className="mb-3">
              <p style={{ ...MONO_LABEL, color: 'var(--text-secondary)', letterSpacing: '0.12em' }}>XP this week</p>
              <p className="xp-number" style={{ ...BIG_NUM, fontSize: 40, color: 'var(--accent)', marginTop: 4 }}>
                {data.xpEarned.toLocaleString()}
              </p>
              {data.xpEarned === 0 && (
                <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>No activity logged this week yet.</p>
              )}
              <div className="flex justify-between gap-1.5" style={{ marginTop: 14 }}>
                {WEEK_DAYS.map((day, i) => {
                  const date = new Date(monday + 'T12:00:00')
                  date.setDate(date.getDate() + i)
                  const iso  = localDateStr(date)
                  const active = data.activeDays.includes(iso)
                  const isToday = iso === todayStr
                  return (
                    <div key={day} className="flex flex-col items-center gap-1 flex-1">
                      <div style={{
                        width: '100%', height: 44, borderRadius: 4,
                        background: active ? 'var(--accent)' : 'var(--surface-2)',
                        outline: isToday ? '2px solid var(--text-primary)' : 'none', outlineOffset: -2,
                      }} />
                      <span className="font-mono" style={{ fontSize: 11, color: isToday ? 'var(--accent)' : 'var(--text-secondary)' }}>{day[0]}</span>
                    </div>
                  )
                })}
              </div>
              {data.streak > 1 && (
                <p className="font-mono text-center" style={{ fontSize: 11, marginTop: 10, color: 'var(--accent)' }}>
                  {data.streak}-day active streak this week
                </p>
              )}
            </LedgerCard>

            {data.catXP.length > 0 && (
              <LedgerCard className="mb-3" style={{ padding: '10px 16px' }}>
                {data.catXP.map(c => (
                  <BarRow key={c.label} label={c.label} value={c.xp.toLocaleString()} pct={c.xp / data.catXP[0].xp} color={c.color} />
                ))}
              </LedgerCard>
            )}

            {/* Stats breakdown */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              {/* Lifting */}
              {data.workoutDays > 0 && (
                <Card>
                  <p className="section-label mb-1">Lifting</p>
                  <p style={{ fontSize: 28, fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--font-mono)', lineHeight: 1 }}>{data.workoutDays}</p>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 11, marginTop: 2 }}>workout days</p>
                  <p className="mt-1" style={{ color: 'var(--text-tertiary)', fontSize: 11 }}>{data.totalSets} sets total</p>
                  {data.newPRs > 0 && (
                    <p style={{ color: 'var(--green)', fontSize: 11 }}>{data.newPRs} new PR{data.newPRs > 1 ? 's' : ''}</p>
                  )}
                  {data.bestLift && (
                    <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                      Best: {data.bestLift.lift} {data.bestLift.weight}lbs ×{data.bestLift.reps}
                    </p>
                  )}
                </Card>
              )}

              {/* Skate */}
              {data.skateSessions > 0 && (
                <Card>
                  <p className="section-label mb-1">Skating</p>
                  <p style={{ fontSize: 28, fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--font-mono)', lineHeight: 1 }}>{data.milesSkated.toFixed(1)}</p>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 11, marginTop: 2 }}>miles</p>
                  <p className="mt-1" style={{ color: 'var(--text-tertiary)', fontSize: 11 }}>{data.skateSessions} session{data.skateSessions > 1 ? 's' : ''}</p>
                </Card>
              )}

              {/* Fortnite */}
              {(data.wins > 0 || data.kills > 0) && (
                <Card>
                  <p className="section-label mb-1">Fortnite</p>
                  <p style={{ fontSize: 28, fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--font-mono)', lineHeight: 1 }}>{data.wins}</p>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 11, marginTop: 2 }}>wins</p>
                  {data.kills > 0 && <p className="mt-1" style={{ color: 'var(--text-tertiary)', fontSize: 11 }}>{data.kills} kills</p>}
                </Card>
              )}

              {/* Sleep */}
              {data.sleepNights > 0 && (
                <Card>
                  <p className="section-label mb-1">Sleep</p>
                  <p style={{ fontSize: 28, fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--font-mono)', lineHeight: 1 }}>{data.avgSleep.toFixed(1)}</p>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 11, marginTop: 2 }}>avg hours/night</p>
                  <p className="mt-1" style={{ color: 'var(--text-tertiary)', fontSize: 11 }}>{data.sleepNights} nights logged</p>
                  {data.goodSleepNights > 0 && (
                    <p style={{ color: 'var(--green)', fontSize: 11 }}>{data.goodSleepNights} good night{data.goodSleepNights > 1 ? 's' : ''}</p>
                  )}
                  {/* Sleep quality bar */}
                  <div className="mt-2">
                    <ProgressBar value={Math.min(data.avgSleep / 9, 1)} height={6} />
                  </div>
                </Card>
              )}
            </div>

            {/* Books finished */}
            {data.booksFinished.length > 0 && (
              <Card className="mb-4">
                <p className="text-xs uppercase tracking-widest font-mono mb-2" style={{ color: 'var(--text-tertiary)' }}>Finished This Week</p>
                {data.booksFinished.map((b, i) => (
                  <div key={i} className="flex items-center gap-2 py-1">
                    <CheckIcon size={14} color="var(--accent)" />
                    <span className="text-sm" style={{ color: 'var(--text-primary)' }}>{b.title}</span>
                  </div>
                ))}
              </Card>
            )}

            {/* Weekly Performance Score */}
            {data.xpEarned > 0 && (() => {
              // Score 0–100 from key signals: workout days (0-3+), PRs, miles, wins, sleep
              const workoutScore  = Math.min(data.workoutDays / 4, 1)       * 35
              const prScore       = Math.min(data.newPRs, 3) / 3            * 20
              const skateScore    = Math.min(data.milesSkated / 15, 1)      * 15
              const sleepScore    = Math.min(data.goodSleepNights / 5, 1)   * 15
              const fnScore       = Math.min(data.wins / 3, 1)              * 10
              const bookScore     = Math.min(data.booksFinished.length, 2) / 2 * 5
              const score = Math.round(workoutScore + prScore + skateScore + sleepScore + fnScore + bookScore)
              const grade = score >= 85 ? 'S' : score >= 70 ? 'A' : score >= 55 ? 'B' : score >= 40 ? 'C' : 'D'
              const gradeColor = score >= 85 ? 'var(--gold)' : score >= 70 ? 'var(--green)' : score >= 55 ? 'var(--accent)' : score >= 40 ? 'var(--warning)' : 'var(--text-muted)'
              return (
                <Card className="mb-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs uppercase tracking-widest font-mono" style={{ color: 'var(--text-tertiary)' }}>Weekly Score</p>
                    <div className="flex items-center gap-2">
                      <span style={{ fontSize: 28, fontWeight: 700, color: gradeColor, lineHeight: 1 }}>{grade}</span>
                      <span style={{ color: 'var(--text-tertiary)', fontSize: 12 }}>{score}/100</span>
                    </div>
                  </div>
                  <div style={{ height: 8, background: 'var(--surface-2)', border: '1px solid var(--border-subtle)', borderRadius: 999, overflow: 'hidden' }}>
                    <div style={{
                      height: '100%', width: `${score}%`, borderRadius: 999,
                      background: gradeColor,
                      transition: 'width 0.8s ease',
                    }} />
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    {[
                      { label: 'Workout', val: `${data.workoutDays}d`, pct: workoutScore / 35 },
                      { label: 'PRs',     val: String(data.newPRs),   pct: prScore / 20 },
                      { label: 'Sleep',   val: String(data.goodSleepNights), pct: sleepScore / 15 },
                    ].map(s => (
                      <div key={s.label} style={{ textAlign: 'center' }}>
                        <p style={{ color: 'var(--accent)', fontSize: 14, fontWeight: 700 }}>{s.val}</p>
                        <p style={{ color: 'var(--text-tertiary)', fontSize: 11 }}>{s.label}</p>
                      </div>
                    ))}
                  </div>
                </Card>
              )
            })()}

            {/* Empty state */}
            {data.xpEarned === 0 && (
              <Card>
                <p className="text-center text-sm" style={{ color: 'var(--text-muted)', padding: '8px 0' }}>
                  No activity this week yet — get after it.
                </p>
              </Card>
            )}
          </>
        )}
    </>
  )
}
