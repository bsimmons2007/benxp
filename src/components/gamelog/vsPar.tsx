import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine, Cell } from 'recharts'
import { Card } from '../ui/Card'
import { CHART_TOOLTIP_STYLE, formatDate } from '../../lib/utils'

export function vsParLabel(diff: number): string {
  if (diff === 0) return 'E'
  return diff > 0 ? `+${diff}` : String(diff)
}

export function vsParColor(diff: number): string {
  if (diff < 0) return 'var(--green)'
  if (diff === 0) return 'var(--warning)'
  return 'var(--red)'
}

interface ScoredRound { date: string; score: number; par: number }

export function VsParChart({ rows }: { rows: ScoredRound[] }) {
  if (rows.length === 0) return null
  const chartData = [...rows].reverse().slice(-10).map(r => ({
    label: formatDate(r.date).slice(0, 6),
    vsPar: r.score - r.par,
  }))
  return (
    <Card className="mb-4">
      <p className="font-bold mb-1" style={{ fontSize: 15, color: 'var(--text-primary)' }}>Score vs Par</p>
      <p className="section-label mb-3">Green = under par</p>
      {chartData.length >= 2 ? (
        <ResponsiveContainer width="100%" height={140}>
          <BarChart accessibilityLayer data={chartData} barSize={22}>
            <CartesianGrid strokeDasharray="3 6" stroke="var(--border-subtle)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} width={24} tickFormatter={v => vsParLabel(v)} />
            <ReferenceLine y={0} stroke="color-mix(in srgb, var(--warning) 40%, transparent)" strokeDasharray="4 4" />
            <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v: number) => [vsParLabel(v), 'vs Par']} />
            <Bar dataKey="vsPar" radius={[4, 4, 4, 4]}>
              {chartData.map((d, i) => (
                <Cell key={i} fill={vsParColor(d.vsPar)} fillOpacity={0.8} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <p style={{ fontSize: 13, color: 'var(--text-muted)', padding: '8px 0' }}>
          Score vs par trend unlocks after your second round.
        </p>
      )}
    </Card>
  )
}
