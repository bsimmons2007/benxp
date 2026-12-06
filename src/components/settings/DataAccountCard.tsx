import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card } from '../ui/Card'
import { TrashIcon, GamepadIcon, DotsIcon, ShareIcon } from '../ui/Icon'
import { useStore } from '../../store/useStore'
import { supabase } from '../../lib/supabase'
import { logAuditEvent } from '../../lib/audit'
import { resetTutorial } from '../../lib/tutorial'
import { Chevron } from './SettingsParts'

// All tables that hold user data. body_measurements is the correct table
// for weight/measurements — bodyweight_log does not exist (P0-5 fix).
const ALL_TABLES = [
  'lifting_log', 'skate_sessions', 'pr_history', 'books',
  'fortnite_games', 'challenges', 'sleep_log', 'to_read',
  'mood_log', 'body_measurements', 'cardio_sessions', 'goals',
  'basketball_sessions', 'pickleball_games', 'golf_rounds', 'disc_golf_rounds',
  'hiking_sessions', 'table_tennis_games', 'chess_games', 'pool_games',
  'volleyball_sessions', 'spikeball_games', 'water_log', 'meals',
]

function toCSV(rows: Record<string, unknown>[]): string {
  if (!rows.length) return ''
  const headers = Object.keys(rows[0])
  return [
    headers.join(','),
    ...rows.map(r => headers.map(h => JSON.stringify(r[h] ?? '')).join(',')),
  ].join('\n')
}

function triggerDownload(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  // Revoke after a tick so the browser has time to start the download (P2-9)
  setTimeout(() => URL.revokeObjectURL(url), 100)
}

export function DataAccountCard({ open, onToggleOpen, onNotice }: {
  open: boolean
  onToggleOpen: () => void
  onNotice: (message: string) => void
}) {
  const navigate = useNavigate()
  const resetStore = useStore(s => s.reset)
  const [deleteStep, setDeleteStep] = useState<'idle' | 'confirm' | 'type-email'>('idle')
  const [deleteEmailInput, setDeleteEmailInput] = useState('')
  const [accountEmail, setAccountEmail] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState(false)

async function handleExportCSV() {
  setExporting(true)
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) { setExporting(false); return }
  for (const table of ALL_TABLES) {
    const { data } = await supabase.from(table).select('*').eq('user_id', user.id)
    if (data?.length) {
      triggerDownload(`youxp_${table}.csv`, toCSV(data as Record<string, unknown>[]))
      await new Promise(r => setTimeout(r, 250))
    }
  }
  setExporting(false)
}

