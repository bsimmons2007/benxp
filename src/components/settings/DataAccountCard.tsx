import { clearUserLocalState } from '../../lib/session'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TrashIcon, ChevronRightIcon } from '../ui/Icon'
import { useStore } from '../../store/useStore'
import { supabase } from '../../lib/supabase'
import { fetchAll } from '../../lib/fetchAll'
import { resetTutorial } from '../../lib/tutorial'
import { LedgerCard, CardHead, Row, MONO_LABEL, FIELD_STYLE } from './ledgerParts'

// All tables that hold user data. body_measurements is the correct table
// for weight/measurements — bodyweight_log does not exist (P0-5 fix).
const ALL_TABLES = [
  'lifting_log', 'skate_sessions', 'pr_history', 'books',
  'fortnite_games', 'challenges', 'sleep_log', 'to_read',
  'mood_log', 'body_measurements', 'cardio_sessions', 'goals',
  'basketball_sessions', 'pickleball_games', 'golf_rounds', 'disc_golf_rounds',
  'hiking_sessions', 'table_tennis_games', 'chess_games', 'pool_games',
  'volleyball_sessions', 'spikeball_games', 'water_log', 'meals',
  // account and social data (push subscription keys are deliberately left out)
  'user_preferences', 'user_privacy_settings', 'public_profiles', 'user_audit_log',
]

const INFRA_TABLES = new Set(['user_preferences', 'user_privacy_settings', 'public_profiles', 'user_audit_log'])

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
  const [deletePassword, setDeletePassword] = useState('')
  const [hasPassword, setHasPassword] = useState(false)
  const [accountEmail, setAccountEmail] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState(false)

async function handleExportCSV() {
  setExporting(true)
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) { setExporting(false); return }
  for (const table of ALL_TABLES) {
    const infra = INFRA_TABLES.has(table)
    const { data } = infra
      ? await supabase.from(table).select('*').eq('user_id', user.id).limit(5000)
      : await fetchAll(() => supabase.from(table).select('*').eq('user_id', user.id))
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

  // Re-authenticate password accounts so a borrowed, unlocked phone cannot erase everything
  if (user.app_metadata?.provider === 'email' && user.email) {
    const { error: authError } = await supabase.auth.signInWithPassword({ email: user.email, password: deletePassword })
    if (authError) {
      setDeleting(false)
      setDeletePassword('')
      onNotice('Password did not match. Your account was not deleted.')
      return
    }
  }

  // Best effort: remove the stored profile picture (files live under <user id>/avatar.<ext>)
  try {
    const { data: ph } = await supabase.from('progress_photos').select('path').eq('user_id', user.id)
    if (ph?.length) await supabase.storage.from('progress-photos').remove(ph.map(x => x.path))
  } catch { /* table may not exist */ }
  try { await supabase.storage.from('avatars').remove(['jpg', 'png', 'webp'].map(e => `${user.id}/avatar.${e}`)) } catch { /* bucket policy may refuse; the account delete still proceeds */ }

  // Deletes the auth user itself; every table cascades (migrations/phase15-account-delete-cascade.sql)
  const { error: rpcError } = await supabase.rpc('delete_my_account')
  if (rpcError) {
    console.error('[deleteAccount] failed:', rpcError)
    setDeleting(false)
    setDeleteStep('idle')
    onNotice('Could not delete your account. Please try again or contact support.')
    return
  }

  await supabase.auth.signOut()
  await clearUserLocalState()
  resetStore()
  navigate('/login')
}

  const emailOk = deleteEmailInput.toLowerCase() === accountEmail.toLowerCase()
  const pill = { minHeight: 44, borderRadius: 22, padding: '0 18px', cursor: 'pointer', fontSize: 13, fontWeight: 700 } as const

  return (
    <LedgerCard id="set-data">
      <CardHead title="Data & account" sub="Yours to keep" open={open} onClick={() => onToggleOpen()} last={false} />
      {open && (
        <div className="pop-in" style={{ paddingBottom: 8 }}>
          <Row
            label="Export everything"
            sub="CSV for every table"
            onClick={!exporting ? handleExportCSV : undefined}
            right={<span className="font-mono" style={{ ...MONO_LABEL, color: 'var(--accent)' }}>{exporting ? 'Exporting...' : 'Export'}</span>}
          />
          <Row
            label="Restart app tutorial"
            sub="Replay the intro tour"
            onClick={() => { resetTutorial(); window.dispatchEvent(new Event('tutorial-reset')) }}
            right={<ChevronRightIcon size={18} color="var(--text-secondary)" />}
          />

          {deleteStep === 'idle' ? (
            <Row
              last
              danger
              label="Delete account"
              sub="Removes your account and every log. This cannot be undone."
              onClick={async () => {
                const { data: { user } } = await supabase.auth.getUser()
                setAccountEmail(user?.email ?? '')
                setHasPassword(user?.app_metadata?.provider === 'email')
                setDeletePassword('')
                setDeleteEmailInput('')
                setDeleteStep('confirm')
              }}
              right={<TrashIcon size={18} color="var(--red)" />}
            />
          ) : deleteStep === 'confirm' ? (
            <div style={{ padding: '14px 0 8px' }}>
              <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--red)', marginBottom: 4 }}>Permanently delete your account?</p>
              <p style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text-secondary)', marginBottom: 12 }}>All workouts, logs, XP, and settings will be erased forever. This cannot be undone.</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => setDeleteStep('idle')} style={{ ...pill, flex: 1, background: 'transparent', color: 'var(--text-primary)', border: '1.5px solid var(--border-default)' }}>Cancel</button>
                <button type="button" onClick={() => setDeleteStep('type-email')} style={{ ...pill, flex: 1, background: 'color-mix(in srgb, var(--red) 15%, transparent)', color: 'var(--red)', border: '1.5px solid var(--red)' }}>Continue</button>
              </div>
            </div>
          ) : (
            <div style={{ padding: '14px 0 8px' }}>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Type your account email to confirm:</p>
              <input
                type="email"
                value={deleteEmailInput}
                onChange={e => setDeleteEmailInput(e.target.value)}
                placeholder={accountEmail || 'your@email.com'}
                style={{ ...FIELD_STYLE, width: '100%', marginBottom: 10 }}
              />
              {hasPassword && (
                <input
                  type="password"
                  autoComplete="current-password"
                  value={deletePassword}
                  onChange={e => setDeletePassword(e.target.value)}
                  placeholder="Your password"
                  style={{ ...FIELD_STYLE, width: '100%', marginBottom: 10 }}
                />
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => setDeleteStep('idle')} style={{ ...pill, flex: 1, background: 'transparent', color: 'var(--text-primary)', border: '1.5px solid var(--border-default)' }}>Cancel</button>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  disabled={deleting || !emailOk || (hasPassword && !deletePassword)}
                  style={{
                    ...pill, flex: 1, background: 'color-mix(in srgb, var(--red) 15%, transparent)', color: 'var(--red)', border: '1.5px solid var(--red)',
                    cursor: deleting || !emailOk ? 'not-allowed' : 'pointer', opacity: emailOk ? 1 : 0.5,
                  }}
                >
                  {deleting ? 'Deleting…' : 'Delete forever'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </LedgerCard>
  )
}
