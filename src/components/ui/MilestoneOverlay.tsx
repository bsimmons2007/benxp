import { useEffect, useRef, useState } from 'react'
import type { StrengthMilestone } from '../../lib/xp'
import { Confetti } from './Confetti'
import { useModal } from '../../hooks/useModal'
import { useIsDesktop } from '../../hooks/useMediaQuery'

interface Props {
  milestone: StrengthMilestone
  liftName:  string
  onDismiss: () => void
}

const MILESTONE_DURATION = 5200

const PLATE_FILLS = ['var(--accent)', 'color-mix(in srgb, var(--cat-cardio) 85%, var(--text-primary))', 'var(--gold)', 'color-mix(in srgb, var(--text-primary) 20%, var(--surface-0))']
const PLATE_H = [150, 120, 90, 70]

/** Barbell with N plates a side, biggest plate closest to the collar. */
function PlateBar({ perSide }: { perSide: number }) {
  const stroke = { stroke: 'var(--text-primary)', strokeWidth: 3 }
  const plates = Array.from({ length: perSide }, (_, i) => ({ h: PLATE_H[i], fill: PLATE_FILLS[i] }))
  return (
    <svg width="340" height="200" viewBox="0 0 340 200" aria-hidden="true" style={{ maxWidth: '100%' }}>
      <rect x="10" y="94" width="320" height="12" rx="6" fill="color-mix(in srgb, var(--text-primary) 28%, var(--surface-0))" {...stroke} />
      {plates.map((p, i) => <rect key={`l${i}`} x={60 + i * 26} y={100 - p.h / 2} width="22" height={p.h} rx="5" fill={p.fill} {...stroke} />)}
      {plates.map((p, i) => <rect key={`r${i}`} x={258 - i * 26} y={100 - p.h / 2} width="22" height={p.h} rx="5" fill={p.fill} {...stroke} />)}
    </svg>
  )
}

export function MilestoneOverlay({ milestone, liftName, onDismiss }: Props) {
  const isReps = /-ups?/i.test(milestone.desc)
  const [visible,      setVisible]      = useState(false)
  const [showConfetti, setShowConfetti] = useState(true)
  const dialogRef      = useRef<HTMLDivElement>(null)
  const desktop        = useIsDesktop()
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

  if (desktop) {
    const plates = Math.min(6, Math.max(1, Math.round((milestone.threshold - 45) / 90)))
    return (
      <>
        {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}
        <div
          onClick={dismiss}
          className="dx-ovl"
          style={{
            position: 'fixed', inset: 0, zIndex: 'var(--z-modal)', background: 'var(--overlay)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'opacity 0.3s ease', opacity: visible ? 1 : 0,
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Strength milestone reached"
            onClick={e => e.stopPropagation()}
            style={{
              outline: 'none', width: 480, maxWidth: 'calc(100vw - 48px)', boxSizing: 'border-box', background: 'var(--surface-0)',
              border: '1px solid var(--border-default)', borderRadius: 28, padding: 28, boxShadow: '0 24px 70px rgba(0,0,0,0.35)', textAlign: 'center',
            }}
          >
            <div className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.16em', color: 'var(--text-secondary)' }}>MILESTONE</div>
            <div aria-hidden="true" style={{ margin: '14px 0', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 60, height: 8, background: 'var(--text-primary)' }} />
              {Array.from({ length: plates }).map((_, i) => (
                <span
                  key={i}
                  style={{
                    width: 18, height: i === plates - 1 ? 90 : 60, borderRadius: 3,
                    background: i === plates - 1 ? 'var(--accent)' : 'var(--border-strong)',
                  }}
                />
              ))}
            </div>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 44, lineHeight: 1, letterSpacing: '-0.03em' }}>{milestone.name}.</div>
            <div style={{ fontSize: 15, fontWeight: 500, color: 'var(--text-secondary)', margin: '8px 0 18px' }}>
              {liftName} {milestone.threshold}{isReps ? ' reps' : ' lb est. max'} is a real number.
            </div>
            <button
              type="button"
              onClick={e => { e.stopPropagation(); dismiss() }}
              style={{ width: '100%', height: 52, borderRadius: 26, border: 0, background: 'var(--accent)', color: 'var(--color-ink)', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}
            >
              Nice
            </button>
          </div>
        </div>
      </>
    )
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
        <p className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.2em', color: 'color-mix(in srgb, var(--accent) 78%, var(--text-primary))' }}>
          MILESTONE
        </p>
        <div style={{ marginTop: 14, animation: 'bossTrophyIn 0.65s cubic-bezier(0.34,1.56,0.64,1) 0.15s both' }}>
          <PlateBar perSide={Math.min(4, Math.max(1, Math.round((milestone.threshold - 45) / 90)))} />
        </div>
        <p style={{ fontSize: 96, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.05em', color: 'var(--text-primary)', marginTop: 10 }}>
          {milestone.threshold}<span style={{ fontSize: 26 }}>{isReps ? ' reps' : ' lb'}</span>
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
