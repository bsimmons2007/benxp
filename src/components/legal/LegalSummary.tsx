import type { ReactNode } from 'react'
import { MONO_LABEL } from '../stats-pages/ledger'
import { Wordmark } from '../brand/Wordmark'

export interface LegalCard { icon: ReactNode; title: string; body: string; tint: string }

export const LEGAL_TINTS = [
  'var(--gold)',
  'var(--accent)',
  'color-mix(in srgb, var(--cat-books) 35%, var(--color-paper))',
  'color-mix(in srgb, var(--cat-sleep) 30%, var(--color-paper))',
  'color-mix(in srgb, var(--cat-mood) 55%, var(--color-paper))',
  'color-mix(in srgb, var(--cat-cardio) 35%, var(--color-paper))',
]

export function LegalSummary({ word, bg, updated, cards, closing, onContact }: {
  word: string
  bg: string
  updated: string
  cards: LegalCard[]
  closing: string
  onContact: () => void
}) {
  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ background: bg, color: 'var(--color-ink)', borderRadius: 28, padding: '22px 22px 26px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <Wordmark size={26} color="var(--color-ink)" accent="var(--color-ink)" showPulse={false} />
          <span className="font-mono" style={{ ...MONO_LABEL, fontSize: 10 }}>{updated} / Plain English</span>
        </div>
        <p className="dl-word" style={{ fontWeight: 700, lineHeight: 0.9, letterSpacing: '-0.06em', margin: '26px 0 0' }}>{word}.</p>
      </div>

      <div className="dl-grid" style={{ marginTop: 14 }}>
        {cards.map((c, i) => (
          <div key={c.title} style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 22, padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ width: 44, height: 44, borderRadius: 14, background: c.tint, color: 'var(--color-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{c.icon}</span>
              <span className="font-mono" style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', color: 'var(--text-secondary)' }}>{String(i + 1).padStart(2, '0')}</span>
            </div>
            <p style={{ fontSize: 20, fontWeight: 700, marginTop: 12, color: 'var(--text-primary)' }}>{c.title}</p>
            <p style={{ fontSize: 15, lineHeight: 1.55, marginTop: 4, color: 'var(--text-secondary)' }}>{c.body}</p>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 14, background: 'var(--color-ink)', color: 'var(--color-paper)', borderRadius: 22, padding: '16px 20px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{closing}</span>
        <button type="button" onClick={onContact} className="font-mono" style={{ ...MONO_LABEL, minHeight: 44, background: 'none', border: 'none', color: 'var(--gold)', cursor: 'pointer' }}>
          Questions? Settings, data and account
        </button>
      </div>
    </div>
  )
}
