import { useEffect, useRef, useState } from 'react'
import type { StrengthMilestone } from '../../lib/xp'
import { TrophyIcon } from './Icon'
import { Confetti } from './Confetti'
import { useModal } from '../../hooks/useModal'

interface Props {
  milestone: StrengthMilestone
  liftName:  string
  onDismiss: () => void
}

const MILESTONE_DURATION = 5200

export function MilestoneOverlay({ milestone, liftName, onDismiss }: Props) {
  const [visible,      setVisible]      = useState(false)
  const [showConfetti, setShowConfetti] = useState(true)
  const dialogRef      = useRef<HTMLDivElement>(null)
  useModal(true, dialogRef, () => dismiss(), { history: false })

  useEffect(() => {
    const t1 = setTimeout(() => setVisible(true), 30)
    const t2 = setTimeout(() => {
      setVisible(false)
      setTimeout(onDismiss, 380)
    }, MILESTONE_DURATION)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [onDismiss])

  function dismiss() {
    setVisible(false)
    setTimeout(onDismiss, 320)
  }

  return (
    <>
      {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Strength milestone reached"
        onClick={dismiss}
        className="dx-ovl"
        style={{
          outline: 'none',
          position: 'fixed', inset: 0, zIndex: 'var(--z-modal)',
          background: 'var(--surface-0)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          textAlign: 'center', padding: '0 24px',
          transition: 'opacity 0.35s ease',
          opacity: visible ? 1 : 0,
        }}
      >
        <div className="dx-ovl-card" style={{ textAlign: 'center' }}>
        <p className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.2em', color: 'var(--text-secondary)' }}>
          MILESTONE
        </p>
        <div style={{
          marginTop: 14, width: 72, height: 72, borderRadius: 36, background: 'var(--gold)',
          border: '3px solid var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          animation: 'bossTrophyIn 0.65s cubic-bezier(0.34,1.56,0.64,1) 0.15s both',
        }}>
          <TrophyIcon size={34} color="var(--text-primary)" />
        </div>
        <p className="font-mono" style={{ fontSize: 96, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.05em', color: 'var(--text-primary)', marginTop: 10 }}>
          {milestone.threshold}<span style={{ fontSize: 26 }}> lb</span>
        </p>
        <p style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.15 }}>
          {milestone.name}
        </p>
        <p style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)', marginTop: 6, maxWidth: 300, lineHeight: 1.4 }}>
          {liftName}. {milestone.desc}
        </p>

        <div className="dx-cta" style={{ position: 'absolute', left: 24, right: 24, bottom: 'calc(48px + env(safe-area-inset-bottom))', maxWidth: 420, margin: '0 auto' }}>
          <button
            type="button"
            onClick={e => { e.stopPropagation(); dismiss() }}
            style={{
              width: '100%', height: 56, borderRadius: 28, border: 'none',
              background: 'var(--gold)', color: 'var(--text-primary)',
              fontSize: 15, fontWeight: 700, cursor: 'pointer',
            }}
          >
            Hell yes
          </button>
        </div>
        </div>
      </div>
    </>
  )
}
