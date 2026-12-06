import { ChevronIcon } from '../ui/Icon'

export function Chevron({ open }: { open: boolean }) {
  return <span style={{ transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'rotate(0deg)', display: 'block', flexShrink: 0 }}><ChevronIcon size={14} color="var(--text-muted)" /></span>
}

export function Toggle({ value, onToggle }: { value: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className="relative rounded-full shrink-0"
      style={{
        width: 44, height: 26,
        background: value ? 'var(--accent)' : 'var(--border)',
        transition: 'background 0.2s ease',
      }}
    >
      <div style={{
        position: 'absolute', top: 3, left: value ? 21 : 3,
        width: 20, height: 20, borderRadius: '50%', background: '#fff',
        transition: 'left 0.2s cubic-bezier(0.34,1.56,0.64,1)',
        boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
      }} />
    </button>
  )
}
