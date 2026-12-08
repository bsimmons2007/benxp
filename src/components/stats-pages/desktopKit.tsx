import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { LedgerCard, MONO_LABEL, BIG_NUM } from './ledger'
import { useXPEvents, xpCategory } from '../../pages/XPHistory'
import type { XPEvent } from '../../pages/XPHistory'

export const CAT_COLOR: Record<string, string> = {
  Lifting: 'var(--accent)', Cardio: 'var(--cat-cardio)', Sleep: 'var(--cat-sleep)', Sports: 'var(--cat-sports)',
  Gaming: 'var(--cat-gaming)', Books: 'var(--cat-books)', Wellness: 'var(--cat-wellness)', Quests: 'var(--gold)',
  Ring: 'var(--green)', Other: 'var(--text-tertiary)',
}

export function Kpi({ label, value, unit, color = 'var(--text-primary)', size = 38 }: { label: string; value: string; unit?: string; color?: string; size?: number }) {
  return (
    <LedgerCard style={{ padding: 16 }}>
      <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)' }}>{label}</div>
      <div style={{ ...BIG_NUM, fontSize: size, lineHeight: 1.05, letterSpacing: '-0.02em', color, marginTop: 6 }}>
        {value}
        {unit && <span className="font-mono" style={{ fontSize: 13, fontWeight: 500, marginLeft: 3, letterSpacing: 0, color: 'var(--text-secondary)' }}>{unit}</span>}
      </div>
    </LedgerCard>
  )
}

export function KpiRow({ children }: { children: ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 14, marginTop: 20 }}>{children}</div>
}

export function Panel({ label, right, children, style }: { label: string; right?: ReactNode; children: ReactNode; style?: CSSProperties }) {
  return (
    <LedgerCard style={{ padding: 20, minWidth: 0, ...style }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)', letterSpacing: '0.12em' }}>{label}</div>
        {right}
      </div>
      {children}
    </LedgerCard>
  )
}

export function PanelRow({ children, cols }: { children: ReactNode; cols: string }) {
  return <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 14, marginTop: 14 }}>{children}</div>
}

export interface BarDatum { key: string; value: number; label?: string; hi?: boolean; title?: string }

export function BarChart({ data, height = 170, color = 'var(--accent)', maxBar = 40 }: { data: BarDatum[]; height?: number; color?: string; maxBar?: number }) {
  const max = Math.max(1, ...data.map(d => d.value))
  const many = data.length > 16
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: many ? 3 : 8, height, marginTop: 14 }} role="img" aria-label="Bar chart">
      {data.map(d => (
        <div key={d.key} title={d.title ?? `${d.value.toLocaleString()}`} style={{ flex: 1, minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end' }}>
          <div style={{ width: '100%', maxWidth: maxBar, height: `${Math.max(d.value / max, d.value > 0 ? 0.02 : 0) * 100}%`, borderRadius: 4, background: d.hi ? 'var(--text-primary)' : color }} />
          {d.label !== undefined && <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1 }}>{d.label}</span>}
        </div>
      ))}
    </div>
  )
}

