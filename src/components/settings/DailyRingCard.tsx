import { useState } from 'react'
import { Card } from '../ui/Card'
import { setPref } from '../../lib/prefs'
import { loadRingSegments, RING_SEGMENTS, type RingSegment } from '../../lib/dailyRing'

export function DailyRingCard() {
  const [ringSegs, setRingSegs] = useState<RingSegment[]>(loadRingSegments)

  return (
    <Card className="mb-2">
      <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Daily ring goals</p>
      <p className="text-xs" style={{ color: 'var(--text-muted)', marginBottom: 8 }}>The ring closes when every selected goal is done.</p>
      <div className="flex gap-2">
        {RING_SEGMENTS.map(seg => {
          const on = ringSegs.includes(seg)
          return (
            <button
              key={seg}
              type="button"
              aria-pressed={on}
              onClick={() => {
                const next = on ? ringSegs.filter(x => x !== seg) : [...ringSegs, seg]
                if (next.length === 0) return
                setRingSegs(next)
                setPref('ringSegments', next)
              }}
              className="flex-1 text-xs font-semibold"
              style={{
                padding: '11px 0', borderRadius: 8, cursor: 'pointer', textTransform: 'capitalize',
                background: on ? 'var(--accent-subtle)' : 'var(--input-bg)',
                border: `1px solid ${on ? 'var(--accent)' : 'var(--border-default)'}`,
                color: on ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              {seg}
            </button>
          )
        })}
      </div>
    </Card>
  )
}
