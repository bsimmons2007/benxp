import { useEffect, useRef, useState } from 'react'
import { TrophyIcon } from './Icon'
import { playBossConquered } from '../../lib/sounds'
import { Confetti } from './Confetti'
import { useModal } from '../../hooks/useModal'

function targetOf(name: string): string | null {
  const m = name.match(/\d[\d,.]*/)
  return m ? m[0] : null
}

export function BossConqueredOverlay({
  bossName,
  xp,
  nextName,
  onDone,
}: {
  bossName: string
  xp:       number
  nextName: string
  onDone:   () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useModal(true, dialogRef, () => handleDismiss(), { history: false })
  const [dismissing,   setDismissing]   = useState(false)
  const [showConfetti, setShowConfetti] = useState(true)
  const [step,         setStep]         = useState<1 | 2>(1)

  useEffect(() => {
    playBossConquered()
  }, [])

  useEffect(() => {
    if (step !== 2) return
    const t = setTimeout(handleDismiss, 12000)
    return () => clearTimeout(t)
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  function handleDismiss() {
    setDismissing(true)
    setTimeout(onDone, 380)
  }

  const defeatedT = targetOf(bossName)
  const nextT     = targetOf(nextName)

  const pill: React.CSSProperties = {
    width: '100%', height: 56, borderRadius: 28, border: 'none',
    fontSize: 15, fontWeight: 700, cursor: 'pointer', color: 'var(--text-primary)',
  }

  return (
    <>
      {showConfetti && step === 1 && <Confetti onDone={() => setShowConfetti(false)} />}

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={step === 1 ? 'Boss defeated' : 'Next boss'}
        className="dx-ovl"
        style={{
          outline: 'none',
          position: 'fixed', inset: 0, zIndex: 9998,
          background: step === 1 ? 'color-mix(in srgb, var(--gold) 14%, var(--surface-0))' : 'var(--surface-0)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          opacity:   dismissing ? 0 : 1,
          transform: dismissing ? 'scale(1.04)' : 'scale(1)',
          transition: 'opacity 0.35s ease, transform 0.35s ease',
          padding: '0 24px',
        }}
      >
        <div className="dx-ovl-card dx-wide">
        <div key={step} style={{ width: '100%', maxWidth: 420, textAlign: step === 1 ? 'center' : 'left', animation: 'bossTextIn 0.45s ease both' }}>
          {step === 1 ? (
            <>
              <p className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.2em', color: 'var(--text-secondary)' }}>
                BOSS DEFEATED
              </p>
              <p style={{ fontSize: 44, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.04em', margin: '10px 0 18px', color: 'var(--text-primary)' }}>
                {bossName}
              </p>
              <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
                <span>BOSS HEALTH</span><span>{defeatedT ? `0 / ${defeatedT}` : '0'}</span>
              </div>
              <div style={{ marginTop: 6, height: 24, borderRadius: 12, background: 'var(--surface-1)', border: '3px solid var(--text-primary)' }} />
              <div style={{
                marginTop: 30, display: 'inline-flex', width: 110, height: 110, borderRadius: 55,
                background: 'var(--gold)', border: '4px solid var(--text-primary)',
                alignItems: 'center', justifyContent: 'center',
                animation: 'bossTrophyIn 0.75s cubic-bezier(0.34,1.56,0.64,1) 0.15s both',
              }}>
                <TrophyIcon size={52} color="var(--text-primary)" />
              </div>
              <p className="font-mono" style={{ fontSize: 44, fontWeight: 700, color: 'var(--text-primary)', marginTop: 16 }}>
                +{xp.toLocaleString()} XP
              </p>
            </>
          ) : (
            <>
              <p className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.2em', color: 'var(--text-secondary)' }}>
                NEXT BOSS
              </p>
              <p style={{ fontSize: 56, fontWeight: 700, lineHeight: 0.95, letterSpacing: '-0.04em', margin: '8px 0 20px', color: 'var(--text-primary)' }}>
                {nextName}<span style={{ color: 'var(--accent)' }}>.</span>
              </p>
              <div style={{ background: 'var(--text-primary)', color: 'var(--surface-0)', borderRadius: 26, padding: 20 }}>
                <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700 }}>
                  <span>BOSS HEALTH</span><span>{nextT ? `${nextT} / ${nextT}` : 'FULL'}</span>
                </div>
                <div style={{ marginTop: 8, height: 24, borderRadius: 12, background: 'var(--accent)', border: '3px solid var(--text-primary)' }} />
              </div>
            </>
          )}
        </div>

        <div className="dx-cta" style={{ position: 'absolute', left: 24, right: 24, bottom: 'calc(48px + env(safe-area-inset-bottom))', maxWidth: 420, margin: '0 auto' }}>
          {step === 1 ? (
            <button type="button" onClick={() => setStep(2)} style={{ ...pill, background: 'var(--gold)' }}>Claim it</button>
          ) : (
            <button type="button" onClick={handleDismiss} style={{ ...pill, background: 'var(--accent)' }}>Take it on</button>
          )}
        </div>
        </div>
      </div>
    </>
  )
}
