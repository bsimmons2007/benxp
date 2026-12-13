import { Card } from '../ui/Card'
import { ProgressBar } from '../ui/ProgressBar'
import { proteinProgress } from '../../lib/savedMeals'

interface Props {
  protein: number
  calories: number
  proteinTarget: number | null
  calorieTarget: number | null
}

const SIZE = 168
const STROKE = 14

export function ProteinHero({ protein, calories, proteinTarget, calorieTarget }: Props) {
  const prog = proteinProgress(protein, proteinTarget)
  const r = (SIZE - STROKE) / 2
  const circ = 2 * Math.PI * r
  const color = prog?.met ? 'var(--green)' : 'var(--accent)'
  const p = Math.round(protein)

  return (
    <Card className="mb-4">
      <p className="font-mono mb-3" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Protein first</p>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ position: 'relative', width: SIZE, height: SIZE }} role="img"
          aria-label={prog ? `Protein ${p} of ${proteinTarget} grams` : `Protein ${p} grams today`}>
          <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ transform: 'rotate(-90deg)' }}>
            <circle cx={SIZE / 2} cy={SIZE / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={STROKE} />
            {prog && prog.frac > 0 && (
              <circle cx={SIZE / 2} cy={SIZE / 2} r={r} fill="none" stroke={color} strokeWidth={STROKE} strokeLinecap="round"
                strokeDasharray={circ} strokeDashoffset={circ * (1 - prog.frac)} style={{ transition: 'stroke-dashoffset 0.6s ease' }} />
            )}
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <span className="font-mono" style={{ fontSize: 38, fontWeight: 700, lineHeight: 1, color: 'var(--text-primary)' }}>{p}<span style={{ fontSize: 16, fontWeight: 500 }}>g</span></span>
            <span className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
              {prog ? `of ${proteinTarget}g` : 'protein today'}
            </span>
          </div>
        </div>
        {prog && (
          <p className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
            {prog.met ? 'Protein target hit' : `${Math.max(0, Math.round((proteinTarget ?? 0) - protein))}g to go`}
          </p>
        )}
      </div>
      <div style={{ marginTop: 14 }}>
        <div className="flex items-baseline justify-between mb-1">
          <span className="font-mono" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-secondary)' }}>Calories</span>
          <span className="font-mono" style={{ fontSize: 13, color: 'var(--text-primary)' }}>
            {Math.round(calories).toLocaleString()}{calorieTarget ? <span style={{ color: 'var(--text-secondary)' }}> / {calorieTarget.toLocaleString()}</span> : null}
          </span>
        </div>
        {calorieTarget ? <ProgressBar value={calorieTarget > 0 ? calories / calorieTarget : 0} height={6} color="var(--chart-alt)" /> : null}
      </div>
    </Card>
  )
}
