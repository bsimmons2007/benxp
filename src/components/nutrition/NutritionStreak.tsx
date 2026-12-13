import { useMemo } from 'react'
import { FlameIcon } from '../ui/Icon'
import { nutritionStreak } from '../../lib/nutritionStreak'

export function NutritionStreak({ dates, todayStr }: { dates: string[]; todayStr: string }) {
  const { days, loggedToday } = useMemo(() => nutritionStreak(dates, todayStr), [dates, todayStr])
  if (days === 0) return null
  return (
    <div className="flex items-center gap-2 mb-3" style={{ color: 'var(--text-secondary)' }}>
      <FlameIcon size={16} style={{ color: 'var(--accent)' }} />
      <span className="font-mono text-sm" style={{ color: 'var(--text-primary)' }}>{days}</span>
      <span className="text-sm">
        {days === 1 ? 'day' : 'days'} of meals logged{loggedToday ? '' : ' - log one today to keep it'}
      </span>
    </div>
  )
}
