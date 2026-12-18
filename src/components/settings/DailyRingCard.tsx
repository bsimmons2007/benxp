import { useState } from 'react'
import { getPref, setPref } from '../../lib/prefs'
import { loadRingSegments, getFuelMeals, RING_SEGMENTS, type RingSegment } from '../../lib/dailyRing'
import { LedgerCard, SegButton, MONO_LABEL } from './ledgerParts'

export function DailyRingCard() {
  const [ringSegs, setRingSegs] = useState<RingSegment[]>(loadRingSegments)
  const [meals, setMeals] = useState<number>(getFuelMeals)
  const [calm, setCalm] = useState<boolean>(() => getPref<boolean>('ringCalm', false))

  return (
    <LedgerCard>
      <div style={{ padding: '14px 0 16px' }}>
        <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>Daily ring goals</p>
        <p className="font-mono" style={{ ...MONO_LABEL, textTransform: 'none', letterSpacing: '0.02em', fontWeight: 500, margin: '2px 0 10px' }}>
          The ring closes when every selected goal is done. Turn off Move on a no-workout stretch, or add Meals (a set number of meals logged).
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
                {seg === 'fuel' ? 'meals' : seg}
              </SegButton>
            )
          })}
        </div>
        {ringSegs.includes('fuel') && (
          <>
            <p className="font-mono" style={{ ...MONO_LABEL, textTransform: 'none', letterSpacing: '0.02em', fontWeight: 500, margin: '14px 0 8px' }}>
              Meals needed to fill the Meals goal.
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              {[2, 3, 4].map(n => (
                <SegButton key={n} on={meals === n} onClick={() => { setMeals(n); setPref('ringMeals', n) }}>{n} meals</SegButton>
              ))}
            </div>
          </>
        )}
        <p className="font-mono" style={{ ...MONO_LABEL, textTransform: 'none', letterSpacing: '0.02em', fontWeight: 500, margin: '14px 0 8px' }}>
          Calm mode hides the bonus XP text and the confetti on the ring.
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <SegButton on={!calm} onClick={() => { setCalm(false); setPref('ringCalm', false) }}>Show XP</SegButton>
          <SegButton on={calm} onClick={() => { setCalm(true); setPref('ringCalm', true) }}>Calm</SegButton>
        </div>
      </div>
    </LedgerCard>
  )
}
