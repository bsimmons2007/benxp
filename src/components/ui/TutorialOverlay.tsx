import { useEffect, useState, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { TUTORIAL_STEPS, markTutorialDone } from '../../lib/tutorial'
import type { TutorialStep } from '../../lib/tutorial'
import { prefersReducedMotion } from '../../lib/motion'
import { useIsDesktop } from '../../hooks/useMediaQuery'

interface Rect {
  top: number
  left: number
  width: number
  height: number
}

interface TooltipPos {
  top: number
  left: number
  transform: string
}

const PAD = 10
const SCRIM = 'color-mix(in srgb, var(--text-primary) 62%, transparent)'

function getHighlightRect(target: string): Rect | null {
  const el = document.querySelector(target)
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width === 0 && r.height === 0) return null
  return {
    top:    r.top    - PAD,
    left:   r.left   - PAD,
    width:  r.width  + PAD * 2,
    height: r.height + PAD * 2,
  }
}

const TOOLTIP_W = 320

function computeTooltipPos(
  rect: Rect | null,
  position: TutorialStep['tooltipPosition'],
  tooltipH: number,
  desktop = false,
): TooltipPos {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const GAP = 16
  const halfW = TOOLTIP_W / 2

  function clampLeft(center: number): number {
    return Math.min(Math.max(halfW + 8, center), vw - halfW - 8)
  }

  if (!rect || position === 'center') {
    return {
      top:       Math.round(vh / 2 - tooltipH / 2),
      left:      Math.round(vw / 2),
      transform: 'translateX(-50%)',
    }
  }

  const centerX = rect.left + rect.width / 2

  // Desktop: the card sits beside the spotlight when there is room (board dec-DTour)
  if (desktop && rect.left + rect.width + GAP + TOOLTIP_W + 24 <= vw) {
    return {
      top:       Math.max(16, Math.min(rect.top + 30, vh - tooltipH - 16)),
      left:      rect.left + rect.width + GAP + halfW,
      transform: 'translateX(-50%)',
    }
  }

  if (position === 'above') {
    const topVal = rect.top - tooltipH - GAP
    return {
      top:       Math.max(8, topVal),
      left:      clampLeft(centerX),
      transform: 'translateX(-50%)',
    }
  }

  // below (default)
  const topVal = rect.top + rect.height + GAP
  const maxTop = vh - tooltipH - 8
  return {
    top:       Math.min(topVal, maxTop),
    left:      clampLeft(centerX),
    transform: 'translateX(-50%)',
  }
}


interface TutorialOverlayProps {
  onDone: () => void
}

