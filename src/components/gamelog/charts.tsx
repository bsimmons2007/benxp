import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, AreaChart, Area, Cell, ReferenceLine } from 'recharts'
import { LedgerCard, MONO_LABEL } from '../stats-pages/ledger'
import { CHART_TOOLTIP_STYLE } from '../../lib/utils'

interface Point { label: string; value: number }

/** Ledger bar card: latest bar in ink, the rest in the sport tone (desktop sport boards). */
export function LedgerBarsCard({ title, data, color, height = 190, unit }: {
  title: string; data: Point[]; color: string; height?: number; unit?: string
}) {
  if (data.length === 0) return null
  return (
    <LedgerCard style={{ padding: 20, marginBottom: 14 }}>
      <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)', letterSpacing: '0.12em' }}>{title}</div>
      <div style={{ marginTop: 8 }}>
        <ResponsiveContainer width="100%" height={height}>
          <BarChart accessibilityLayer data={data} margin={{ top: 4, right: 0, left: -28, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 6" stroke="var(--border-subtle)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: 'var(--border-subtle)' }} formatter={(v: number) => [`${v}${unit ?? ''}`, title]} />
            <Bar dataKey="value" radius={[4, 4, 4, 4]}>
              {data.map((_, i) => <Cell key={i} fill={i === data.length - 1 ? 'var(--text-primary)' : color} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </LedgerCard>
  )
}

/** Ledger line card with soft fill and an end dot. `zeroLine` draws a dashed baseline at 0 (vs-par charts). */
export function LedgerLineCard({ title, data, color, height = 190, format, zeroLine }: {
  title: string; data: Point[]; color: string; height?: number; format?: (v: number) => string; zeroLine?: boolean
}) {
  if (data.length < 2) return null
  const last = data.length - 1
  const fmt = format ?? ((v: number) => String(v))
  return (
    <LedgerCard style={{ padding: 20, marginBottom: 14 }}>
      <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)', letterSpacing: '0.12em' }}>{title}</div>
      <div style={{ marginTop: 8 }}>
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart accessibilityLayer data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 6" stroke="var(--border-subtle)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={fmt} domain={['auto', 'auto']} />
            {zeroLine && <ReferenceLine y={0} stroke="color-mix(in srgb, var(--warning) 40%, transparent)" strokeDasharray="4 4" />}
            <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v: number) => [fmt(v), title]} />
            <Area
              type="monotone" dataKey="value" stroke={color} strokeWidth={3} fill={color} fillOpacity={0.12}
              dot={(p: { cx?: number; cy?: number; index?: number }) => p.index === last && p.cx != null && p.cy != null
                ? <circle key="end" cx={p.cx} cy={p.cy} r={5} fill={color} stroke="var(--surface-1)" strokeWidth={2} />
                : <g key={p.index} />}
              activeDot={{ r: 5, fill: color }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </LedgerCard>
  )
}
