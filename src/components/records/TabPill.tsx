export function TabPill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        flex: 1, minHeight: 44, padding: '0 12px', borderRadius: 22,
        fontSize: 13, fontWeight: 600, cursor: 'pointer',
        background: active ? 'var(--text-primary)' : 'transparent',
        color:      active ? 'var(--surface-0)' : 'var(--text-secondary)',
        border:     'none',
        transition: 'all 0.15s ease',
        letterSpacing: '0.01em',
        boxShadow:  'none',
      }}
    >
      {label}
    </button>
  )
}
