import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../../store/useStore'
import { useStreak } from '../../hooks/useStreak'
import { today, localDateStr } from '../../lib/utils'
import { computeWeek, mondayOf } from '../../lib/weekRecap'
import { useXPEvents, xpCategory } from '../../pages/XPHistory'
import { LedgerCard, BarRow, MONO_LABEL, BIG_NUM } from '../stats-pages/ledger'

const CAT_COLOR: Record<string, string> = {
  Lifting: 'var(--accent)', Cardio: 'var(--cat-cardio)', Sleep: 'var(--cat-sleep)', Sports: 'var(--cat-sports)',
  Gaming: 'var(--cat-gaming)', Books: 'var(--cat-books)', Wellness: 'var(--cat-wellness)', Quests: 'var(--gold)',
  Ring: 'var(--green)', Other: 'var(--text-tertiary)',
}

const DAYS = 14

function useIsDesktop() {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const fn = () => setOn(mq.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [])
  return on
}

function Kpi({ label, value, unit, color }: { label: string; value: string; unit?: string; color: string }) {
  return (
    <LedgerCard style={{ padding: 16 }}>
      <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)' }}>{label}</div>
      <div className="font-mono" style={{ ...BIG_NUM, fontFamily: 'var(--font-sans)', fontSize: 38, color, marginTop: 6 }}>
        {value}
        {unit && <span className="font-mono" style={{ fontSize: 13, fontWeight: 500, marginLeft: 3, letterSpacing: 0, color: 'var(--text-secondary)' }}>{unit}</span>}
      </div>
    </LedgerCard>
  )
}

function Dashboard() {
  const rawRows = useStore(s => s.rawRows)
  const { activeDays } = useStreak()
  const { events, loading } = useXPEvents()
  const todayStr = today()

  const week = useMemo(
    () => (rawRows ? computeWeek(rawRows, activeDays, mondayOf(todayStr)) : null),
    [rawRows, activeDays, todayStr],
  )

  const { days, cats, total, prevTotal, weekXP } = useMemo(() => {
    const keys: string[] = []
    const base = new Date(todayStr + 'T12:00:00')
    for (let i = DAYS * 2 - 1; i >= 0; i--) {
      const d = new Date(base); d.setDate(d.getDate() - i); keys.push(localDateStr(d))
    }
    const byDay = new Map<string, number>(keys.map(k => [k, 0]))
    const catMap = new Map<string, number>()
    const curStart = keys[DAYS]
    const monday = mondayOf(todayStr)
    let wk = 0
    for (const e of events) {
      if (!byDay.has(e.date)) { if (e.date >= monday && e.date <= todayStr) wk += e.xp; continue }
      byDay.set(e.date, (byDay.get(e.date) ?? 0) + e.xp)
      if (e.date >= curStart) {
        const c = xpCategory(e.key)
        catMap.set(c, (catMap.get(c) ?? 0) + e.xp)
      }
      if (e.date >= monday && e.date <= todayStr) wk += e.xp
    }
    const cur = keys.slice(DAYS).map(k => ({ date: k, xp: byDay.get(k) ?? 0 }))
    const prev = keys.slice(0, DAYS).reduce((s, k) => s + (byDay.get(k) ?? 0), 0)
    return {
      days: cur,
      cats: [...catMap.entries()].map(([label, xp]) => ({ label, xp })).sort((a, b) => b.xp - a.xp),
      total: cur.reduce((s, d) => s + d.xp, 0),
      prevTotal: prev,
      weekXP: wk,
    }
  }, [events, todayStr])

  const max = Math.max(1, ...days.map(d => d.xp))
  const catMax = Math.max(1, ...cats.map(c => c.xp))
  const delta = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : null

  return (
    <div className="hidden md:flex flex-col gap-3.5">
      <div className="grid grid-cols-4 gap-3.5">
        <Kpi label="XP this week" value={loading ? '-' : weekXP.toLocaleString()} color="var(--accent)" />
        <Kpi label="Workouts" value={week ? String(week.workouts) : '-'} color="var(--text-primary)" />
        <Kpi label="Miles" value={week ? String(week.moveMiles) : '-'} unit="mi" color="var(--green)" />
        <Kpi label="Sleep avg" value={week?.sleepAvg != null ? String(week.sleepAvg) : '-'} unit={week?.sleepAvg != null ? 'h' : undefined} color="var(--cat-sleep)" />
      </div>
      <div className="grid gap-3.5" style={{ gridTemplateColumns: '3fr 2fr' }}>
        <LedgerCard style={{ padding: 20 }}>
          <div className="flex justify-between">
            <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)' }}>XP per day / last {DAYS}</div>
            {delta != null && (
              <span className="font-mono" style={{ fontSize: 12, fontWeight: 700, color: delta >= 0 ? 'var(--green)' : 'var(--red)' }}>
                {delta >= 0 ? 'UP' : 'DOWN'} {Math.abs(delta)}%
              </span>
            )}
          </div>
          <div className="flex items-end gap-1.5" style={{ height: 170, marginTop: 14 }} role="img" aria-label={`XP per day over the last ${DAYS} days`}>
            {days.map(d => (
              <div key={d.date} className="flex flex-col items-center justify-end" style={{ flex: 1, height: '100%', minWidth: 0 }} title={`${d.date}: ${d.xp} XP`}>
                <div style={{ width: '100%', maxWidth: 28, height: `${Math.max(d.xp / max, d.xp > 0 ? 0.02 : 0) * 100}%`, borderRadius: 4, background: 'var(--accent)' }} />
                <span className="font-mono" style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 6 }}>{parseInt(d.date.slice(8))}</span>
              </div>
            ))}
          </div>
        </LedgerCard>
        <LedgerCard style={{ padding: 20 }}>
          <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)', marginBottom: 6 }}>Where it came from</div>
          {cats.length === 0 && <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 10 }}>{loading ? 'Loading...' : 'No XP in the last 14 days.'}</p>}
          {cats.slice(0, 7).map(c => (
            <BarRow key={c.label} label={c.label} value={c.xp.toLocaleString()} pct={c.xp / catMax} color={CAT_COLOR[c.label] ?? 'var(--accent)'} />
          ))}
        </LedgerCard>
      </div>
    </div>
  )
}

/** md+ only: mounts (and fetches XP events) only on desktop widths. */
export function XPDashboard() {
  return useIsDesktop() ? <Dashboard /> : null
}
