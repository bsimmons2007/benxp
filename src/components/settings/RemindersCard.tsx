import { useState } from 'react'
import { Card } from '../ui/Card'
import { BellIcon, CalendarIcon } from '../ui/Icon'
import { getNotifPrefs, saveNotifPrefs, requestPermission, permissionGranted } from '../../lib/notifications'
import { Chevron, Toggle } from './SettingsParts'

export function RemindersCard({ open, onToggleOpen }: { open: boolean; onToggleOpen: () => void }) {
  const [notifEnabled, setNotifEnabled] = useState(() => getNotifPrefs().enabled)
  const [notifTime, setNotifTime]       = useState(() => getNotifPrefs().time)
  const [notifPerm, setNotifPerm]       = useState(() => permissionGranted())

  return (
    <Card id="set-notifications" className="mb-2">
      <button onClick={() => onToggleOpen()} className="w-full flex items-center justify-between py-2">
        <div className="flex items-center gap-3">
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><BellIcon size={18} color="var(--text-secondary)" /></span>
          <div className="text-left">
            <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Reminders</p>
            <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>
              {notifEnabled && notifPerm
                ? `Daily reminder at ${notifTime}`
                : notifEnabled && !notifPerm
                ? 'Permission needed — tap to fix'
                : 'Off'}
            </p>
          </div>
        </div>
        <Chevron open={open} />
      </button>

      {open && (
        <div className="pb-1 pop-in">
          {/* Enable toggle */}
          <div className="flex items-center justify-between py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
            <div className="flex items-center gap-3">
              <span style={{ width: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><BellIcon size={16} color="var(--accent)" /></span>
              <div>
                <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500 }}>Daily log reminder</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Reminds you when you open the app near your chosen time</p>
              </div>
            </div>
            <Toggle
              value={notifEnabled}
              onToggle={async () => {
                if (!notifEnabled) {
                  const perm = await requestPermission()
                  const granted = perm === 'granted'
                  setNotifPerm(granted)
                  if (!granted) {
                    // Show friendly message but still save intent
                    setNotifEnabled(true)
                    saveNotifPrefs({ enabled: true, time: notifTime })
                    return
                  }
                }
                const next = !notifEnabled
                setNotifEnabled(next)
                saveNotifPrefs({ enabled: next, time: notifTime })
              }}
            />
          </div>

          {/* Permission warning */}
          {notifEnabled && !notifPerm && (
            <div className="pop-in" style={{
              margin: '0 0 8px', padding: '10px 12px', borderRadius: 10,
              background: 'color-mix(in srgb, var(--accent) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--accent) 25%, transparent)',
            }}>
              <p style={{ color: 'var(--accent)', fontSize: 12, lineHeight: 1.5 }}>
                Notification permission was denied. To enable reminders, allow notifications for this site in your browser settings, then toggle back on.
              </p>
            </div>
          )}

          {/* Time picker */}
          {notifEnabled && (
            <div className="flex items-center justify-between py-2.5 pop-in" style={{ borderTop: '1px solid var(--border-faint)' }}>
              <div className="flex items-center gap-3">
                <span style={{ width: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CalendarIcon size={16} color="var(--text-muted)" /></span>
                <div>
                  <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500 }}>Reminder time</p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Open the app within 5 min to trigger it</p>
                </div>
              </div>
              <input
                type="time"
                value={notifTime}
                onChange={e => {
                  setNotifTime(e.target.value)
                  saveNotifPrefs({ enabled: notifEnabled, time: e.target.value })
                }}
                style={{
                  padding: '6px 10px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                  background: 'var(--input-bg)', border: '1px solid var(--border)',
                  color: 'var(--text-primary)', outline: 'none', flexShrink: 0,
                  colorScheme: 'dark',
                }}
              />
            </div>
          )}
        </div>
      )}
    </Card>
  )
}
