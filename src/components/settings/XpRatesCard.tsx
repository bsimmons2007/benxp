import { useState } from 'react'
import { usePanelForced } from './panelContext'
import { XP_RATES } from '../../lib/xp'
import { LedgerCard, CardHead, MONO_LABEL } from './ledgerParts'

const XP_BREAKDOWN: { label: string; xp: string }[] = [
  { label: 'Gym set',             xp: `${XP_RATES.per_set}` },
  { label: 'Workout day',         xp: `${XP_RATES.workout_day}` },
  { label: 'New PR',              xp: `${XP_RATES.new_pr}` },
  { label: 'Book finished',       xp: `${XP_RATES.book_finished}` },
  { label: 'Skate mile',          xp: `${XP_RATES.skate_per_mile}` },
  { label: 'Cardio mile',         xp: `${XP_RATES.cardio_per_mile}` },
  { label: 'Fortnite win',        xp: `${XP_RATES.fortnite_win}` },
  { label: 'Sleep logged',        xp: `${XP_RATES.sleep_log}` },
  { label: 'Good sleep (7+ hrs)', xp: `+${XP_RATES.sleep_quality_bonus}` },
  { label: 'Mood check-in',       xp: `${XP_RATES.mood_log}` },
  { label: 'Body measurement',    xp: `${XP_RATES.measurement_log}` },
  { label: 'Challenge completed', xp: 'Varies' },
  { label: 'Goal completed',      xp: 'Varies' },
]

export function XpRatesCard() {
  const forced = usePanelForced()
  const [xpOpenLocal, setXpOpen] = useState(false)
  const xpOpen = forced || xpOpenLocal

  return (
    <LedgerCard>
      <CardHead title="XP rates" sub="Retroactive" open={xpOpen} onClick={() => setXpOpen(o => !o)} last={false} />
      {xpOpen && (
        <div className="pop-in" style={{ paddingBottom: 8 }}>
          <p style={{ fontSize: 13, lineHeight: 1.4, color: 'var(--text-secondary)', margin: '12px 0 6px' }}>
            XP is recalculated from your logs, so a rate change rewrites every past log and your level.
          </p>
          {XP_BREAKDOWN.map((r, i) => (
            <div key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, borderTop: '1px solid var(--border-default)', borderBottom: i === XP_BREAKDOWN.length - 1 ? 'none' : undefined }}>
              <span style={{ flex: 1, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{r.label}</span>
              <span className="font-mono" style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{r.xp}</span>
              <span className="font-mono" style={{ ...MONO_LABEL, fontSize: 10 }}>XP</span>
            </div>
          ))}
        </div>
      )}
    </LedgerCard>
  )
}
