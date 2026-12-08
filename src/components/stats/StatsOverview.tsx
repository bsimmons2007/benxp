import { useState } from 'react'
import { useStats } from '../../hooks/useStats'
import { useStrengthSnapshot } from '../StrengthTab'
import { getPref, setPref } from '../../lib/prefs'
import { CheckIcon, PlusIcon } from '../ui/Icon'
import { toneAt, MONO_LABEL, BIG_NUM } from '../stats-pages/ledger'
import { XPDashboard } from './XPDashboard'
import { WeekRecap } from './WeekRecap'
import { STAT_DEFS, DEFAULT_STAT_PICKS, useTrends, makeCardProps, type StatId } from './statWidgets'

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
      <div>
        <h2 style={{ fontFamily: 'var(--font-sans)', fontSize: 'clamp(40px, 11vw, 54px)', fontWeight: 700, lineHeight: 1, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
          Stats<span style={{ color: 'var(--accent)' }}>.</span>
        </h2>
      </div>
      <XPDashboard />
      <div className="md:hidden"><WeekRecap /></div>
      <div>
        <h3 style={{ fontFamily: 'var(--font-sans)', fontSize: 'clamp(30px, 9vw, 44px)', fontWeight: 700, lineHeight: 1, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
          Pin up to six<span style={{ color: 'var(--accent)' }}>.</span>
        </h3>
        <p className="font-mono" style={{ ...MONO_LABEL, fontSize: 13, letterSpacing: 0, color: 'var(--text-secondary)', marginTop: 6 }}>
          {picks.length} PINNED / {MAX_PINS} MAX
        </p>
      </div>
      {sections.map(section => (
        <div key={section}>
          <p className="section-label" style={{ marginBottom: 8 }}>{section}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {STAT_DEFS.filter(d => d.section === section).map(d => {
              const props = makeCardProps(d.id, stats, trends, sq)
              const pinned = picks.includes(d.id)
              const full = !pinned && picks.length >= MAX_PINS
              const tone = toneAt(Math.max(0, STAT_DEFS.findIndex(x => x.id === d.id)))
              const fg = pinned ? tone.fg : 'var(--text-primary)'
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggle(d.id)}
                  disabled={full}
                  aria-pressed={pinned}
                  aria-label={pinned ? `Unpin ${props.label} from Home` : `Pin ${props.label} to Home`}
                  className="flex items-center gap-3 text-left"
                  style={{
                    minHeight: 64, padding: '12px 14px', borderRadius: 18, cursor: full ? 'default' : 'pointer',
                    background: pinned ? tone.bg : 'var(--surface-1)', color: fg,
                    border: pinned ? 'none' : '1px solid var(--border-default)',
                    opacity: full ? 0.45 : 1,
                  }}
                >
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="font-mono block" style={{ ...MONO_LABEL, fontSize: 11, opacity: pinned ? 0.8 : 1, color: pinned ? fg : 'var(--text-secondary)' }}>{props.label}</span>
                    <span className="block" style={{ ...BIG_NUM, fontSize: 30, lineHeight: 1.1, marginTop: 2 }}>
                      {props.value}
                      {'unit' in props && props.unit && <span className="font-mono" style={{ fontSize: 13, fontWeight: 500, letterSpacing: 0, marginLeft: 4 }}>{props.unit}</span>}
                    </span>
                  </span>
                  {pinned ? <CheckIcon size={24} color={fg} /> : <PlusIcon size={24} color={fg} />}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
