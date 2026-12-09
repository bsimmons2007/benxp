import { useEffect, useRef, useState } from 'react'
import '../overlays/desktopOverlays.css'
import { useStore } from '../../store/useStore'
import { getLevelTitle } from '../../lib/xp'
import { playLevelUp } from '../../lib/sounds'
import { Confetti } from './Confetti'
import { useModal } from '../../hooks/useModal'
import { animateLevelUpOverlay } from '../../lib/animations'

export function LevelUpOverlay() {
  const levelUpPending = useStore(s => s.levelUpPending)
  const dismissLevelUp = useStore(s => s.dismissLevelUp)
  const [dismissing,   setDismissing]   = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)

  const dialogRef    = useRef<HTMLDivElement>(null)
  const ringRef      = useRef<HTMLDivElement>(null)
  const levelNumRef  = useRef<HTMLSpanElement>(null)
  const labelRef     = useRef<HTMLParagraphElement>(null)
  const titleRef     = useRef<HTMLParagraphElement>(null)
  const hintRef      = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (!levelUpPending) return
    setDismissing(false)
    setShowConfetti(true)
    playLevelUp()

    requestAnimationFrame(() => {
      if (
        ringRef.current && levelNumRef.current &&
        labelRef.current && titleRef.current && hintRef.current
      ) {
        animateLevelUpOverlay({
          ring:     ringRef.current,
          levelNum: levelNumRef.current,
          label:    labelRef.current,
          title:    titleRef.current,
          hint:     hintRef.current,
        })
      }
    })

    const t = setTimeout(handleDismiss, 4800)
    return () => clearTimeout(t)
  }, [levelUpPending]) // eslint-disable-line react-hooks/exhaustive-deps

  useModal(!!levelUpPending, dialogRef, () => handleDismiss(), { history: false })

  if (!levelUpPending) return null

  const title = getLevelTitle(levelUpPending)
  const nextLevel = (Math.floor(levelUpPending / 5) + 1) * 5
  const nextTitle = getLevelTitle(nextLevel)
  const hasNext   = nextTitle !== title

  function handleDismiss() {
    setDismissing(true)
    setTimeout(dismissLevelUp, 260)
  }

  return (
    <>
      {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Level ${levelUpPending} reached`}
        onClick={handleDismiss}
        className="level-up-bg dx-ovl"
        style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: 'var(--surface-0)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          textAlign: 'center', padding: '0 24px',
          cursor: 'pointer',
          opacity:   dismissing ? 0 : 1,
          transform: dismissing ? 'scale(1.03)' : 'scale(1)',
          transition: 'opacity 0.26s ease, transform 0.26s ease',
        }}
      >
        <div className="dx-ovl-card">
        <p
          ref={labelRef}
          className="font-mono"
          style={{ fontSize: 13, fontWeight: 600, letterSpacing: '0.2em', color: 'var(--text-secondary)', opacity: 0 }}
        >
          LEVEL UP
        </p>

        <div ref={ringRef} style={{ opacity: 0 }}>
          <span
            ref={levelNumRef}
            style={{
              display: 'block', fontSize: 190, fontWeight: 700, lineHeight: 0.9,
              letterSpacing: '-0.06em', color: 'var(--accent)', opacity: 0,
            }}
          >
            {levelUpPending}
          </span>
        </div>

        <p
          ref={titleRef}
          style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', marginTop: 8, opacity: 0 }}
        >
          {title}
        </p>

        <p
          ref={hintRef}
          className="font-mono"
          style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)', marginTop: 6, opacity: 0 }}
        >
          {hasNext ? `Next title at level ${nextLevel}, ${nextTitle}` : 'Tap to continue'}
        </p>

        <div className="dx-cta" style={{ position: 'absolute', left: 24, right: 24, bottom: 'calc(48px + env(safe-area-inset-bottom))', maxWidth: 420, margin: '0 auto' }}>
          <button
            type="button"
            onClick={handleDismiss}
            style={{
              width: '100%', height: 56, borderRadius: 28, border: 'none',
              background: 'var(--accent)', color: 'var(--text-primary)',
              fontSize: 15, fontWeight: 700, cursor: 'pointer',
            }}
          >
            Keep going
          </button>
        </div>
        </div>
      </div>
    </>
  )
}
