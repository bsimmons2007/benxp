import { useEffect, useMemo, useState } from 'react'
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { supabase } from '../../lib/supabase'
import { CHART_TOOLTIP_STYLE, CHART_AXIS_TICK_COLOR, formatDate, localDateStr } from '../../lib/utils'
import { useStore } from '../../store/useStore'
import { weeklyIntake, hasEnoughIntake, intakeInsight } from '../../lib/intakeTrend'

const WEEKS = 12

export function IntakeTrendChart() {
  const rawRows = useStore(s => s.rawRows)
  const [weights, setWeights] = useState<{ date: string; weight: number }[]>([])

  useEffect(() => {
    let cancelled = false
    const c = new Date()
    c.setDate(c.getDate() - (WEEKS * 7 + 60))
    supabase
      .from('body_measurements')
      .select('date, weight_lbs')
      .not('weight_lbs', 'is', null)
      .gte('date', localDateStr(c))
      .order('date', { ascending: true })
      .then(({ data }) => {
        if (cancelled) return
        setWeights(((data ?? []) as { date: string; weight_lbs: number }[]).map(w => ({ date: w.date, weight: w.weight_lbs })))
      })
    return () => { cancelled = true }
  }, [])

  const rows = useMemo(
    () => weeklyIntake(rawRows?.mealRows ?? [], weights, localDateStr(new Date()), WEEKS),
    [rawRows, weights],
  )

  if (!hasEnoughIntake(rows)) return (
    <p style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', padding: '20px 0' }}>
      Log meals on at least 3 days in 2 different weeks to see your intake trend.
    </p>
  )

  const insight = intakeInsight(rows)
  const hasWeight = rows.some(r => r.trendWeight != null)

  return (
    <div>
      {insight && (
        <p className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>{insight}</p>
      )}
      <ResponsiveContainer width="100%" height={200}>
        <ComposedChart accessibilityLayer data={rows} margin={{ top: 8, right: 4, bottom: 0, left: -8 }}>
          <CartesianGrid strokeDasharray="3 6" stroke="var(--border-subtle)" vertical={false} />
          <XAxis dataKey="weekStart" tickFormatter={formatDate} tick={{ fill: CHART_AXIS_TICK_COLOR, fontSize: 9 }} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis yAxisId="left" tick={{ fill: CHART_AXIS_TICK_COLOR, fontSize: 9 }} axisLine={false} tickLine={false} width={40}
            tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v)} />
          {hasWeight && (
            <YAxis yAxisId="right" orientation="right" domain={['auto', 'auto']} tick={{ fill: CHART_AXIS_TICK_COLOR, fontSize: 9 }} axisLine={false} tickLine={false} width={36}
              tickFormatter={(v: number) => String(Math.round(v))} />
          )}
          <Tooltip
            contentStyle={CHART_TOOLTIP_STYLE}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            labelFormatter={(l: any) => `Week ending ${typeof l === 'string' ? formatDate(l) : l}`}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(v: any, name: string) => name === 'avgCals'
              ? [`${Number(v).toLocaleString()} kcal/day`, 'Intake']
              : [`${Number(v).toFixed(1)} lbs`, 'Weight trend']}
            cursor={{ stroke: 'var(--border-subtle)', strokeWidth: 1 }}
          />
          <Bar yAxisId="left" dataKey="avgCals" fill="var(--accent)" fillOpacity={0.55} radius={[3, 3, 0, 0]} />
          {hasWeight && (
            <Line yAxisId="right" type="monotone" dataKey="trendWeight" stroke="var(--chart-alt)" strokeWidth={2} dot={false} connectNulls />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
