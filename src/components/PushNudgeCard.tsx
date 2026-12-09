import { useState } from 'react'
import { getPref, setPref } from '../lib/prefs'
import { pushConfigured, pushSupported, subscribeToPush } from '../lib/push'
import { Card } from './ui/Card'
import { BellIcon } from './ui/Icon'

// Asked in context: once the user has a 3-day streak, offer a streak-protecting reminder. Never auto-prompts,
// shows once until dismissed, and disappears when permission is granted or blocked.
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
      <div className="flex items-center gap-3">
        <BellIcon size={20} color="var(--accent)" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>Protect your {streak}-day streak?</p>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>One evening heads-up if the day is about to slip. Change or turn it off in Settings.</p>
        </div>
      </div>
      <div className="flex gap-2" style={{ marginTop: 10 }}>
        <button type="button" disabled={busy} onClick={() => void enable()}
          style={{ minHeight: 44, padding: '0 16px', borderRadius: 12, border: 'none', background: 'var(--accent)', color: 'var(--base-bg)', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
          {busy ? 'Asking...' : 'Turn on'}
        </button>
        <button type="button" onClick={dismiss}
          style={{ minHeight: 44, padding: '0 16px', borderRadius: 12, border: '1.5px solid var(--text-primary)', background: 'transparent', color: 'var(--text-primary)', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
          Not now
        </button>
      </div>
    </Card>
  )
}
