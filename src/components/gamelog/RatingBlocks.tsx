import { formatDate } from '../../lib/utils'
import { MONO_LABEL, LedgerCard } from '../stats-pages/ledger'

export interface RatingLabels {
  heroLabel: string
  trendTitle: string
  tooltipLabel: string
}

/** rows are newest-first; returns the last 20 rated entries oldest-first. */
export function ratingSeries(rows: Record<string, unknown>[], key: string) {
  return [...rows]
    .filter(g => g[key] != null)
    .reverse()
    .slice(-20)
    .map(g => ({ label: formatDate(g.date as string).slice(0, 6), rating: g[key] as number }))
}

export function RatingLine({ series, H = 90 }: { series: { rating: number }[]; H?: number }) {
  const W = 350, PAD = 6
  const vals = series.map(d => d.rating)
  const lo = Math.min(...vals), hi = Math.max(...vals)
  const span = hi - lo || 1
  const pts = vals.map((v, i) => [
    PAD + (i / (vals.length - 1)) * (W - PAD * 2),
    H - PAD - ((v - lo) / span) * (H - PAD * 2),
  ])
  const line = pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" role="img" aria-label="Rating trend" style={{ display: 'block', marginTop: 8 }}>
      <polygon points={`${pts[0][0]},${H - PAD} ${line} ${last[0]},${H - PAD}`} fill="var(--cat-gaming)" opacity={0.12} />
      <polyline points={line} fill="none" stroke="var(--cat-gaming)" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={last[0]} cy={last[1]} r={5} fill="var(--cat-gaming)" stroke="var(--surface-1)" strokeWidth={2} />
    </svg>
  )
}

export function RatingHero({ series, heroLabel }: { series: { rating: number }[]; heroLabel: string }) {
  const current = series.length ? series[series.length - 1].rating : null
  const peak = series.length ? Math.max(...series.map(d => d.rating)) : null
  if (!current) return null
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)', letterSpacing: '0.12em' }}>{heroLabel}</div>
      <div className="font-mono" style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 'clamp(72px, 28vw, 110px)', lineHeight: 0.9, letterSpacing: '-0.06em', color: 'var(--cat-gaming)', marginTop: 4 }}>
        {current}
      </div>
      <div className="font-mono" style={{ fontSize: 12, fontWeight: 600, marginTop: 8, color: peak === current ? 'var(--green)' : 'var(--text-tertiary)' }}>
        {peak === current ? 'PERSONAL BEST' : `PEAK ${peak?.toLocaleString()}`}
      </div>
      {series.length >= 2 && <RatingLine series={series} />}
    </div>
  )
}

/** Desktop: rating line in a ledger card (the big number lives in the page header stats instead). */
export function RatingCard({ series, title }: { series: { rating: number }[]; title: string }) {
  if (series.length < 2) return null
  return (
    <LedgerCard style={{ padding: 20, marginBottom: 14 }}>
      <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)', letterSpacing: '0.12em' }}>{title}</div>
      <div style={{ marginTop: 8 }}><RatingLine series={series} H={190} /></div>
    </LedgerCard>
  )
}