export function TutorialOverlay({ onDone }: TutorialOverlayProps) {
  const navigate    = useNavigate()
  const [stepIndex, setStepIndex] = useState(0)
  const [highlightRect, setHighlightRect] = useState<Rect | null>(null)
  const tooltipRef  = useRef<HTMLDivElement>(null)
  const [tooltipH,  setTooltipH]  = useState(200)

  const step       = TUTORIAL_STEPS[stepIndex]
  const totalSteps = TUTORIAL_STEPS.length
  const isDesktop  = useIsDesktop()
  const isFirst    = stepIndex === 0
  const isLast     = stepIndex === totalSteps - 1
  const vw         = window.innerWidth

  const measure = useCallback(() => {
    const rect = step.target ? getHighlightRect(step.target) : null
    setHighlightRect(rect)
    if (tooltipRef.current) setTooltipH(tooltipRef.current.offsetHeight)
  }, [step.target])

  useEffect(() => {
    if (step.navigateTo) navigate(step.navigateTo)
    setHighlightRect(null)
    const t1 = setTimeout(measure, 120)
    const t2 = setTimeout(measure, 400)
    window.addEventListener('resize', measure)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      window.removeEventListener('resize', measure)
    }
  }, [stepIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (tooltipRef.current) setTooltipH(tooltipRef.current.offsetHeight)
  })

  // Scroll lock while tutorial is open
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  // Keyboard navigation
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape')                          onDone()
      else if (e.key === 'ArrowRight' && !isLast)      goTo(stepIndex + 1)
      else if (e.key === 'ArrowLeft'  && !isFirst)     goTo(stepIndex - 1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [stepIndex, isFirst, isLast]) // eslint-disable-line react-hooks/exhaustive-deps

  function finish() { markTutorialDone(); onDone() }
  function goTo(idx: number) { setStepIndex(idx) }

  const tooltipPos = computeTooltipPos(highlightRect, step.tooltipPosition, tooltipH, isDesktop)
  const sideCard   = isDesktop && !!highlightRect && highlightRect.left + highlightRect.width + 16 + TOOLTIP_W + 24 <= vw
  const showCaret  = !!highlightRect && step.tooltipPosition !== 'center' && !sideCard

  return (
    <div role="dialog" aria-modal="true" aria-label="App tour" style={{ position: 'fixed', inset: 0, zIndex: 9000, pointerEvents: 'all' }}>

      {/* ── Spotlight overlay ── */}
      {highlightRect ? (
        <>
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, height: Math.max(0, highlightRect.top), background: SCRIM }} />
          <div style={{ position: 'fixed', top: highlightRect.top + highlightRect.height, left: 0, right: 0, bottom: 0, background: SCRIM }} />
          <div style={{ position: 'fixed', top: highlightRect.top, left: 0, width: Math.max(0, highlightRect.left), height: highlightRect.height, background: SCRIM }} />
          <div style={{ position: 'fixed', top: highlightRect.top, left: highlightRect.left + highlightRect.width, right: 0, height: highlightRect.height, background: SCRIM }} />

          {/* Highlight border */}
          <div style={{ position: 'fixed', top: highlightRect.top, left: highlightRect.left, width: highlightRect.width, height: highlightRect.height, borderRadius: 22, boxShadow: '0 0 0 4px var(--accent)', pointerEvents: 'none', zIndex: 9002 }} />

          {/* Expanding pulse rings — skipped when user prefers reduced motion */}
          {!prefersReducedMotion() && [0, 0.6].map((delay, i) => (
            <div
              key={i}
              style={{
                position:     'fixed',
                top:          highlightRect.top    - 7,
                left:         highlightRect.left   - 7,
                width:        highlightRect.width  + 14,
                height:       highlightRect.height + 14,
                borderRadius: 27,
                border:       '2px solid var(--accent)',
                opacity:      0,
                animation:    `tutorialPulse 1.8s ease-out ${delay}s infinite`,
                pointerEvents: 'none',
                zIndex:        9001,
              }}
            />
          ))}
        </>
      ) : (
        <div style={{ position: 'fixed', inset: 0, background: SCRIM }} />
      )}

      {/* ── Tooltip wrapper (positioning only) ── */}
      <div
        ref={tooltipRef}
        style={{
          position:  'fixed',
          top:       tooltipPos.top,
          left:      tooltipPos.left,
          transform: tooltipPos.transform,
          width:     Math.min(TOOLTIP_W, vw - 24),
          zIndex:    9010,
        }}
      >
        {/* Caret — up-pointing when tooltip is below the highlight */}
        {showCaret && step.tooltipPosition === 'below' && (
          <>
            <div style={{ position: 'absolute', top: -9, left: '50%', transform: 'translateX(-50%)', width: 0, height: 0, borderLeft: '9px solid transparent', borderRight: '9px solid transparent', borderBottom: '9px solid var(--border-subtle)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', top: -8, left: '50%', transform: 'translateX(-50%)', width: 0, height: 0, borderLeft: '8px solid transparent', borderRight: '8px solid transparent', borderBottom: '8px solid var(--surface-0)', pointerEvents: 'none' }} />
          </>
        )}
        {/* Caret — down-pointing when tooltip is above the highlight */}
        {showCaret && step.tooltipPosition === 'above' && (
          <>
            <div style={{ position: 'absolute', bottom: -9, left: '50%', transform: 'translateX(-50%)', width: 0, height: 0, borderLeft: '9px solid transparent', borderRight: '9px solid transparent', borderTop: '9px solid var(--border-subtle)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', bottom: -8, left: '50%', transform: 'translateX(-50%)', width: 0, height: 0, borderLeft: '8px solid transparent', borderRight: '8px solid transparent', borderTop: '8px solid var(--surface-0)', pointerEvents: 'none' }} />
          </>
        )}

        {/* ── Animated card — re-animates on every step change ── */}
        <div
          key={stepIndex}
          style={{
            background:   isDesktop ? 'var(--surface-1)' : 'var(--surface-0)',
            border:       isDesktop ? 'none' : '1px solid var(--border-default)',
            borderRadius: 22,
            padding:      20,
            boxShadow:    'var(--shadow-lg)',
            animation:    'tutorialCardEnter 0.28s cubic-bezier(0.34,1.56,0.64,1) both',
          }}
        >
          <div className="font-mono" style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
            {isDesktop ? `Step ${stepIndex + 1} of ${totalSteps}` : `${stepIndex + 1} of ${totalSteps}`}
          </div>

          <p style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', margin: '6px 0', lineHeight: 1.15, letterSpacing: '-0.02em' }}>
            {step.title}
          </p>

          <p style={{ fontSize: 15, fontWeight: 500, color: 'var(--text-secondary)', lineHeight: 1.4, margin: 0 }}>
            {step.body}
          </p>

          {step.tip && !isDesktop && (
            <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 12, padding: '8px 12px', marginTop: 12, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {step.tip}
            </div>
          )}

          {!isDesktop && <div style={{ display: 'flex', gap: 6, margin: '14px 0', alignItems: 'center' }}>
            {TUTORIAL_STEPS.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Go to step ${i + 1}`}
                style={{
                  width: i === stepIndex ? 22 : 8, height: 8, borderRadius: 4, border: 'none', padding: 0,
                  background: i === stepIndex ? 'var(--accent)' : 'var(--border-default)',
                  transition: 'all 0.2s ease', cursor: 'pointer',
                }}
              />
            ))}
          </div>}

          <div style={{ display: 'flex', gap: 10, marginTop: isDesktop ? 16 : 0, alignItems: 'center', justifyContent: isDesktop ? 'space-between' : undefined }}>
            {isDesktop ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button type="button" onClick={finish} style={{ minHeight: 44, minWidth: 44, background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: 13, cursor: 'pointer', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>Skip</button>
                {!isFirst && <button type="button" onClick={() => goTo(stepIndex - 1)} style={{ minHeight: 44, minWidth: 44, background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: 13, cursor: 'pointer', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>Back</button>}
              </span>
            ) : (
              <button
                type="button"
                onClick={isFirst ? finish : () => goTo(stepIndex - 1)}
                style={{ flex: 1, minHeight: 48, borderRadius: 24, border: '1.5px solid var(--text-primary)', background: 'transparent', color: 'var(--text-primary)', fontSize: 15, cursor: 'pointer', fontWeight: 700 }}
              >
                {isFirst ? 'Skip' : 'Back'}
              </button>
            )}
            <button
              type="button"
              onClick={() => isLast ? finish() : goTo(stepIndex + 1)}
              style={{ flex: isDesktop ? undefined : 1, width: isDesktop ? 110 : undefined, minHeight: isDesktop ? 42 : 48, borderRadius: 24, border: 'none', background: 'var(--accent)', color: 'var(--text-primary)', fontSize: 15, cursor: 'pointer', fontWeight: 700 }}
            >
              {isLast ? "Let's go" : 'Next'}
            </button>
          </div>
          {!isFirst && !isLast && !isDesktop && (
            <button type="button" onClick={finish} style={{ display: 'block', margin: '6px auto -8px', minHeight: 44, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600 }}>
              Skip tour
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
