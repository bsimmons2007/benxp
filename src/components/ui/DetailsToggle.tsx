export function DetailsToggle({ open, onToggle, label = 'Add details...' }: { open: boolean; onToggle: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      style={{ alignSelf: 'flex-start', minHeight: 44, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', fontSize: 12, fontWeight: 600, padding: 0 }}
    >
      {open ? 'Hide details' : label}
    </button>
  )
}
