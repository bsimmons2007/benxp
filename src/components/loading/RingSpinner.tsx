import type { CSSProperties } from 'react'

const CSS = `
@keyframes lxp-ring-spin { to { transform: rotate(360deg); } }
@keyframes lxp-ring-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }
.lxp-ring-arc { transform-origin: 50% 50%; animation: lxp-ring-spin 0.9s linear infinite; }
.lxp-ring-pulse { animation: lxp-ring-pulse 1.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .lxp-ring-arc { animation-duration: 3s; }
  .lxp-ring-pulse { animation: none; }
}
`

function RingStyle() {
  return <style>{CSS}</style>
}

/** Track ring + single accent arc rotating. Size in px. */
export function RingArc({ size = 130, stroke, spinning = true, progress }: {
  size?: number; stroke?: number; spinning?: boolean; progress?: number
}) {
  const sw = stroke ?? Math.max(3, Math.round(size * 0.092))
  const r = (size - sw) / 2
  const c = 2 * Math.PI * r
  const arc = progress === undefined ? c * 0.3 : c * Math.max(0.08, Math.min(1, progress))
  const c0 = size / 2
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={c0} cy={c0} r={r} fill="none" stroke="var(--border-default)" strokeWidth={sw} />
      <g className={spinning ? 'lxp-ring-arc' : undefined} style={spinning ? undefined : { transform: `rotate(${(progress ?? 0) * 360}deg)`, transformOrigin: '50% 50%' }}>
        <circle cx={c0} cy={c0} r={r} fill="none" stroke="var(--accent)" strokeWidth={sw} strokeLinecap="round" strokeDasharray={`${arc} ${c - arc}`} />
      </g>
    </svg>
  )
}

/** Centered ring spinner with a pulsing caption. */
export function RingSpinner({ label = 'Loading', hint, size = 130, style }: {
  label?: string; hint?: string; size?: number; style?: CSSProperties
}) {
  return (
    <div role="status" aria-live="polite" style={{ textAlign: 'center', padding: '0 24px', ...style }}>
      <RingStyle />
      <RingArc size={size} />
      <p className="lxp-ring-pulse" style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 20 }}>{label}</p>
      {hint && <p style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginTop: 4 }}>{hint}</p>}
    </div>
  )
}

/** Full-page Suspense fallback on paper. */
export function PageLoader() {
  return (
    <div style={{ background: 'var(--surface-0)', minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <RingSpinner label="Loading" hint="Your last numbers are shown first" />
    </div>
  )
}

/** Mini pull-to-refresh ring. pull = 0..1 while dragging; refreshing spins. */
export function PullRing({ pull, refreshing }: { pull: number; refreshing: boolean }) {
  return (
    <>
      <RingStyle />
      <RingArc size={46} stroke={6} spinning={refreshing} progress={refreshing ? undefined : pull} />
    </>
  )
}
