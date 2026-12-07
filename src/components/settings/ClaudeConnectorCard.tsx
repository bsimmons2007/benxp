import { useState } from 'react'
import { Card } from '../ui/Card'
import { ShieldIcon } from '../ui/Icon'
import { supabase } from '../../lib/supabase'
import { Chevron } from './SettingsParts'

const MCP_BASE = 'https://vgizwizpqfjcptyyfmvi.functions.supabase.co/youxp-mcp'

interface TokenRow { id: string; label: string; created_at: string; last_used_at: string | null }

async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}

function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return 'yxp_' + [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
}

export function ClaudeConnectorCard() {
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState<TokenRow[] | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function load() {
    const { data, error } = await supabase.from('api_tokens').select('id,label,created_at,last_used_at').order('created_at', { ascending: false })
    if (error) { setErr('Connector not set up yet (database migration missing).'); setRows([]); return }
    setErr(null)
    setRows((data ?? []) as TokenRow[])
  }

  async function create() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const token = newToken()
    const { error } = await supabase.from('api_tokens').insert({ user_id: user.id, label: 'Claude', token_hash: await sha256Hex(token) })
    if (error) { setErr('Could not create a token.'); return }
    setFresh(token)
    setCopied(false)
    load()
  }

  async function revoke(id: string) {
    await supabase.from('api_tokens').delete().eq('id', id)
    setFresh(null)
    load()
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(true) } catch { /* clipboard blocked */ }
  }

  const url = fresh ? `${MCP_BASE}/${fresh}` : ''

  return (
    <Card id="set-claude" className="mb-2">
      <button
        onClick={() => { if (!open && rows === null) load(); setOpen(o => !o) }}
        aria-expanded={open}
        className="w-full flex items-center justify-between py-2"
        style={{ minHeight: 44 }}
      >
        <div className="flex items-center gap-3">
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}>
            <ShieldIcon size={18} color="var(--text-secondary)" />
          </span>
          <div className="text-left">
            <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Claude connector</p>
            <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Let a Claude chat read your logs (read-only)</p>
          </div>
        </div>
        <Chevron open={open} />
      </button>

      {open && (
        <div className="pb-1 pop-in" style={{ borderTop: '1px solid var(--border-faint)' }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '10px 0' }}>
            Create a private link, then add it in Claude as a custom connector (Settings, Connectors, Add custom connector, paste the link). Anyone with the link can read your logs, so keep it secret and revoke it if it leaks.
          </p>

          {err && <p style={{ fontSize: 12, color: 'var(--red)', marginBottom: 8 }}>{err}</p>}

          {fresh && (
            <div style={{ background: 'var(--input-bg)', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: 10, marginBottom: 10 }}>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>Shown once. Copy it now.</p>
              <p className="font-mono" style={{ fontSize: 11, wordBreak: 'break-all', color: 'var(--text-primary)' }}>{url}</p>
              <button
                onClick={() => copy(url)}
                style={{ marginTop: 8, minHeight: 36, padding: '0 14px', borderRadius: 8, border: 'none', background: 'var(--accent)', color: '#fff', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
              >
                {copied ? 'Copied' : 'Copy link'}
              </button>
            </div>
          )}

          {(rows ?? []).map(r => (
            <div key={r.id} className="flex items-center justify-between py-2" style={{ borderTop: '1px solid var(--border-faint)' }}>
              <div>
                <p className="text-sm" style={{ color: 'var(--text-primary)' }}>{r.label} link</p>
                <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Made {r.created_at.slice(0, 10)} · {r.last_used_at ? `last used ${r.last_used_at.slice(0, 10)}` : 'never used'}
                </p>
              </div>
              <button
                onClick={() => revoke(r.id)}
                style={{ minHeight: 36, padding: '0 12px', borderRadius: 8, border: '1px solid var(--border-default)', background: 'transparent', color: 'var(--red)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              >
                Revoke
              </button>
            </div>
          ))}

          <button
            onClick={create}
            style={{ marginTop: 8, minHeight: 40, padding: '0 14px', borderRadius: 8, border: '1px solid var(--border-default)', background: 'var(--input-bg)', color: 'var(--text-primary)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
          >
            Create new link
          </button>
        </div>
      )}
    </Card>
  )
}
