import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { SnowflakeIcon } from '../ui/Icon'
import { getPref, setPref } from '../../lib/prefs'
import { getSpentDates } from '../../lib/streakTokens'
import { today } from '../../lib/utils'

const SEEN_KEY = 'freezeUsedSeen'
const ICE = 'color-mix(in srgb, var(--cat-cardio) 72%, var(--color-ink))'

function shiftDay(d: string, n: number): string {
  const x = new Date(d + 'T12:00:00')
  x.setDate(x.getDate() + n)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

interface Props { loading: boolean; current: number; freezeTokens: number; justSpent: string[] }

/** Full-screen ice-blue moment, shown once per spent date when a freeze token
 *  has just covered a missed day (recent spends only, so history never replays). */
export function FreezeUsedOverlay({ loading, current, freezeTokens, justSpent }: Props) {
  const [date, setDate] = useState<string | null>(null)

  useEffect(() => {
    if (loading) return
    const seenRaw = getPref<string[] | null>(SEEN_KEY, null)
    const seen = new Set(Array.isArray(seenRaw) ? seenRaw : [])
    const floor = shiftDay(today(), -2)
    const fresh = [...new Set([...getSpentDates(), ...justSpent])]
      .filter(d => d >= floor && !seen.has(d))
      .sort()
    if (fresh.length) setDate(fresh[fresh.length - 1])
  }, [loading, justSpent])

  function dismiss() {
    if (date) {
      const seenRaw = getPref<string[] | null>(SEEN_KEY, null)
      const seen = Array.isArray(seenRaw) ? seenRaw : []
      setPref(SEEN_KEY, [...seen.filter(d => d >= shiftDay(today(), -60)), date])
    }
    setDate(null)
  }

  useEffect(() => {
    if (!date) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') dismiss() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  if (!date) return null
  const yesterday = date === shiftDay(today(), -1)

  return createPortal(
    <div
      role="dialog" aria-modal="true" aria-label="Streak freeze used"
      style={{
        position: 'fixed', inset: 0, zIndex: 'var(--z-modal)' as unknown as number, background: ICE, color: 'var(--color-paper)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', textAlign: 'center',
        padding: 'calc(72px + env(safe-area-inset-top, 0px)) 24px calc(34px + env(safe-area-inset-bottom, 0px))', boxSizing: 'border-box',
      }}
    >
      <div>
        <SnowflakeIcon size={64} color="var(--color-paper)" />
        <div className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.16em', marginTop: 18 }}>STREAK FREEZE USED</div>
        <div style={{ fontSize: 'clamp(110px, 46vw, 190px)', lineHeight: 0.85, fontWeight: 700, letterSpacing: '-0.08em', marginTop: 10 }}>{current}</div>
        <div style={{ fontSize: 30, fontWeight: 700 }}>day{current === 1 ? '' : 's'}, still alive</div>
        <p style={{ fontSize: 15, lineHeight: 1.4, fontWeight: 500, opacity: 0.9, margin: '14px 0 0' }}>
          {yesterday ? 'Yesterday was empty.' : 'A day was missed.'} A token covered it.
        </p>
      </div>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div className="font-mono" style={{ fontSize: 12, fontWeight: 600, marginBottom: 12 }}>
          {freezeTokens} FREEZE{freezeTokens === 1 ? '' : 'S'} LEFT. {freezeTokens === 0 ? 'NEXT ONE IS EARNED NEXT MONTH' : 'ONE IS EARNED EACH MONTH'}
        </div>
        <button
          type="button" onClick={dismiss}
          style={{ width: '100%', height: 56, borderRadius: 28, border: 0, cursor: 'pointer', background: 'var(--color-paper)', color: 'var(--color-ink)', fontSize: 15, fontWeight: 700 }}
        >
          Keep going
        </button>
      </div>
    </div>,
    document.body,
  )
}
