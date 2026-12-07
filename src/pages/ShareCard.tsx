import { useEffect, useRef, useState } from 'react'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { useStore } from '../store/useStore'
import { useXP } from '../hooks/useXP'
import { useStreak } from '../hooks/useStreak'
import { getLevelTitle } from '../lib/xp'
import { toRoman } from '../lib/utils'
import { getPref } from '../lib/prefs'
import { CheckIcon } from '../components/ui/Icon'
import { usePageTitle } from '../hooks/usePageTitle'

// Fixed brand palette — hardcoded because html2canvas exports don't reliably
// resolve CSS custom properties, and the card should always render on-brand
// regardless of the viewer's active in-app theme.
const CARD_CORAL = '#e5443f'
const CARD_INK   = '#1c1b19'
const CARD_FONT_SANS = '"Space Grotesk", system-ui, sans-serif'
const CARD_FONT_MONO = '"JetBrains Mono", "Cascadia Code", monospace'

// ── The card itself — rendered as a fixed-size div for screenshotting
function Card() {
  const { level } = useXP()
  const userName  = useStore(s => s.userName)
  const { current: streak } = useStreak()
  const title      = getLevelTitle(level)
  const levelStyle = getPref<'number' | 'roman'>('levelStyle', 'number')
  const displayLevel = levelStyle === 'roman' ? toRoman(level) : String(level)

  return (
    <div style={{
      width: 360, height: 450, boxSizing: 'border-box', padding: 28,
      background: CARD_CORAL, color: CARD_INK, borderRadius: 24,
      fontFamily: CARD_FONT_SANS, position: 'relative', overflow: 'hidden',
    }}>
      <span style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.03em', color: CARD_INK }}>YouXP</span>
      <div style={{
        position: 'absolute', right: -24, bottom: -50, fontSize: 380, fontWeight: 700,
        lineHeight: 1, letterSpacing: '-0.08em', color: 'rgba(255,255,255,0.35)', whiteSpace: 'nowrap',
      }}>
        {displayLevel}
      </div>
      <div style={{ position: 'relative', marginTop: 64, fontSize: 56, fontWeight: 700, lineHeight: 0.95, letterSpacing: '-0.04em' }}>
        Level<br />{displayLevel}.
      </div>
      <div style={{ position: 'relative', marginTop: 12, fontSize: 18, fontWeight: 700 }}>
        {title}{streak > 0 ? ` / ${streak} day streak` : ''}
      </div>
      {userName && (
        <div style={{ position: 'relative', marginTop: 8, fontSize: 12, fontWeight: 600, fontFamily: CARD_FONT_MONO, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          {userName}
        </div>
      )}
      <div style={{ position: 'absolute', left: 28, bottom: 24, fontSize: 10, fontFamily: CARD_FONT_MONO, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
        you-xp.com
      </div>
    </div>
  )
}

// ── Share page ────────────────────────────────────────────────
export function ShareCard() {
  usePageTitle('Share Card')
  const cardRef = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState(false)
  const [hint, setHint]     = useState(false)

  // Show screenshot hint after 1s on mount
  useEffect(() => {
    const t = setTimeout(() => setHint(true), 800)
    return () => clearTimeout(t)
  }, [])

  async function copyToClipboard() {
    try {
      const { default: html2canvas } = await import('html2canvas')
      if (!cardRef.current) return
      const canvas = await html2canvas(cardRef.current, { backgroundColor: null, scale: 2, useCORS: true })
      canvas.toBlob(async blob => {
        if (!blob) return
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
          setCopied(true)
          setTimeout(() => setCopied(false), 2500)
        } catch {
          const url = URL.createObjectURL(blob)
          const a   = document.createElement('a')
          a.href     = url
          a.download = 'youxp-card.png'
          a.click()
          URL.revokeObjectURL(url)
        }
      })
    } catch {
      setHint(true)
    }
  }

  return (
    <>
      <TopBar title="Share" />
      <PageWrapper>
        <p className="section-label text-center mb-6" style={{ letterSpacing: '0.1em' }}>
          Your Progress Card
        </p>

        {/* Card preview — centered */}
        <div className="flex justify-center mb-6">
          <div ref={cardRef}>
            <Card />
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-col gap-3 px-4">
          <button
            onClick={copyToClipboard}
            className="w-full font-bold text-sm transition-all flex items-center justify-center gap-2"
            style={{
              minHeight: 48, borderRadius: 24,
              background: copied ? 'var(--green)' : 'var(--accent)',
              color: 'var(--text-primary)',
              border: 'none', cursor: 'pointer',
              transition: 'background 0.2s ease',
            }}
          >
            {copied && <CheckIcon size={16} color="var(--text-primary)" />}
            {copied ? 'Copied to Clipboard!' : 'Copy as Image'}
          </button>

          {hint && (
            <div className="rounded-xl px-4 py-3 text-center pop-in" style={{ background: 'var(--input-bg)', border: '1px solid var(--border-faint)' }}>
              <p style={{ color: 'var(--text-tertiary)', fontSize: 12 }}>
                Or take a screenshot of the card above to share directly.
              </p>
            </div>
          )}
        </div>
      </PageWrapper>
    </>
  )
}