async function handleDeleteAccount() {
  setDeleting(true)
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) { setDeleting(false); return }

  // Delete all user data first — only sign out if every delete succeeds (P0-4)
  const results = await Promise.all(
    ALL_TABLES.map(t => supabase.from(t).delete().eq('user_id', user.id))
  )
  // 42P01 = table missing (phase7 migration not run yet) — nothing to delete there
  const failed = results.filter(r => r.error && r.error.code !== '42P01')
  if (failed.length > 0) {
    console.error('[deleteAccount] Some deletions failed:', failed.map(r => r.error))
    setDeleting(false)
    setDeleteStep('idle')
    onNotice('Failed to delete some data. Please try again or contact support.')
    return
  }

  await logAuditEvent('account_delete')
  await supabase.auth.signOut()
  resetStore()
  navigate('/login')
}

  return (
    <Card id="set-data" className="mb-2">
      <button onClick={() => onToggleOpen()} className="w-full flex items-center justify-between py-2">
        <div className="flex items-center gap-3">
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><DotsIcon size={18} color="var(--text-secondary)" /></span>
          <div className="text-left">
            <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Data & Account</p>
            <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Export, delete · YouXP</p>
          </div>
        </div>
        <Chevron open={open} />
      </button>
      {open && (
        <div className="pb-1 pop-in">
          <div
            className="flex items-center justify-between py-2.5 cursor-pointer"
            style={{ borderTop: '1px solid var(--border-faint)' }}
            onClick={!exporting ? handleExportCSV : undefined}
          >
            <div className="flex items-center gap-3">
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><ShareIcon size={16} color="var(--text-muted)" /></span>
              <span style={{ color: "var(--text-primary)", fontSize: "0.875rem" }}>{exporting ? 'Exporting...' : 'Export data as CSV'}</span>
            </div>
            <span style={{ color: 'var(--text-muted)' }}>›</span>
          </div>

          <div
            className="flex items-center justify-between py-2.5 cursor-pointer"
            style={{ borderTop: '1px solid var(--border-faint)' }}
            onClick={() => { resetTutorial(); window.dispatchEvent(new Event('tutorial-reset')) }}
          >
            <div className="flex items-center gap-3">
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><GamepadIcon size={16} color="var(--text-muted)" /></span>
              <span style={{ color: "var(--text-primary)", fontSize: "0.875rem" }}>Restart app tutorial</span>
            </div>
            <span style={{ color: 'var(--text-muted)' }}>›</span>
          </div>

          {deleteStep === 'idle' ? (
            <div
              className="flex items-center justify-between py-2.5 cursor-pointer"
              style={{ borderTop: '1px solid var(--border-faint)' }}
              onClick={async () => {
                const { data: { user } } = await supabase.auth.getUser()
                setAccountEmail(user?.email ?? '')
                setDeleteEmailInput('')
                setDeleteStep('confirm')
              }}
            >
              <div className="flex items-center gap-3">
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><TrashIcon size={16} color="#E94560" /></span>
                <span style={{ color: 'var(--red)', fontSize: 14 }}>Delete account &amp; all data</span>
              </div>
              <span style={{ color: 'var(--text-muted)' }}>›</span>
            </div>
          ) : deleteStep === 'confirm' ? (
            <div className="py-3" style={{ borderTop: '1px solid var(--border-faint)' }}>
              <p className="text-sm mb-1 font-bold" style={{ color: 'var(--red)' }}>Permanently delete your account?</p>
              <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>All workouts, logs, XP, and settings will be erased forever. This cannot be undone.</p>
              <div className="flex gap-2">
                <button onClick={() => setDeleteStep('idle')} className="flex-1 py-2.5 rounded-xl text-sm font-semibold" style={{ background: 'var(--input-bg)', color: 'var(--text-muted)', border: 'none', cursor: 'pointer' }}>Cancel</button>
                <button onClick={() => setDeleteStep('type-email')} className="flex-1 py-2.5 rounded-xl text-sm font-bold" style={{ background: 'color-mix(in srgb, var(--red) 15%, transparent)', color: 'var(--red)', border: '1px solid color-mix(in srgb, var(--red) 35%, transparent)', cursor: 'pointer' }}>
                  Continue
                </button>
              </div>
            </div>
          ) : (
            <div className="py-3" style={{ borderTop: '1px solid var(--border-faint)' }}>
              <p className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
                Type your account email to confirm:
              </p>
              <input
                type="email"
                value={deleteEmailInput}
                onChange={e => setDeleteEmailInput(e.target.value)}
                placeholder={accountEmail || 'your@email.com'}
                style={{
                  width: '100%', padding: '9px 12px', borderRadius: 8, marginBottom: 10,
                  background: 'var(--input-bg)', border: '1px solid var(--border)',
                  color: 'var(--text-primary)', fontSize: 13, outline: 'none', boxSizing: 'border-box',
                }}
              />
              <div className="flex gap-2">
                <button onClick={() => setDeleteStep('idle')} className="flex-1 py-2.5 rounded-xl text-sm font-semibold" style={{ background: 'var(--input-bg)', color: 'var(--text-muted)', border: 'none', cursor: 'pointer' }}>Cancel</button>
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleting || deleteEmailInput.toLowerCase() !== accountEmail.toLowerCase()}
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold"
                  style={{
                    background: 'color-mix(in srgb, var(--red) 15%, transparent)',
                    color: 'var(--red)',
                    border: '1px solid color-mix(in srgb, var(--red) 35%, transparent)',
                    cursor: deleting || deleteEmailInput.toLowerCase() !== accountEmail.toLowerCase() ? 'not-allowed' : 'pointer',
                    opacity: deleteEmailInput.toLowerCase() !== accountEmail.toLowerCase() ? 0.5 : 1,
                  }}
                >
                  {deleting ? 'Deleting…' : 'Delete forever'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}
