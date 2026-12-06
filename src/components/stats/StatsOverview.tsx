import { useState } from 'react'
import { useStats } from '../../hooks/useStats'
import { useStrengthSnapshot } from '../StrengthTab'
import { getPref, setPref } from '../../lib/prefs'
import { StarIcon } from '../ui/Icon'
import { WeekRecap } from './WeekRecap'
import { StatWidget, STAT_DEFS, DEFAULT_STAT_PICKS, useTrends, makeCardProps, type StatId } from './statWidgets'

const MAX_PINS = 6

export function StatsOverview() {
  const { stats } = useStats()
  const trends = useTrends()
  const { sq } = useStrengthSnapshot()
  const [picks, setPicks] = useState<StatId[]>(() => {
    const saved = getPref<StatId[] | null>('homeStatPicks', null)
    return Array.isArray(saved) ? saved : (DEFAULT_STAT_PICKS as StatId[])
  })

  function toggle(id: StatId) {
    const next = picks.includes(id)
      ? picks.filter(p => p !== id)
      : picks.length < MAX_PINS ? [...picks, id] : picks
    if (next === picks) return
    setPicks(next)
    setPref('homeStatPicks', next)
  }

  const sections = Array.from(new Set(STAT_DEFS.map(d => d.section)))

  return (
    <div className="flex flex-col gap-6">
      <WeekRecap />
      <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
        Every number in one place. Tap the star to pin up to {MAX_PINS} on Home
        <span className="font-mono"> ({picks.length}/{MAX_PINS})</span>.
      </p>
      {sections.map(section => (
        <div key={section}>
          <p className="section-label" style={{ marginBottom: 8 }}>{section}</p>
          <div className="grid grid-cols-2 gap-2">
            {STAT_DEFS.filter(d => d.section === section).map(d => {
              const pinned = picks.includes(d.id)
              const full = !pinned && picks.length >= MAX_PINS
              return (
                <div key={d.id} style={{ position: 'relative' }}>
                  <StatWidget {...makeCardProps(d.id, stats, trends, sq)} />
                  <button
                    type="button"
                    onClick={() => toggle(d.id)}
                    disabled={full}
                    aria-pressed={pinned}
                    aria-label={pinned ? `Unpin ${d.label} from Home` : `Pin ${d.label} to Home`}
                    style={{
                      position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 8,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: 'transparent', border: 'none', cursor: full ? 'default' : 'pointer',
                      opacity: full ? 0.3 : 1,
                    }}
                  >
                    <StarIcon size={15} color={pinned ? 'var(--gold)' : 'var(--text-disabled)'} style={pinned ? { fill: 'var(--gold)' } : undefined} />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
