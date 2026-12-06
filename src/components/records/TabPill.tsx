export function TabPill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        flex: 1, padding: '8px 12px', borderRadius: 7,
        fontSize: 13, fontWeight: 600, cursor: 'pointer',
        background: active ? 'var(--accent)' : 'transparent',
        color:      active ? 'var(--base-bg)' : 'var(--text-secondary)',
        border:     'none',
        transition: 'all 0.15s ease',
        letterSpacing: '0.01em',
        boxShadow:  active ? '0 2px 8px var(--accent-dim)' : 'none',
      }}
    >
      {label}
    </button>
  )
}
