import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ZapIcon, RefreshCwIcon } from '../ui/Icon'
import { MONO_LABEL } from '../stats-pages/ledger'
import type { Challenge } from '../../types'

function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 'var(--z-modal)' as unknown as number, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'var(--overlay)' }} />
      <div
        role="dialog" aria-modal="true" aria-label={label}
        style={{
          position: 'relative', width: '100%', maxWidth: 480, boxSizing: 'border-box', maxHeight: '90dvh', overflowY: 'auto',
          background: 'var(--surface-0)', borderTop: '1px solid var(--border-default)', borderRadius: '24px 24px 0 0',
          padding: '0 20px calc(28px + env(safe-area-inset-bottom, 0px))', boxShadow: 'var(--shadow-md)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 8px' }}>
          <span style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--border-strong)' }} />
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

const pill = { width: '100%', borderRadius: 27, cursor: 'pointer', fontSize: 15, fontWeight: 700 } as const

export function ClaimAllSheet({ quests, accentColor, onClaim, onClose }: {
  quests: Challenge[]
  accentColor: string
  onClaim: () => Promise<void>
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const total = quests.reduce((s, q) => s + (q.xp_reward ?? 0), 0)
  async function go() {
    setBusy(true)
    await onClaim()
    setBusy(false)
    onClose()
  }
  return (
    <Sheet label="Claim all quests" onClose={onClose}>
      <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
        {quests.length} quest{quests.length === 1 ? '' : 's'} ready
      </div>
      <div style={{ marginTop: 10, background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: '0 14px' }}>
        {quests.map((q, i) => (
          <div key={q.id} className="flex items-center" style={{ gap: 12, minHeight: 56, borderBottom: i < quests.length - 1 ? '1px solid var(--border-default)' : 'none' }}>
            <span style={{ width: 34, height: 34, borderRadius: 11, background: accentColor, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <ZapIcon size={18} color="var(--color-paper)" />
            </span>
            <div style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{q.challenge_name}</div>
            <span className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: accentColor }}>+{q.xp_reward}</span>
          </div>
        ))}
      </div>
      <div className="flex items-baseline justify-between" style={{ margin: '14px 0' }}>
        <span style={{ ...MONO_LABEL, fontSize: 13, color: 'var(--text-secondary)' }}>TOTAL</span>
        <span className="font-mono" style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.03em', color: accentColor }}>+{total} XP</span>
      </div>
      <button type="button" onClick={go} disabled={busy} style={{ ...pill, height: 54, border: 0, background: accentColor, color: 'var(--color-paper)', opacity: busy ? 0.6 : 1 }}>
        {busy ? 'Claiming...' : 'Claim all'}
      </button>
    </Sheet>
  )
}

export function RerollSheet({ quest, accentColor, progress, target, rerollsLeft, onReroll, onClose }: {
  quest: Challenge
  accentColor: string
  progress: number
  target: number
  rerollsLeft: number
  onReroll: () => void
  onClose: () => void
}) {
  const period = quest.tier === 'Monthly' ? 'month' : 'week'
  return (
    <Sheet label="Swap this quest" onClose={onClose}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ display: 'inline-flex', gap: 8, marginBottom: 8 }}>
          {[accentColor, 'var(--gold)', 'var(--border-default)'].map((bg, i) => (
            <span key={i} style={{ width: 40, height: 40, borderRadius: 12, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <RefreshCwIcon size={20} color="var(--color-ink)" />
            </span>
          ))}
        </div>
        <div style={{ fontSize: 'clamp(26px, 9vw, 34px)', lineHeight: 1, fontWeight: 700, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>Swap this quest?</div>
        <div style={{ margin: '12px 0', textAlign: 'left', background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 12 }}>
          <div className="flex items-center" style={{ gap: 12 }}>
            <span style={{ width: 38, height: 38, borderRadius: 12, background: accentColor, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <ZapIcon size={18} color="var(--color-paper)" />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{quest.challenge_name}</div>
              <div className="font-mono" style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>{progress} of {target}, +{quest.xp_reward} XP</div>
            </div>
          </div>
        </div>
        <p style={{ fontSize: 14, lineHeight: 1.4, fontWeight: 500, color: 'var(--text-secondary)', margin: '0 0 12px' }}>
          Same difficulty, different quest. {rerollsLeft} swap{rerollsLeft === 1 ? '' : 's'} left this {period}.
        </p>
        <div className="flex" style={{ gap: 10 }}>
          <button type="button" onClick={onClose} style={{ ...pill, height: 50, borderRadius: 25, border: '1.5px solid var(--text-primary)', background: 'transparent', color: 'var(--text-primary)' }}>Keep it</button>
          <button type="button" onClick={onReroll} style={{ ...pill, height: 50, borderRadius: 25, border: 0, background: 'var(--text-primary)', color: 'var(--surface-0)' }}>Reroll</button>
        </div>
      </div>
    </Sheet>
  )
}
