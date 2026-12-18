import { useMemo } from 'react'
import { Card } from '../ui/Card'
import { weeklyReport, type ReportMeal } from '../../lib/nutritionReport'

function delta(cur: number, prev: number, unit: string): string {
  if (!prev) return ''
  const d = cur - prev
  return d === 0 ? 'same as last week' : `${d > 0 ? '+' : ''}${d.toLocaleString()} ${unit} vs last week`
}

export function WeeklyReport({ meals, today, proteinTarget }: { meals: ReportMeal[]; today: string; proteinTarget: number }) {
  const r = useMemo(() => weeklyReport(meals, today, proteinTarget), [meals, today, proteinTarget])
  if (r.week.daysLogged === 0 && r.prev.daysLogged === 0) return null
  const tile = (label: string, value: string, sub: string) => (
    <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-subtle)', borderRadius: 12, padding: '10px 12px' }}>
      <p className="font-mono" style={{ fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-tertiary)' }}>{label}</p>
      <p className="font-mono" style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>{value}</p>
      {sub && <p style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{sub}</p>}
    </div>
  )
  return (
    <Card className="mb-4">
      <p className="card-title mb-1">Last 7 days</p>
      <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>{r.week.daysLogged} of 7 days logged. Averages are per day you logged.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        {tile('Calories', r.week.avgCalories.toLocaleString(), delta(r.week.avgCalories, r.prev.avgCalories, 'cal'))}
        {tile('Protein', `${r.week.avgProtein}g`, delta(r.week.avgProtein, r.prev.avgProtein, 'g'))}
        {proteinTarget > 0 && tile('Protein goal hit', `${r.week.proteinHitDays} of ${r.week.daysLogged}`, 'days at 90% or more')}
        {r.week.avgFiber != null && tile('Fiber', `${r.week.avgFiber}g`, 'per day, meals that list it')}
        {r.week.avgSodium != null && tile('Sodium', `${r.week.avgSodium.toLocaleString()}mg`, 'per day, meals that list it')}
      </div>
      {r.topFoods.length > 0 && (
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 10, lineHeight: 1.5 }}>
          <b style={{ color: 'var(--text-primary)' }}>Most logged:</b> {r.topFoods.map(f => `${f.name} (${f.count})`).join(', ')}
        </p>
      )}
    </Card>
  )
}
