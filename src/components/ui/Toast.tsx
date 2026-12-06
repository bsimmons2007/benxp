import { useEffect, useRef, useState } from 'react'
import { playXPGain, playPR } from '../../lib/sounds'
import { XPCoins } from './XPCoins'

interface ToastProps {
  message:   string
  onDone:    () => void
  onUndo?:   () => void
  kind?:     'xp' | 'pr' | 'silent'   // sound cue; default sniffs the message
  duration?: number        // ms before auto-dismiss (default 2800, or 6000 with undo)
}

export function Toast({ message, onDone, onUndo, duration, kind }: ToastProps) {
  const ms      = duration ?? (onUndo ? 6000 : 2800)
  // Freeze ms at mount so the drain bar animation never resets mid-life
  const msRef   = useRef(ms)
  const [vis, setVis] = useState(true)
  const timerRef      = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Callers pass inline callbacks; keep the latest in a ref so re-renders never restart the timer.
  const onDoneRef      = useRef(onDone)
  onDoneRef.current   = onDone

  useEffect(() => {
    const cue = kind ?? (message.includes('PR') ? 'pr' : message.includes('XP') ? 'xp' : 'silent')
    if (cue === 'pr') playPR()
    else if (cue === 'xp') playXPGain()

    timerRef.current = setTimeout(() => {
      setVis(false)
      setTimeout(() => onDoneRef.current(), 280)
    }, ms)

    return () => { if (timerRef.current) clearTimeout(timerRef.current) }
  }, [ms])   // eslint-disable-line react-hooks/exhaustive-deps

  function handleUndo() {
    if (timerRef.current) clearTimeout(timerRef.current)
    setVis(false)
    setTimeout(() => { onUndo?.(); onDoneRef.current() }, 50)
  }

  const xpMatch = message.match(/\+(\d+)\s*XP/i)
  const xpAmount = xpMatch ? parseInt(xpMatch[1]) : 0

  return (
    <>
      {xpAmount > 0 && <XPCoins xp={xpAmount} />}
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 z-50 overflow-hidden rounded-xl shadow-xl transition-all duration-280"
      style={{
        bottom: 'calc(140px + env(safe-area-inset-bottom))',
        transform: `translateX(-50%) translateY(${vis ? 0 : 12}px)`,
        opacity: vis ? 1 : 0,
        background: 'var(--accent)',
        color: 'var(--base-bg)',
        minWidth: 220,
        maxWidth: 'calc(100vw - 40px)',
      }}
    >
      {/* Message row */}
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="flex-1 font-semibold text-sm leading-tight">{message}</span>

        {onUndo && (
          <button
            onClick={handleUndo}
            className="shrink-0 px-4 rounded-lg text-xs font-bold transition-opacity"
            style={{ minHeight: 44, minWidth: 56, background: 'rgba(0,0,0,0.2)', color: 'inherit' }}
          >
            Undo
          </button>
        )}
      </div>

      {/* Countdown drain bar */}
      <div style={{ height: 3, background: 'rgba(0,0,0,0.15)' }}>
        <div
          style={{
            height: '100%',
            background: 'rgba(0,0,0,0.3)',
            animationName: 'toastDrain',
            animationDuration: `${msRef.current}ms`,
            animationTimingFunction: 'linear',
            animationFillMode: 'forwards',
          }}
        />
      </div>
    </div>
    </>
  )
}
