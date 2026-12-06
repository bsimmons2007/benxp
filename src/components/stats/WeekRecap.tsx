import { useMemo, useState } from 'react'
import { useStore } from '../../store/useStore'
import { useStreak } from '../../hooks/useStreak'
import { today } from '../../lib/utils'
import { computeWeek, mondayOf, previousMonday, type WeekStats } from '../../lib/weekRecap'
import { ArrowUpIcon, ArrowDownIcon } from '../ui/Icon'

type Row = { label: string; key: keyof WeekStats; unit?: string; max?: number }
const ROWS: Row[] = [
  { label: 'Ring days',   key: 'ringDays',   max: 7 },
  { label: 'Active days', key: 'activeDays', max: 7 },
  { label: 'Workouts',    key: 'workouts' },
  { label: 'Sets',        key: 'sets' },
  { label: 'PRs',         key: 'prs' },
  { label: 'Miles moved', key: 'moveMiles',  unit: 'mi' },
  { label: 'Sleep avg',   key: 'sleepAvg',   unit: 'h' },
  { label: 'Water avg',   key: 'waterAvg',   unit: 'oz' },
]

function range(w: WeekStats) {
  const f = (d: string) => `${parseInt(d.slice(5, 7))}/${parseInt(d.slice(8))}`
  return `${f(w.monday)} - ${f(w.sunday)}`
}

export function WeekRecap() {
  const rawRows = useStore(s => s.rawRows)
  const { activeDays } = useStreak()
  const todayStr = today()
  const isMonday = new Date(todayStr + 'T12:00:00').getDay() === 1
  const [which, setWhich] = useState<'this' | 'last'>(isMonday ? 'last' : 'this')

  const { cur, prev } = useMemo(() => {
    if (!rawRows) return { cur: null, prev: null }
    const thisMon = mondayOf(todayStr)
    const mon = which === 'this' ? thisMon : previousMonday(thisMon)
    return { cur: computeWeek(rawRows, activeDays, mon), prev: computeWeek(rawRows, activeDays, previousMonday(mon)) }
  }, [rawRows, activeDays, which, todayStr])

  if (!cur || !prev) return null

  return (
    <div className="rounded-2xl" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-subtle)', padding: 16 }}>
      <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
        <div>
          <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{which === 'this' ? 'This week' : 'Last week'}</p>
          <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{range(cur)} · vs previous week</p>
        </div>
        <div className="flex gap-1">
          {(['this', 'last'] as const).map(k => (
            <button
              key={k}
              type="button"
              aria-pressed={which === k}
              onClick={() => setWhich(k)}
              style={{
                padding: '9px 14px', borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: 'pointer', textTransform: 'capitalize',
                background: which === k ? 'var(--accent)' : 'var(--input-bg)',
                color: which === k ? 'var(--base-bg)' : 'var(--text-muted)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        {ROWS.map(row => {
          const v = cur[row.key] as number | null
          const p = prev[row.key] as number | null
          const delta = v != null && p != null ? Math.round((v - p) * 10) / 10 : null
          return (
            <div key={row.key}>
              <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)' }}>{row.label}</p>
              <p className="font-mono" style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                {v ?? '-'}
                {v != null && row.max && <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>/{row.max}</span>}
                {v != null && row.unit && <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 3 }}>{row.unit}</span>}
              </p>
              {delta != null && delta !== 0 && (
                <p className="font-mono" style={{ fontSize: 10, display: 'inline-flex', alignItems: 'center', gap: 2, color: delta > 0 ? 'var(--green)' : 'var(--red)' }}>
                  {delta > 0 ? <ArrowUpIcon size={10} color="var(--green)" /> : <ArrowDownIcon size={10} color="var(--red)" />}
                  {Math.abs(delta)}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
