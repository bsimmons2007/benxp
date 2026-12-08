import { useState } from 'react'
import { setPref } from '../../lib/prefs'
import { loadRingSegments, RING_SEGMENTS, type RingSegment } from '../../lib/dailyRing'
import { LedgerCard, SegButton, MONO_LABEL } from './ledgerParts'

export function DailyRingCard() {
  const [ringSegs, setRingSegs] = useState<RingSegment[]>(loadRingSegments)

  return (
    <LedgerCard>
      <div style={{ padding: '14px 0 16px' }}>
        <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>Daily ring goals</p>
        <p className="font-mono" style={{ ...MONO_LABEL, textTransform: 'none', letterSpacing: '0.02em', fontWeight: 500, margin: '2px 0 10px' }}>
          The ring closes when every selected goal is done.
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          {RING_SEGMENTS.map(seg => {
            const on = ringSegs.includes(seg)
            return (
              <SegButton
                key={seg}
                on={on}
                onClick={() => {
                  const next = on ? ringSegs.filter(x => x !== seg) : [...ringSegs, seg]
                  if (next.length === 0) return
                  setRingSegs(next)
                  setPref('ringSegments', next)
                }}
              >
                {seg}
              </SegButton>
            )
          })}
        </div>
      </div>
    </LedgerCard>
  )
}
