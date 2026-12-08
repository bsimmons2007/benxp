import type { CSSProperties, ReactNode } from 'react'
import { LedgerCard, MONO_LABEL } from '../stats-pages/ledger'

/** Mono-caps title card used by the desktop (>=1280px) log boards. */
export function DeskCard({ label, children, style, pad = 20 }: { label?: string; children: ReactNode; style?: CSSProperties; pad?: number }) {
  return (
    <LedgerCard style={{ padding: pad, minWidth: 0, ...style }}>
      {label && <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)', fontSize: 11, letterSpacing: '0.12em' }}>{label}</div>}
      <div style={{ marginTop: label ? 8 : 0 }}>{children}</div>
    </LedgerCard>
  )
}

/** Desktop-only row of cards (flex ratios). Hidden on phones and narrow windows. */
export function DeskRow({ children, gap = 14, marginTop = 14 }: { children: ReactNode; gap?: number; marginTop?: number }) {
  return <div className="hidden xl:flex" style={{ gap, marginTop, alignItems: 'flex-start' }}>{children}</div>
}

export interface BarDatum { label: string; value: number; highlight?: boolean }

/** Rounded bars with mono day labels; the highlighted bar renders in ink. Scales to its container. */
export function DeskBars({ data, color = 'var(--accent)', height = 200, goal, ariaLabel = 'Bar chart' }: {
  data: BarDatum[]; color?: string; height?: number; goal?: number; ariaLabel?: string
}) {
  const W = 480
  const n = Math.max(data.length, 1)
  const slot = W / n
  const bw = Math.min(slot * 0.64, 56)
  const plotH = height - 18
  const max = Math.max(goal ?? 0, ...data.map(d => d.value), 1)
  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label={ariaLabel} style={{ display: 'block', overflow: 'visible' }}>
      {goal != null && goal > 0 && (
        <line x1={0} x2={W} y1={plotH - (goal / max) * plotH} y2={plotH - (goal / max) * plotH} stroke="var(--border-strong)" strokeWidth={1.5} strokeDasharray="5 5" />
      )}
      {data.map((d, i) => {
        const h = Math.max(d.value > 0 ? 3 : 0, (d.value / max) * plotH)
        const x = i * slot + (slot - bw) / 2
        return (
          <g key={`${d.label}-${i}`}>
            <rect x={x} y={plotH - h} width={bw} height={h} rx={4} fill={d.highlight ? 'var(--text-primary)' : color} />
            <text x={x + bw / 2} y={height - 3} textAnchor="middle" fontFamily="var(--font-mono)" fontSize={11} fill="var(--text-secondary)">{d.label}</text>
          </g>
        )
      })}
    </svg>
  )
}

/** Filled line chart (coral-style area under a 3px line, end dot). Scales to its container. */
export function DeskLine({ values, color = 'var(--accent)', height = 150, ariaLabel = 'Line chart' }: {
  values: number[]; color?: string; height?: number; ariaLabel?: string
}) {
  const W = 330
  const pad = 6
  if (values.length === 0) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const step = values.length > 1 ? (W - pad * 2) / (values.length - 1) : 0
  const pts = values.map((v, i) => [pad + i * step, pad + (1 - (v - min) / span) * (height - pad * 2 - 4)] as const)
  const line = pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label={ariaLabel} style={{ display: 'block', overflow: 'visible' }}>
      <polygon points={`${pad},${height - 6} ${line} ${last[0]},${height - 6}`} fill={color} opacity={0.12} />
      <polyline points={line} fill="none" stroke={color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={5} fill={color} stroke="var(--surface-1)" strokeWidth={2} />
    </svg>
  )
}

/** Large trapezoid glass (Water board): wide rim, tapered base, filled to `fill` (0-1) in `color`. */
export function DeskGlass({ fill, color }: { fill: number; color: string }) {
  const f = Math.min(1, Math.max(0, fill))
  // glass interior spans y=10..180; water top interpolated between rim and base
  const top = 180 - 170 * f
  const t = (y: number) => 25 + (37 - 25) * ((y - 10) / 170)
  const l = t(top) + 6
  const r = 150 - l
  return (
    <svg width={150} height={190} viewBox="0 0 150 190" role="img" aria-label={`Glass ${Math.round(f * 100)} percent full`} style={{ flex: 'none' }}>
      <path d="M25 10h100l-12 170H37z" fill="var(--surface-1)" stroke="var(--text-primary)" strokeWidth={4} />
      {f > 0 && <path d={`M${l.toFixed(1)} ${top.toFixed(1)}H${r.toFixed(1)}L112 180H38z`} fill={color} style={{ transition: 'all 0.5s cubic-bezier(0.22,1,0.36,1)' }} />}
    </svg>
  )
}

/** Rows used under the cards on desktop boards: 36px tone tile / title+sub / mono value. */
export function DeskInputLabel({ children }: { children: ReactNode }) {
  return <div style={{ ...MONO_LABEL, fontSize: 11, letterSpacing: '0.12em', color: 'var(--text-secondary)' }}>{children}</div>
}

export const DESK_FIELD: CSSProperties = {
  marginTop: 4, height: 48, width: '100%', boxSizing: 'border-box', border: '1.5px solid var(--border-default)', background: 'var(--surface-1)',
  borderRadius: 12, padding: '0 12px', fontFamily: 'var(--font-mono)', fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', outline: 'none',
}

/** Last-N-days labels (M T W T F S S style) ending today, with ISO date keys. */
export function lastNDays(n: number, todayIso: string): { iso: string; label: string }[] {
  const base = new Date(todayIso + 'T12:00:00')
  const out: { iso: string; label: string }[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(base)
    d.setDate(base.getDate() - i)
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    out.push({ iso, label: 'SMTWTFS'[d.getDay()] })
  }
  return out
}

/** Sum `value` per Monday-start week for the last `weeks` weeks; current week is highlighted. Labels are week-start day numbers. */
export function weeklyBars(items: { date: string; value: number }[], todayIso: string, weeks = 8): BarDatum[] {
  const startOf = (iso: string) => {
    const d = new Date(iso + 'T12:00:00')
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const sums: Record<string, number> = {}
  for (const it of items) { const k = startOf(it.date); sums[k] = (sums[k] ?? 0) + it.value }
  const cur = new Date(startOf(todayIso) + 'T12:00:00')
  const out: BarDatum[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(cur)
    d.setDate(cur.getDate() - i * 7)
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    out.push({ label: `${d.getMonth() + 1}/${d.getDate()}`, value: Math.round((sums[k] ?? 0) * 10) / 10, highlight: i === 0 })
  }
  return out
}
