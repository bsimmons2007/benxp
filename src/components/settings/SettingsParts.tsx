import { ChevronIcon } from '../ui/Icon'

export function Chevron({ open }: { open: boolean }) {
  return <span style={{ transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'rotate(0deg)', display: 'block', flexShrink: 0 }}><ChevronIcon size={14} color="var(--text-muted)" /></span>
}

export function Toggle({ value, onToggle }: { value: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      onClick={onToggle}
      className="relative rounded-full shrink-0"
      style={{
        width: 50, height: 30,
        background: value ? 'var(--accent)' : 'var(--border-strong)',
        transition: 'background 0.2s ease',
      }}
    >
      <div style={{
        position: 'absolute', top: 3, left: value ? 23 : 3,
        width: 24, height: 24, borderRadius: '50%', background: 'var(--surface-1)',
        transition: 'left 0.2s cubic-bezier(0.34,1.56,0.64,1)',
        boxShadow: '0 1px 3px color-mix(in srgb, var(--text-primary) 30%, transparent)',
      }} />
    </button>
  )
}
