import { useState } from 'react'
import { getNotifPrefs, saveNotifPrefs, requestPermission, permissionGranted } from '../../lib/notifications'
import { Toggle } from './SettingsParts'
import { LedgerCard, CardHead, Row, FIELD_STYLE } from './ledgerParts'

export function RemindersCard({ open, onToggleOpen }: { open: boolean; onToggleOpen: () => void }) {
  const [notifEnabled, setNotifEnabled] = useState(() => getNotifPrefs().enabled)
  const [notifTime, setNotifTime]       = useState(() => getNotifPrefs().time)
  const [notifPerm, setNotifPerm]       = useState(() => permissionGranted())

  return (
    <LedgerCard id="set-notifications">
      <CardHead
        title="Reminders"
        sub={notifEnabled && notifPerm ? `Daily at ${notifTime}` : notifEnabled && !notifPerm ? 'Permission needed' : 'Off'}
        open={open}
        onClick={() => onToggleOpen()}
        last={false}
      />

      {open && (
        <div className="pop-in" style={{ paddingBottom: 8 }}>
          <Row
            label="Daily log reminder"
            sub="Reminds you when you open the app near your chosen time"
            right={
              <Toggle
                value={notifEnabled}
                onToggle={async () => {
                  if (!notifEnabled) {
                    const perm = await requestPermission()
                    const granted = perm === 'granted'
                    setNotifPerm(granted)
                    if (!granted) {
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
            }
          />

          {notifEnabled && !notifPerm && (
            <div className="pop-in" style={{
              margin: '0 0 8px', padding: '10px 12px', borderRadius: 12,
              background: 'color-mix(in srgb, var(--accent) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)',
            }}>
              <p style={{ color: 'var(--text-primary)', fontSize: 12, lineHeight: 1.5 }}>
                Notification permission was denied. To enable reminders, allow notifications for this site in your browser settings, then toggle back on.
              </p>
            </div>
          )}

          {notifEnabled && (
            <Row
              last
              label="Reminder time"
              sub="Open the app within 5 min to trigger it"
              right={
                <input
                  type="time"
                  aria-label="Reminder time"
                  className="font-mono"
                  value={notifTime}
                  onChange={e => {
                    setNotifTime(e.target.value)
                    saveNotifPrefs({ enabled: notifEnabled, time: e.target.value })
                  }}
                  style={{ ...FIELD_STYLE, flexShrink: 0 }}
                />
              }
            />
          )}
        </div>
      )}
    </LedgerCard>
  )
}
