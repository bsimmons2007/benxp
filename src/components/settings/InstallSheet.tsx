import { useEffect } from 'react'

export function isIOS(): boolean {
  const ua = navigator.userAgent
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1)
}

export function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export function InstallSheet({ onClose }: { onClose: () => void }) {
  const ios = isIOS()
  const steps = ios
    ? ['Tap the Share button in Safari', 'Choose Add to Home Screen', 'Open YouXP from your Home Screen']
    : ['Open your browser menu', 'Choose Install app or Add to Home screen', 'Open YouXP from your Home Screen']

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-title"
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 120, background: 'var(--overlay)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 520, background: 'var(--surface-0)', borderRadius: '24px 24px 0 0', borderTop: '1px solid var(--border-default)', padding: '0 20px calc(28px + env(safe-area-inset-bottom))', boxSizing: 'border-box' }}
      >
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 8px' }}>
          <span style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--border-strong)' }} />
        </div>
        <p id="install-title" style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-primary)' }}>Install YouXP</p>
        <p style={{ fontSize: 14, lineHeight: 1.4, fontWeight: 500, color: 'var(--text-secondary)', margin: '4px 0 12px' }}>Works offline and sends reminders.</p>
        <ol style={{ listStyle: 'none', margin: 0, padding: '4px 14px', background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18 }}>
          {steps.map((s, i) => (
            <li key={s} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 48 }}>
              <span className="font-mono" style={{ width: 28, height: 28, borderRadius: 14, background: 'var(--text-primary)', color: 'var(--surface-0)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, flexShrink: 0 }}>{i + 1}</span>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{s}</span>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={onClose}
          style={{ width: '100%', minHeight: 48, marginTop: 14, borderRadius: 24, border: 0, background: 'var(--accent)', color: 'var(--text-primary)', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
        >
          Got it
        </button>
      </div>
    </div>
  )
}
