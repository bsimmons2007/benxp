import { useEffect, useState } from 'react'
import { ShieldIcon } from '../ui/Icon'
import { supabase } from '../../lib/supabase'
import { LedgerCard, CardHead, Row, MONO_LABEL, FIELD_STYLE } from './ledgerParts'
import { usePanelForced } from './panelContext'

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
  const forced = usePanelForced()
  const [openLocal, setOpen] = useState(false)
  const open = forced || openLocal
  const [rows, setRows] = useState<TokenRow[] | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function load() {
    const { data, error } = await supabase.from('api_tokens').select('id,label,created_at,last_used_at').order('created_at', { ascending: false })
    if (error) { setErr('Connector not set up yet (database migration missing).'); setRows([]); return }
    setErr(null)
    setRows((data ?? []) as TokenRow[])
  }

  useEffect(() => { if (open && rows === null) void load() }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  async function create() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const token = newToken()
    const label = name.trim() || 'Claude'
    const { error } = await supabase.from('api_tokens').insert({ user_id: user.id, label, token_hash: await sha256Hex(token) })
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

  function done() {
    setNaming(false)
    setFresh(null)
    setName('')
  }

  const url = fresh ? `${MCP_BASE}/${fresh}` : ''

  return (
    <LedgerCard id="set-claude">
      <CardHead title="Claude connector" sub="Read-only link" open={open} onClick={() => setOpen(o => !o)} last={false} />

      {open && (
        <div className="pop-in" style={{ paddingBottom: 14 }}>
          {err && <p style={{ fontSize: 12, color: 'var(--red)', margin: '10px 0' }}>{err}</p>}

          {naming ? (
            <div style={{ paddingTop: 12 }}>
              <p className="font-mono" style={MONO_LABEL}>Link name</p>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                disabled={!!fresh}
                placeholder="Laptop"
                aria-label="Link name"
                style={{ ...FIELD_STYLE, width: '100%', marginTop: 4, fontSize: 16 }}
              />
              {fresh ? (
                <>
                  <p className="font-mono" style={{ ...MONO_LABEL, marginTop: 12 }}>Copy this once, it is not shown again</p>
                  <p className="font-mono" style={{ marginTop: 6, background: 'var(--surface-2)', borderRadius: 12, padding: 12, fontSize: 12, lineHeight: 1.4, wordBreak: 'break-all', color: 'var(--text-primary)' }}>{url}</p>
                  <button
                    type="button"
                    onClick={() => copy(url)}
                    style={{ marginTop: 12, width: '100%', minHeight: 48, borderRadius: 24, border: 'none', background: 'var(--gold)', color: 'var(--text-primary)', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}
                  >
                    {copied ? 'Copied' : 'Copy link'}
                  </button>
                  <button type="button" onClick={done} style={{ marginTop: 8, width: '100%', minHeight: 44, background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>Done</button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => { void create() }}
                    style={{ marginTop: 12, width: '100%', minHeight: 48, borderRadius: 24, border: 'none', background: 'var(--accent)', color: 'var(--text-primary)', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}
                  >
                    Create link
                  </button>
                  <button type="button" onClick={done} style={{ marginTop: 8, width: '100%', minHeight: 44, background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>Cancel</button>
                </>
              )}
              <p style={{ fontSize: 12, lineHeight: 1.4, color: 'var(--text-secondary)', marginTop: 10 }}>
                Paste it into Claude as a custom connector. Revoke any time here.
              </p>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingTop: 12 }}>
                <span style={{ width: 44, height: 44, borderRadius: 14, background: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ShieldIcon size={22} color="var(--surface-0)" />
                </span>
                <span style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.2, color: 'var(--text-primary)' }}>Let Claude read your logs</span>
              </div>
              <p style={{ fontSize: 14, lineHeight: 1.45, color: 'var(--text-secondary)', margin: '10px 0 14px' }}>
                A private link lets Claude answer questions about your training, sleep and more. It can never change anything. Anyone with the link can read your logs, so keep it secret.
              </p>
              <button
                type="button"
                onClick={() => setNaming(true)}
                style={{ width: '100%', minHeight: 48, borderRadius: 24, border: 'none', background: 'var(--accent)', color: 'var(--text-primary)', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}
              >
                Create a link
              </button>

              {(rows ?? []).length > 0 && (
                <>
                  <p className="font-mono" style={{ ...MONO_LABEL, margin: '16px 0 0' }}>Your links</p>
                  {(rows ?? []).map((r, i, a) => (
                    <Row
                      key={r.id}
                      last={i === a.length - 1}
                      label={r.label}
                      sub={`Made ${r.created_at.slice(0, 10)}, ${r.last_used_at ? `used ${r.last_used_at.slice(0, 10)}` : 'never used'}`}
                      right={
                        <button type="button" onClick={() => { void revoke(r.id) }} aria-label={`Revoke ${r.label} link`} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700, color: 'var(--red)', minHeight: 44, padding: '0 4px' }}>Revoke</button>
                      }
                    />
                  ))}
                </>
              )}
            </>
          )}
        </div>
      )}
    </LedgerCard>
  )
}
