import { useState } from 'react'
import { useStats } from '../../hooks/useStats'
import { useStrengthSnapshot } from '../StrengthTab'
import { getPref, setPref } from '../../lib/prefs'
import { StarIcon } from '../ui/Icon'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { MONO_LABEL } from '../stats-pages/ledger'
import { XPDashboard } from './XPDashboard'
import { WeekRecap } from './WeekRecap'
import { STAT_DEFS, DEFAULT_STAT_PICKS, useTrends, makeCardProps, type StatId } from './statWidgets'

const MAX_PINS = 6

export function StatsOverview() {
  const { stats } = useStats()
  const trends = useTrends()
  const { sq } = useStrengthSnapshot()
  const desktop = useIsDesktop()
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
      {!desktop && (
        <div>
          <h2 style={{ fontFamily: 'var(--font-sans)', fontSize: 'clamp(40px, 11vw, 54px)', fontWeight: 700, lineHeight: 1, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
            Stats<span style={{ color: 'var(--accent)' }}>.</span>
          </h2>
        </div>
      )}
      <XPDashboard />
      <div className="md:hidden"><WeekRecap /></div>
      <div>
        <p style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>Star up to {MAX_PINS} to pin them to Home.</p>
        <p className="font-mono" style={{ ...MONO_LABEL, fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
          {picks.length} PINNED / {MAX_PINS} MAX
        </p>
      </div>
      {sections.map(section => (
        <div key={section}>
          <p className="section-label" style={{ marginBottom: 8 }}>{section}</p>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
            {STAT_DEFS.filter(d => d.section === section).map(d => {
              const props = makeCardProps(d.id, stats, trends, sq)
              const pinned = picks.includes(d.id)
              const full = !pinned && picks.length >= MAX_PINS
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggle(d.id)}
                  disabled={full}
                  aria-pressed={pinned}
                  aria-label={pinned ? `Unpin ${props.label} from Home` : `Pin ${props.label} to Home`}
                  className="text-left"
                  style={{
                    position: 'relative', minHeight: 92, padding: 12, borderRadius: 16, cursor: full ? 'default' : 'pointer',
                    background: 'var(--surface-1)', color: 'var(--text-primary)',
                    border: `1px solid ${pinned ? 'var(--accent)' : 'var(--border-default)'}`,
                    opacity: full ? 0.45 : 1,
                  }}
                >
                  <span style={{ position: 'absolute', right: 10, top: 10 }}>
                    <StarIcon size={16} color={pinned ? 'var(--accent)' : 'var(--text-secondary)'} style={pinned ? { fill: 'var(--accent)' } : undefined} />
                  </span>
                  <span className="font-mono block" style={{ ...MONO_LABEL, fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600, paddingRight: 22 }}>{props.label}</span>
                  <span className="font-mono block" style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1, marginTop: 6, color: 'var(--text-primary)' }}>
                    {props.value}
                    {'unit' in props && props.unit && <span className="font-mono" style={{ fontSize: 11, fontWeight: 500, marginLeft: 4, color: 'var(--text-secondary)' }}>{props.unit}</span>}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
