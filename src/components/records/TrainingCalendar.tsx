import { useMemo, useState } from 'react'
import { Card } from '../ui/Card'
import { ChevronIcon } from '../ui/Icon'
import { useStore } from '../../store/useStore'
import { localDateStr } from '../../lib/utils'
import { fmtWeight } from '../../lib/units'

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

function monthCells(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1)
  const lead = (first.getDay() + 6) % 7
  const days = new Date(year, month + 1, 0).getDate()
  const cells: (string | null)[] = Array(lead).fill(null)
  for (let d = 1; d <= days; d++) cells.push(localDateStr(new Date(year, month, d)))
  while (cells.length % 7) cells.push(null)
  return cells
}

export function TrainingCalendar() {
  const rows = useStore(s => s.rawRows?.liftingRows)
  const now = new Date()
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() })
  const [picked, setPicked] = useState<string | null>(null)
  const today = localDateStr(now)

  const byDate = useMemo(() => {
    const m = new Map<string, { lift: string; weight: number | null; reps: number | null; sets: number | null }[]>()
    for (const r of rows ?? []) {
      if (r.set_type === 'warmup') continue
      const list = m.get(r.date) ?? []
      list.push({ lift: r.lift, weight: r.weight, reps: r.reps, sets: r.sets })
      m.set(r.date, list)
    }
    return m
  }, [rows])

  const cells = monthCells(ym.y, ym.m)
  const label = new Date(ym.y, ym.m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const monthDays = cells.filter((c): c is string => !!c && byDate.has(c)).length
  const isNow = ym.y === now.getFullYear() && ym.m === now.getMonth()
  const step = (d: number) => { setPicked(null); setYm(v => { const x = new Date(v.y, v.m + d, 1); return { y: x.getFullYear(), m: x.getMonth() } }) }
  const nav: React.CSSProperties = { width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 0, cursor: 'pointer' }
  const pickedRows = picked ? byDate.get(picked) ?? [] : []

  if (!rows || rows.length === 0) return null

  return (
    <Card style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Training calendar</p>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <button type="button" aria-label="Previous month" style={{ ...nav, transform: 'rotate(90deg)' }} onClick={() => step(-1)}><ChevronIcon size={16} color="var(--text-secondary)" /></button>
          <span className="font-mono" style={{ fontSize: 12, fontWeight: 700, minWidth: 110, textAlign: 'center', color: 'var(--text-primary)' }}>{label}</span>
          <button type="button" aria-label="Next month" style={{ ...nav, transform: 'rotate(-90deg)', opacity: isNow ? 0.3 : 1 }} disabled={isNow} onClick={() => step(1)}><ChevronIcon size={16} color="var(--text-secondary)" /></button>
        </div>
      </div>
      <p className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '2px 0 8px' }}>{monthDays} training day{monthDays === 1 ? '' : 's'} this month</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }} role="grid" aria-label={label}>
        {DOW.map((d, i) => <span key={i} className="font-mono" style={{ textAlign: 'center', fontSize: 10, color: 'var(--text-tertiary)' }}>{d}</span>)}
        {cells.map((c, i) => {
          if (!c) return <span key={i} />
          const n = byDate.get(c)?.reduce((a, r) => a + (r.sets ?? 1), 0) ?? 0
          const level = n === 0 ? 0 : n < 6 ? 1 : n < 12 ? 2 : 3
          const pct = [0, 28, 55, 90][level]
          const sel = picked === c
          return (
            <button key={c} type="button" role="gridcell" aria-label={`${c}, ${n} working sets`} aria-pressed={sel}
              onClick={() => setPicked(sel ? null : c)}
              style={{
                minHeight: 40, borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: n ? 'pointer' : 'default',
                background: level ? `color-mix(in srgb, var(--accent) ${pct}%, var(--surface-1))` : 'var(--surface-1)',
                color: level >= 2 ? 'var(--color-ink)' : 'var(--text-primary)',
                border: `1.5px solid ${sel ? 'var(--text-primary)' : c === today ? 'var(--text-secondary)' : 'transparent'}`,
              }}>
              {Number(c.slice(8))}
            </button>
          )
        })}
      </div>
      {picked && (
        <div style={{ marginTop: 10 }}>
          <p className="font-mono" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>{picked}</p>
          {pickedRows.length === 0 ? <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Rest day.</p> : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 2 }}>
              {pickedRows.map((r, i) => (
                <li key={i} className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  <b style={{ color: 'var(--text-primary)' }}>{r.lift}</b> {r.weight ? fmtWeight(r.weight) : 'bodyweight'} x {r.reps ?? '-'}{r.sets && r.sets > 1 ? ` x ${r.sets}` : ''}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  )
}
