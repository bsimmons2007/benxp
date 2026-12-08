import { useMemo } from 'react'
import { DeskCard, DeskRow, DeskLine } from '../logs/desktopCharts'
import { localDateStr } from '../../lib/utils'
import type { LiftingLog } from '../../types'

interface Props {
  history: LiftingLog[]
  today: string
  groupByLift: Record<string, string>
  onAddSet: () => void
}

function weekStart(iso: string): string {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return localDateStr(d)
}

/** Desktop (>=1280px) Lifting board: Today table, strength trend, muscles this week. */
export function DesktopLift({ history, today, groupByLift, onAddSet }: Props) {
  const rowsToday = useMemo(() => history.filter(r => r.date === today).sort((a, b) => a.created_at.localeCompare(b.created_at)), [history, today])

  const trend = useMemo(() => {
    const best: Record<string, number> = {}
    for (const r of history) if (r.est_1rm) best[r.lift] = Math.max(best[r.lift] ?? 0, r.est_1rm)
    const weeks: Record<string, Record<string, number>> = {}
    for (const r of history) {
      if (!r.est_1rm) continue
      const w = weekStart(r.date)
      const lw = (weeks[w] ??= {})
      lw[r.lift] = Math.max(lw[r.lift] ?? 0, r.est_1rm)
    }
    const keys = Object.keys(weeks).sort().slice(-8)
    return keys.map(k => {
      const lifts = Object.entries(weeks[k])
      return Math.round(lifts.reduce((s, [l, v]) => s + v / best[l], 0) / lifts.length * 100)
    })
  }, [history])

  const muscles = useMemo(() => {
    const cut = new Date(today + 'T12:00:00')
    cut.setDate(cut.getDate() - 6)
    const from = localDateStr(cut)
    const set = new Set<string>()
    for (const r of history) {
      if (r.date < from) continue
      const g = groupByLift[r.lift]
      if (g) set.add(g)
    }
    return [...set]
  }, [history, today, groupByLift])

  return (
    <DeskRow marginTop={0}>
      <div style={{ flex: 1.4, minWidth: 0 }}>
        <DeskCard label="Today">
          {rowsToday.length === 0 ? (
            <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)', padding: '18px 0 4px' }}>No sets yet today.</div>
          ) : (
            <div style={{ marginTop: 6 }}>
              {rowsToday.map(r => (
                <div
                  key={r.id}
                  style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', alignItems: 'center', minHeight: 50, borderBottom: '1px solid var(--border-default)', fontSize: 14, fontWeight: 600 }}
                >
                  <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.lift}</span>
                  <span className="font-mono">{r.assist_lbs != null && r.assist_lbs > 0 ? `-${r.assist_lbs}` : r.weight ?? '-'}</span>
                  <span className="font-mono">{r.reps ?? '-'}{(r.sets ?? 1) > 1 ? ` x${r.sets}` : ''}</span>
                  <span className="font-mono" style={{ color: 'color-mix(in srgb, var(--accent) 80%, var(--color-ink))' }}>{r.is_pr ? 'PR' : ''}</span>
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              onClick={onAddSet}
              style={{ width: 180, height: 44, borderRadius: 22, border: 0, background: 'var(--accent)', color: 'var(--color-ink)', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}
            >
              Add set
            </button>
          </div>
        </DeskCard>
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <DeskCard label="Strength trend">
          {trend.length >= 2 ? (
            <DeskLine values={trend} ariaLabel="Strength trend, share of best estimated 1RM per week" />
          ) : (
            <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)', padding: '12px 0 4px' }}>Log lifts on two different weeks to see a trend.</div>
          )}
        </DeskCard>
        <DeskCard label="Muscles this week">
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-secondary)', marginTop: -2 }}>
            {muscles.length ? muscles.join(', ') : 'Nothing trained yet'}
          </div>
        </DeskCard>
      </div>
    </DeskRow>
  )
}
