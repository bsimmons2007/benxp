import { useMemo } from 'react'
import { useStore } from '../../store/useStore'
import { useStreak } from '../../hooks/useStreak'
import { today } from '../../lib/utils'
import { computeWeek, mondayOf, previousMonday, type WeekStats } from '../../lib/weekRecap'
import { aggregatesFromRawRows, xpFromAggregates, type RawActivityData } from '../../lib/xp'
import { isoWeek } from '../../lib/streakTokens'
import { LedgerCard, MONO_LABEL } from '../stats-pages/ledger'

function shift(d: string, n: number): string {
  const x = new Date(d + 'T12:00:00')
  x.setDate(x.getDate() + n)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

/** XP earned from logged activity on [from, to) — difference of since-aggregates.
 *  Excludes ring/quest bonuses, which are not dated per row. */
function xpBetween(r: RawActivityData, from: string, to: string): number {
  const a = xpFromAggregates(aggregatesFromRawRows(r, from))
  const b = xpFromAggregates(aggregatesFromRawRows(r, to))
  return Math.max(0, a - b)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
function md(d: string) { return `${MONTHS[parseInt(d.slice(5, 7)) - 1]} ${parseInt(d.slice(8))}` }

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

function Tile({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <LedgerCard style={{ padding: 12 }}>
      <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)' }}>{label}</div>
      <div className="font-mono" style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
        {value}
        {unit && <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginLeft: 3 }}>{unit}</span>}
      </div>
    </LedgerCard>
  )
}

/** Monday recap: coral hero (last week's XP + change), daily bars, 2x2 stats. */
export function MondayRecap() {
  const rawRows = useStore(s => s.rawRows)
  const { activeDays } = useStreak()
  const todayStr = today()

  const data = useMemo(() => {
    if (!rawRows) return null
    const monday = previousMonday(mondayOf(todayStr))
    const week: WeekStats = computeWeek(rawRows, activeDays, monday)
    const days = Array.from({ length: 7 }, (_, i) => xpBetween(rawRows, shift(monday, i), shift(monday, i + 1)))
    const total = days.reduce((s, x) => s + x, 0)
    const prevMon = previousMonday(monday)
    const prevTotal = xpBetween(rawRows, prevMon, monday)
    return { week, monday, days, total, prevTotal }
  }, [rawRows, activeDays, todayStr])

  if (!data) return null
  const { week, monday, days, total, prevTotal } = data
  const pct = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : null
  const max = Math.max(...days, 1)
  const bestIdx = days.indexOf(Math.max(...days))
  const W = 326, H = 90, slot = W / 7, bw = slot * 0.64

  return (
    <div>
      <div style={{ background: 'var(--accent)', color: 'var(--color-ink)', padding: '22px 18px 18px', borderRadius: 28 }}>
        <div style={{ ...MONO_LABEL, letterSpacing: '0.14em' }}>WEEK {isoWeek(monday)} / {md(monday)} TO {md(week.sunday)}</div>
        <div style={{ fontSize: 'clamp(52px, 17vw, 76px)', lineHeight: 0.95, fontWeight: 700, letterSpacing: '-0.06em', marginTop: 6 }}>
          {total.toLocaleString()}
        </div>
        <div className="flex items-center justify-between" style={{ gap: 8 }}>
          <span style={{ fontSize: 22, fontWeight: 700 }}>XP last week</span>
          {pct != null && pct !== 0 && (
            <span className="font-mono" style={{ background: 'var(--color-ink)', color: 'var(--color-paper)', borderRadius: 14, padding: '4px 12px', fontSize: 12, fontWeight: 700 }}>
              {pct > 0 ? 'UP' : 'DOWN'} {Math.abs(pct)}%
            </span>
          )}
        </div>
      </div>

      <LedgerCard style={{ padding: 12, marginTop: 10 }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="XP per day last week" style={{ display: 'block' }}>
          {days.map((v, i) => {
            const h = Math.max(3, (v / max) * 72)
            return (
              <g key={i}>
                <rect x={i * slot + (slot - bw) / 2} y={72 - h} width={bw} height={h} rx={4}
                  fill={i === bestIdx && v > 0 ? 'var(--color-ink)' : 'var(--accent)'} />
                <text x={i * slot + slot / 2} y={87} textAnchor="middle" fontSize={11} fontFamily="var(--font-mono)" fill="var(--text-secondary)">{DAY_LETTERS[i]}</text>
              </g>
            )
          })}
        </svg>
      </LedgerCard>

      <div className="grid grid-cols-2" style={{ gap: 10, marginTop: 10 }}>
        <Tile label="Workouts" value={String(week.workouts)} />
        <Tile label="Miles" value={String(week.moveMiles)} unit="mi" />
        <Tile label="Sleep avg" value={week.sleepAvg != null ? String(week.sleepAvg) : '-'} unit={week.sleepAvg != null ? 'h' : undefined} />
        <Tile label="PRs" value={String(week.prs)} />
      </div>
    </div>
  )
}
