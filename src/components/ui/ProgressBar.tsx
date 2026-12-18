interface ProgressBarProps {
  value: number // 0 to 1
  color?: string
  height?: number
  label?: string
}

export function ProgressBar({ value, color = 'var(--accent)', height = 12, label }: ProgressBarProps) {
  const pct = Math.min(Math.max(value * 100, 0), 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className="w-full rounded-full overflow-hidden"
      style={{ height, background: 'var(--surface-2)', border: '1px solid var(--border-subtle)' }}
    >
      <div
        className="h-full rounded-full progress-bar-fill relative overflow-hidden"
        style={{
          width: `${pct}%`,
          background: `linear-gradient(90deg, color-mix(in srgb, ${color} 55%, transparent) 0%, ${color} 100%)`,
          transition: 'width 0.9s cubic-bezier(0.22,1,0.36,1)',
          minWidth: pct > 0 ? 4 : 0,
        }}
      >
        {/* shimmer sweep */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--surface-1) 25%, transparent) 50%, transparent 100%)',
          backgroundSize: '200% 100%',
          animation: 'shimmer 2.2s ease-in-out infinite',
        }} />
      </div>
    </div>
  )
}
