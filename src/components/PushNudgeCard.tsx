import { useState } from 'react'
import { getPref, setPref } from '../lib/prefs'
import { pushConfigured, pushSupported, subscribeToPush } from '../lib/push'
import { Card } from './ui/Card'
import { FlameIcon } from './ui/Icon'

// Asked in context: once the user has a 3-day streak, offer a streak-protecting reminder and preview exactly what
// would be sent. Never auto-prompts, shows once until dismissed, and disappears when permission is granted or blocked.
export function PushNudgeCard({ streak }: { streak: number }) {
  const [hidden, setHidden] = useState(() => getPref<boolean>('pushNudgeDismissed', false))
  const [busy, setBusy] = useState(false)
  if (hidden || streak < 3 || !pushSupported() || !pushConfigured() || Notification.permission !== 'default') return null

  const dismiss = () => { setPref('pushNudgeDismissed', true); setHidden(true) }
  async function enable() {
    setBusy(true)
    const r = await subscribeToPush()
    setBusy(false)
    if (r.ok || r.reason === 'denied') dismiss()
  }

  return (
    <Card className="mb-4">
      <p style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>Protect your {streak}-day streak?</p>
      <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>This is what we would send, once a day, only when it matters.</p>

      <div aria-label="Example notification" style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 12, padding: 12, borderRadius: 16, background: 'var(--surface-2)' }}>
        <span style={{ width: 38, height: 38, borderRadius: 10, flexShrink: 0, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <FlameIcon size={20} color="var(--card-bg)" />
        </span>
        <div style={{ minWidth: 0 }}>
          <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>YouXP · now</p>
          <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>Keep it going</p>
          <p style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.3 }}>You are on a {streak}-day run. Log anything today to keep it rolling.</p>
        </div>
      </div>

      <div className="flex gap-2" style={{ marginTop: 12 }}>
        <button type="button" disabled={busy} onClick={() => void enable()}
          style={{ flex: 1, height: 46, borderRadius: 23, border: 'none', background: 'var(--accent)', color: 'var(--text-primary)', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>
          {busy ? 'Asking...' : 'Turn on'}
        </button>
        <button type="button" onClick={dismiss}
          style={{ width: 110, height: 46, borderRadius: 23, border: '1.5px solid var(--text-primary)', background: 'transparent', color: 'var(--text-primary)', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>
          Not now
        </button>
      </div>
    </Card>
  )
}
