import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts'
import { Card } from '../ui/Card'
import { CHART_TOOLTIP_STYLE, formatDate } from '../../lib/utils'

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

export function RatingHero({ series, heroLabel }: { series: { rating: number }[]; heroLabel: string }) {
  const current = series.length ? series[series.length - 1].rating : null
  const peak = series.length ? Math.max(...series.map(d => d.rating)) : null
  if (!current) return null
  return (
    <div className="rounded-2xl p-5 mb-4 text-center" style={{ background: 'var(--accent-subtle)', border: '1px solid var(--accent-dim)' }}>
      <p className="section-label mb-1">{heroLabel}</p>
      <p style={{ fontSize: 52, fontWeight: 700, color: 'var(--accent)', lineHeight: 1 }}>
        {current.toLocaleString()}
      </p>
      {peak && peak > current && (
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Peak {peak.toLocaleString()}</p>
      )}
      {peak && peak === current && (
        <p style={{ fontSize: 12, color: 'var(--warning)', marginTop: 4 }}>Personal best</p>
      )}
    </div>
  )
}

export function RatingTrend({ series, trendTitle, tooltipLabel }: { series: { label: string; rating: number }[]; trendTitle: string; tooltipLabel: string }) {
  if (series.length < 3) return null
  const peak = Math.max(...series.map(d => d.rating))
  return (
    <Card className="mb-4">
      <p className="font-bold mb-3" style={{ fontSize: 15, color: 'var(--text-primary)' }}>{trendTitle}</p>
      <ResponsiveContainer width="100%" height={150}>
        <AreaChart accessibilityLayer data={series}>
          <defs>
            <linearGradient id="gamelog-rating-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor="var(--accent)" stopOpacity={0.18} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 6" stroke="var(--border-subtle)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} width={36} domain={['auto', 'auto']} />
          <ReferenceLine y={peak} stroke="color-mix(in srgb, var(--warning) 40%, transparent)" strokeDasharray="4 4"
            label={{ value: 'Peak', fill: 'var(--warning)', fontSize: 11, position: 'insideTopRight' }} />
          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v: number) => [v, tooltipLabel]} />
          <Area
            type="monotone" dataKey="rating" stroke="var(--accent)" strokeWidth={2.5} fill="url(#gamelog-rating-grad)"
            dot={{ r: 3, fill: 'var(--accent)', strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </Card>
  )
}