export function CatBars({ rows }: { rows: { label: string; xp: number }[] }) {
  const max = Math.max(1, ...rows.map(r => r.xp))
  return (
    <div style={{ marginTop: 10 }}>
      {rows.map(r => (
        <div key={r.label} style={{ margin: '10px 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
            <span>{r.label}</span><span className="font-mono">{r.xp.toLocaleString()}</span>
          </div>
          <div style={{ height: 8, borderRadius: 4, background: 'var(--border-default)', marginTop: 4 }}>
            <div style={{ width: `${(r.xp / max) * 100}%`, height: 8, borderRadius: 4, background: CAT_COLOR[r.label] ?? 'var(--accent)' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function LineChart({ points, height = 190 }: { points: number[]; height?: number }) {
  const W = 540
  if (points.length === 0) return null
  const min = Math.min(...points), max = Math.max(...points)
  const span = max - min || 1
  const pad = 14
  const xy = points.map((v, i) => [4 + (points.length === 1 ? W - 8 : (i / (points.length - 1)) * (W - 8)), height - pad - ((v - min) / span) * (height - pad * 2)] as const)
  const line = xy.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const area = `4,${height - 6} ${line} ${W - 4},${height - 6}`
  const last = xy[xy.length - 1]
  return (
    <svg viewBox={`0 0 ${W} ${height}`} style={{ width: '100%', height: 'auto', marginTop: 10, display: 'block' }} role="img" aria-label="Line chart">
      <polygon points={area} fill="var(--accent)" opacity={0.12} />
      <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={5} fill="var(--accent)" stroke="var(--surface-1)" strokeWidth={2} />
    </svg>
  )
}

export const HEAT_BG = [
  'var(--surface-2)',
  'color-mix(in srgb, var(--accent) 30%, var(--surface-2))',
  'color-mix(in srgb, var(--accent) 60%, var(--surface-2))',
  'var(--accent)',
]

/** Heat grid, one column per week, rows Mon..Sun. counts keyed by YYYY-MM-DD, ends at endDate. */
export function HeatCalendar({ counts, endDate, weeks = 26 }: { counts: Record<string, number>; endDate: string; weeks?: number }) {
  const cells = useMemo(() => {
    const end = new Date(endDate + 'T12:00:00')
    const dow = (end.getDay() + 6) % 7
    const start = new Date(end)
    start.setDate(start.getDate() - dow - (weeks - 1) * 7)
    const out: { date: string; n: number; future: boolean }[] = []
    for (let i = 0; i < weeks * 7; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      out.push({ date: key, n: counts[key] ?? 0, future: key > endDate })
    }
    return out
  }, [counts, endDate, weeks])
  const lvl = (n: number) => (n === 0 ? 0 : n <= 1 ? 1 : n <= 3 ? 2 : 3)
  return (
    <div style={{ display: 'grid', gridTemplateRows: 'repeat(7, 1fr)', gridAutoFlow: 'column', gridAutoColumns: '1fr', gap: 3, marginTop: 12 }}>
      {cells.map(c => (
        <span key={c.date} title={`${c.date}: ${c.n}`} style={{ aspectRatio: '1', borderRadius: 3, background: c.future ? 'transparent' : HEAT_BG[lvl(c.n)] }} />
      ))}
    </div>
  )
}

export function ListRow({ icon, iconBg, title, sub, right, last }: { icon?: ReactNode; iconBg?: string; title: string; sub?: string; right?: ReactNode; last?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, borderBottom: last ? 'none' : '1px solid var(--border-default)' }}>
      {icon && <span style={{ width: 36, height: 36, borderRadius: 12, background: iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icon}</span>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</div>
        {sub && <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{sub}</div>}
      </div>
      {right != null && <div className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{right}</div>}
    </div>
  )
}

/** XP events aggregated by day and by category. */
export function useXPDays() {
  const { events, loading, loadError, reload } = useXPEvents()
  const byDay = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of events) m.set(e.date, (m.get(e.date) ?? 0) + e.xp)
    return m
  }, [events])
  return { events, byDay, loading, loadError, reload }
}

export function sumRange(byDay: Map<string, number>, start: string, end: string): number {
  let s = 0
  byDay.forEach((v, k) => { if (k >= start && k <= end) s += v })
  return s
}

export function catTotals(events: XPEvent[], start: string, end: string) {
  const m = new Map<string, number>()
  for (const e of events) {
    if (e.date < start || e.date > end) continue
    const c = xpCategory(e.key)
    m.set(c, (m.get(c) ?? 0) + e.xp)
  }
  return [...m.entries()].map(([label, xp]) => ({ label, xp })).sort((a, b) => b.xp - a.xp)
}

export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return dateKey(d)
}
