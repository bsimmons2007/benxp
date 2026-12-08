import { useEffect, useRef, useState } from 'react'
import '../overlays/desktopOverlays.css'
import { playXPGain, playPR } from '../../lib/sounds'
import { buzz } from '../../lib/feedback'
import { XPCoins } from './XPCoins'
import { PlusIcon, TrophyIcon } from './Icon'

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
    if (cue === 'pr') { playPR(); buzz('pr') }
    else if (cue === 'xp') { playXPGain(); buzz('log') }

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
  const isPR = (kind ?? (message.includes('PR') ? 'pr' : 'xp')) === 'pr'

  return (
    <>
      {xpAmount > 0 && <XPCoins xp={xpAmount} />}
    <div
      role="status"
      aria-live="polite"
      className="dx-toast fixed left-1/2 z-50 overflow-hidden rounded-xl shadow-xl transition-all duration-280"
      style={{
        zIndex: 400,
        bottom: 'calc(140px + env(safe-area-inset-bottom))',
        transform: `translateX(-50%) translateY(${vis ? 0 : 12}px)`,
        opacity: vis ? 1 : 0,
        background: 'var(--text-primary)',
        color: 'var(--surface-0)',
        borderRadius: 16,
        boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
        minWidth: 240,
        maxWidth: 'calc(100vw - 40px)',
      }}
    >
      {/* Message row */}
      <div className="flex items-center gap-3 px-4 py-3">
        <span style={{ width: 34, height: 34, borderRadius: 10, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: isPR ? 'var(--gold)' : 'var(--accent)', color: isPR ? 'var(--text-primary)' : 'var(--surface-0)' }}>
          {isPR ? <TrophyIcon size={18} /> : <PlusIcon size={18} />}
        </span>
        <span className="flex-1 font-bold text-sm leading-tight">{message}</span>

        {onUndo && (
          <button
            onClick={handleUndo}
            className="shrink-0 px-3 rounded-lg text-xs font-bold font-mono tracking-wide transition-opacity"
            style={{ minHeight: 44, minWidth: 56, background: 'transparent', color: 'var(--gold)' }}
          >
            UNDO
          </button>
        )}
      </div>

      {/* Countdown drain bar */}
      <div style={{ height: 3, background: 'color-mix(in srgb, var(--surface-0) 15%, transparent)' }}>
        <div
          style={{
            height: '100%',
            background: 'color-mix(in srgb, var(--surface-0) 40%, transparent)',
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
