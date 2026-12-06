import { useState, type ReactNode } from 'react'
import { Card } from '../ui/Card'
import { DumbbellIcon, TrophyIcon, BookIcon, SkateIcon, RunIcon, GamepadIcon, MoonIcon, RulerIcon, TargetIcon, SwordIcon, CalendarIcon, ActivityIcon } from '../ui/Icon'
import { XP_RATES } from '../../lib/xp'
import { Chevron } from './SettingsParts'

const C = 'var(--text-muted)'
const XP_BREAKDOWN: { label: string; icon: ReactNode; xp: string }[] = [
  { label: 'Per set logged',        icon: <DumbbellIcon  size={14} color={C} />, xp: `${XP_RATES.per_set} XP` },
  { label: 'Per workout day',       icon: <CalendarIcon  size={14} color={C} />, xp: `${XP_RATES.workout_day} XP` },
  { label: 'New personal record',   icon: <TrophyIcon    size={14} color={C} />, xp: `${XP_RATES.new_pr} XP` },
  { label: 'Book finished',         icon: <BookIcon      size={14} color={C} />, xp: `${XP_RATES.book_finished} XP` },
  { label: 'Per mile skated',       icon: <SkateIcon     size={14} color={C} />, xp: `${XP_RATES.skate_per_mile} XP` },
  { label: 'Per mile cardio',       icon: <RunIcon       size={14} color={C} />, xp: `${XP_RATES.cardio_per_mile} XP` },
  { label: 'Fortnite win',          icon: <GamepadIcon   size={14} color={C} />, xp: `${XP_RATES.fortnite_win} XP` },
  { label: 'Sleep logged',          icon: <MoonIcon      size={14} color={C} />, xp: `${XP_RATES.sleep_log} XP` },
  { label: 'Good sleep (7+ hrs)',   icon: <ActivityIcon  size={14} color={C} />, xp: `+${XP_RATES.sleep_quality_bonus} XP bonus` },
  { label: 'Mood check-in',         icon: <ActivityIcon  size={14} color={C} />, xp: `${XP_RATES.mood_log} XP` },
  { label: 'Body measurement',      icon: <RulerIcon     size={14} color={C} />, xp: `${XP_RATES.measurement_log} XP` },
  { label: 'Challenge completed',   icon: <SwordIcon     size={14} color={C} />, xp: 'Variable' },
  { label: 'Goal completed',        icon: <TargetIcon    size={14} color={C} />, xp: 'Variable' },
]

export function XpRatesCard() {
  const [xpOpen, setXpOpen] = useState(false)

  return (
    <Card className="mb-2">
      <button onClick={() => setXpOpen(o => !o)} className="w-full flex items-center justify-between py-2">
        <div className="flex items-center gap-3">
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><ActivityIcon size={18} color="var(--text-secondary)" /></span>
          <div className="text-left">
            <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>XP Rates</p>
            <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>How XP is earned per activity</p>
          </div>
        </div>
        <Chevron open={xpOpen} />
      </button>
      {xpOpen && (
        <div className="pb-1 pop-in">
          {XP_BREAKDOWN.map(r => (
            <div key={r.label} className="flex items-center justify-between py-2" style={{ borderTop: '1px solid var(--border-faint)' }}>
              <div className="flex items-center gap-2">
                <span>{r.icon}</span>
                <span className="text-sm" style={{ color: 'var(--text-muted)' }}>{r.label}</span>
              </div>
              <span className="font-bold" style={{ color: 'var(--accent)', fontSize: 13 }}>{r.xp}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
