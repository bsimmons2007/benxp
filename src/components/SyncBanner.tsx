import { useEffect, useState } from 'react'
import { readQueue, FAILED_KEY } from '../lib/offlineStore'
import { flushQueue } from '../lib/offlineQueue'
import { AlertIcon, CloseIcon } from './ui/Icon'

interface FailedItem { table: string; reason: string; failedAt: number }

function readFailed(): FailedItem[] {
  try { return JSON.parse(localStorage.getItem(FAILED_KEY) ?? '[]') } catch { return [] }
}

export function SyncBanner() {
  const [pending, setPending] = useState(0)
  const [failed, setFailed] = useState<FailedItem[]>([])
  const [open, setOpen] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    const tick = () => { setPending(readQueue().length); setFailed(readFailed()); setOnline(navigator.onLine) }
    tick()
    const id = window.setInterval(tick, 3000)
    window.addEventListener('online', tick)
    window.addEventListener('offline', tick)
    return () => { clearInterval(id); window.removeEventListener('online', tick); window.removeEventListener('offline', tick) }
  }, [])

  if (!pending && !failed.length) return null

  const clearFailed = () => { localStorage.removeItem(FAILED_KEY); setFailed([]); setOpen(false) }
  const retry = () => { flushQueue().catch(() => {}).finally(() => setPending(readQueue().length)) }

  return (
    <div role="status" style={{
      position: 'fixed', left: 12, right: 12, bottom: 'calc(88px + env(safe-area-inset-bottom))', zIndex: 150,
      background: 'var(--surface-2)', border: '1px solid var(--border-default)', borderRadius: 12,
      padding: '10px 12px', boxShadow: 'var(--shadow-md, 0 4px 16px color-mix(in srgb, var(--text-primary) 18%, transparent))',
      fontSize: 13, color: 'var(--text-primary)',
    }}>
      {pending > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ flex: 1 }}>
            {pending} {pending === 1 ? 'change' : 'changes'} waiting to sync{online ? '' : ' (offline)'}
          </span>
          {online && <button onClick={retry} className="font-mono" style={{ color: 'var(--accent)', fontSize: 12 }}>Retry</button>}
        </div>
      )}
      {failed.length > 0 && (
        <div style={{ marginTop: pending ? 8 : 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertIcon size={14} color="var(--red)" />
            <button onClick={() => setOpen(o => !o)} style={{ flex: 1, textAlign: 'left', color: 'var(--red)' }}>
              {failed.length} {failed.length === 1 ? 'entry was' : 'entries were'} rejected and not saved
            </button>
            <button onClick={clearFailed} aria-label="Dismiss rejected entries"><CloseIcon size={14} /></button>
          </div>
          {open && (
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, color: 'var(--text-secondary)', fontSize: 12 }}>
              {failed.slice(-5).map((f, i) => (
                <li key={i}>{f.table.replace(/_/g, ' ')}: {f.reason}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
