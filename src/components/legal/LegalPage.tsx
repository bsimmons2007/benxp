import '../overlays/desktopPages.css'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Wordmark } from '../brand/Wordmark'
import { ChevronLeftIcon, ChevronIcon } from '../ui/Icon'
import { useIsDesktop, useMediaQuery } from '../../hooks/useMediaQuery'

export interface LegalCard { icon: ReactNode; title: string; body: string; tint: string }

export const LEGAL_TINTS = {
  gold: 'var(--gold)',
  accent: 'var(--accent)',
  violet: 'color-mix(in srgb, var(--cat-gaming) 38%, var(--color-paper))',
  periwinkle: 'color-mix(in srgb, var(--cat-sleep) 40%, var(--color-paper))',
  orange: 'color-mix(in srgb, var(--cat-sports) 55%, var(--color-paper))',
  teal: 'color-mix(in srgb, var(--cat-cardio) 35%, var(--color-paper))',
}

const MONO = { fontFamily: 'var(--font-mono)', letterSpacing: '0.12em', textTransform: 'uppercase' as const }

/** Standalone public legal page: loud header band, six icon cards, ink contact strip, full text tucked below. */
export function LegalPage({ word, bg, updated, cards, closing, children }: {
  word: string
  bg: string
  updated: string
  cards: LegalCard[]
  closing: string
  children?: ReactNode
}) {
  const navigate = useNavigate()
  const desktop = useIsDesktop()
  const tablet = useMediaQuery('(min-width: 768px)')
  const [showFull, setShowFull] = useState(false)
  const pad = desktop ? 80 : 20

  return (
    <main className="legal-main" style={{ minHeight: '100dvh', background: 'var(--surface-0)', color: 'var(--text-primary)', paddingBottom: 48 }}>
      <header style={{ background: bg, color: 'var(--color-ink)', padding: `calc(${desktop ? 44 : 20}px + env(safe-area-inset-top)) ${pad}px ${desktop ? 44 : 26}px`, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button type="button" aria-label="Back" onClick={() => navigate(-1)} style={{ minWidth: 44, minHeight: 44, marginLeft: -12, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ChevronLeftIcon size={22} color="var(--color-ink)" />
            </button>
            <Wordmark size={desktop ? 34 : 26} color="var(--color-ink)" accent="var(--color-ink)" showPulse={false} />
          </span>
          <span style={{ ...MONO, fontSize: desktop ? 12 : 10, fontWeight: 600, textAlign: 'right' }}>{updated} / Plain English</span>
        </div>
        <h1 style={{ fontSize: desktop ? 130 : 64, fontWeight: 700, lineHeight: 0.9, letterSpacing: '-0.06em', margin: `${desktop ? 34 : 22}px 0 0` }}>{word}.</h1>
      </header>

      <div style={{ padding: `${desktop ? 40 : 16}px ${pad}px 0`, display: 'grid', gap: desktop ? 16 : 14, gridTemplateColumns: desktop ? 'repeat(3, minmax(0, 1fr))' : tablet ? 'repeat(2, minmax(0, 1fr))' : '1fr' }}>
        {cards.map((c, i) => (
          <section key={c.title} style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 22, padding: 22, boxSizing: 'border-box', minHeight: desktop ? 190 : undefined }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ width: 44, height: 44, borderRadius: 14, background: c.tint, color: 'var(--color-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{c.icon}</span>
              <span className="font-mono" style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', color: 'var(--text-secondary)' }}>{String(i + 1).padStart(2, '0')}</span>
            </div>
            <h2 style={{ fontSize: 21, fontWeight: 700, marginTop: 12, color: 'var(--text-primary)' }}>{c.title}</h2>
            <p style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.55, marginTop: 4, color: 'var(--text-secondary)' }}>{c.body}</p>
          </section>
        ))}
      </div>

      <div style={{ margin: `16px ${pad}px 0`, background: 'var(--color-ink)', color: 'var(--color-paper)', borderRadius: 18, padding: '16px 22px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{closing}</span>
        <button type="button" onClick={() => navigate('/settings')} className="font-mono" style={{ ...MONO, fontSize: 12, fontWeight: 600, minHeight: 44, background: 'none', border: 'none', color: 'var(--gold)', cursor: 'pointer' }}>
          Questions? Settings, data and account
        </button>
      </div>

      {children && (
        <div style={{ padding: `20px ${pad}px 0`, maxWidth: desktop ? 920 : undefined, boxSizing: 'border-box' }}>
          <button type="button" aria-expanded={showFull} onClick={() => setShowFull(o => !o)} className="font-mono" style={{ ...MONO, fontSize: 12, fontWeight: 700, minHeight: 44, display: 'inline-flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text-secondary)' }}>
            Full legal text
            <span style={{ transition: 'transform 0.2s', transform: showFull ? 'rotate(180deg)' : 'none', display: 'flex' }}><ChevronIcon size={14} color="var(--text-secondary)" /></span>
          </button>
          {showFull && <div style={{ marginTop: 8 }}>{children}</div>}
        </div>
      )}
    </main>
  )
}
