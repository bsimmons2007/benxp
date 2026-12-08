import { useState } from 'react'
import { SectionIcon } from './ui/Icon'
import { DEFAULT_ORDER, saveSectionOrder, saveHiddenSections } from '../lib/sections'
import type { SectionKey } from '../lib/sections'
import { SECTION_TINT } from '../lib/sectionTints'
import { setPref } from '../lib/prefs'
import { Wordmark } from './brand/Wordmark'
import { useIsDesktop } from '../hooks/useMediaQuery'

// First-run interest picker: seeds section order (tap order = nav order),
// hides unpicked sections, and seeds the Home stat widgets. Quests stay
// visible regardless — they adapt to whatever the user logs.

interface Interest { id: string; label: string; icon: SectionKey; keys: SectionKey[]; stats: string[]; desktop: boolean }

const INTERESTS: Interest[] = [
  { id: 'lifting',   label: 'Lifting', icon: 'lifting',    keys: ['lifting'],   stats: ['bench', 'squat', 'deadlift'], desktop: true },
  { id: 'cardio',    label: 'Cardio',  icon: 'cardio',     keys: ['cardio'],    stats: ['cardio_miles', 'run_miles'], desktop: true },
  { id: 'sleep',     label: 'Sleep',   icon: 'sleep',      keys: ['sleep'],     stats: ['sleep_avg'], desktop: true },
  { id: 'water',     label: 'Water',   icon: 'water',      keys: ['water'],     stats: ['water_today'], desktop: true },
  { id: 'mood',      label: 'Mood',    icon: 'mood',       keys: ['mood'],      stats: ['mood_avg'], desktop: true },
  { id: 'books',     label: 'Books',   icon: 'books',      keys: ['books'],     stats: ['books'], desktop: true },
  { id: 'nutrition', label: 'Food',    icon: 'nutrition',  keys: ['nutrition'], stats: [], desktop: true },
  { id: 'hobbies',   label: 'Sports',  icon: 'hobbies',    keys: ['hobbies'],   stats: [], desktop: true },
  { id: 'skate',     label: 'Skate',   icon: 'skate',      keys: ['cardio'],    stats: [], desktop: false },
  { id: 'quests',    label: 'Quests',  icon: 'challenges', keys: ['challenges'], stats: [], desktop: false },
]

export function OnboardingPicker({ onDone, preview = false }: { onDone: () => void; preview?: boolean }) {
  const desktop = useIsDesktop()
  const [picked, setPicked] = useState<string[]>([])
  const items = INTERESTS.filter(i => desktop ? i.desktop : true)

  function toggle(id: string) {
    setPicked(p => p.includes(id) ? p.filter(k => k !== id) : [...p, id])
  }

  function finish(selection: string[]) {
    // preview (from /dev): render-only — never touch prefs or section config
    if (preview) { onDone(); return }
    if (selection.length > 0) {
      const chosen = selection.map(id => INTERESTS.find(i => i.id === id)).filter((i): i is Interest => !!i)
      const keys = [...new Set(chosen.flatMap(i => i.keys))]
      const rest = DEFAULT_ORDER.filter(k => !keys.includes(k))
      saveSectionOrder([...keys, ...rest])
      const hideable = DEFAULT_ORDER.filter(k => k !== 'challenges')
      saveHiddenSections(hideable.filter(k => !keys.includes(k)))
      const stats = chosen.flatMap(i => i.stats).slice(0, 6)
      if (stats.length) setPref('homeStatPicks', stats)
    }
    setPref('onboardingDone', true)
    onDone()
  }

  const count = picked.length
  const cta = (width: number | string, height: number) => (
    <button
      type="button"
      onClick={() => finish(picked)}
      disabled={count === 0}
      style={{
        width, minHeight: 48, height, borderRadius: height / 2, border: 'none',
        background: count > 0 ? 'var(--accent)' : 'var(--surface-2)',
        color: count > 0 ? 'var(--text-primary)' : 'var(--text-disabled)',
        fontSize: 15, fontWeight: 700, cursor: count > 0 ? 'pointer' : 'default',
      }}
    >
      {count === 0 ? 'Pick at least one' : desktop ? 'Continue' : `Continue, ${count} picked`}
    </button>
  )
  const skip = (
    <button
      type="button"
      onClick={() => finish([])}
      style={{ marginTop: 6, minHeight: 44, padding: '0 12px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', fontSize: 13, fontWeight: 600 }}
    >
      Skip, use the defaults
    </button>
  )

  if (desktop) {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 'var(--z-modal)', background: 'var(--surface-0)', overflowY: 'auto', color: 'var(--text-primary)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '40px 60px' }}>
          <Wordmark size={34} showPulse={false} />
          <span className="font-mono" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>STEP 1 OF 2</span>
        </div>
        <div style={{ textAlign: 'center', paddingBottom: 48 }}>
          <h1 style={{ fontSize: 64, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.04em', margin: '30px 0 0' }}>What do you want to track?</h1>
          <p style={{ fontSize: 18, fontWeight: 500, color: 'var(--text-secondary)', margin: '10px 0 0' }}>Pick a few. You can change this later.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 200px)', gap: 14, justifyContent: 'center', marginTop: 40 }}>
            {items.map(item => {
              const on = picked.includes(item.id)
              const tint = SECTION_TINT[item.icon]
              const dark = item.icon !== 'lifting' && item.icon !== 'mood'
              const fg = dark ? 'var(--surface-1)' : 'var(--color-ink)'
              return (
                <button
                  key={item.id} type="button" aria-pressed={on} onClick={() => toggle(item.id)}
                  style={{
                    background: item.icon === 'mood' ? 'var(--gold)' : tint, color: fg, border: 'none', borderRadius: 22, height: 120, padding: 16, boxSizing: 'border-box',
                    display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-start', cursor: 'pointer',
                    outline: on ? '3px solid var(--text-primary)' : 'none', outlineOffset: 3, opacity: on || picked.length === 0 ? 1 : 0.8,
                  }}
                >
                  <SectionIcon sectionKey={item.icon} size={26} color={fg} />
                  <span style={{ fontSize: 18, fontWeight: 700 }}>{item.label}</span>
                </button>
              )
            })}
          </div>
          <div style={{ marginTop: 36, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {cta(260, 56)}
            {skip}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 'var(--z-modal)',
      background: 'var(--surface-0)', overflowY: 'auto',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: 'calc(48px + env(safe-area-inset-top)) 24px calc(32px + env(safe-area-inset-bottom))',
    }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', color: 'var(--text-secondary)' }}>STEP 1 OF 2</div>
          {count > 0 && (
            <span className="font-mono" aria-live="polite" style={{ display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px', borderRadius: 13, background: 'var(--text-primary)', color: 'var(--surface-0)', fontSize: 12, fontWeight: 700 }}>
              {count} picked
            </span>
          )}
        </div>
        <h1 style={{ fontSize: 36, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.03em', marginTop: 8, color: 'var(--text-primary)' }}>
          What counts in your life?
        </h1>
        <p style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)', margin: '8px 0 0' }}>
          Pick a few. You can change this anytime.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 18 }}>
          {items.map(item => {
            const on = picked.includes(item.id)
            const tint = SECTION_TINT[item.icon]
            const fg = on ? (item.icon === 'mood' ? 'var(--color-ink)' : 'var(--surface-1)') : 'var(--text-primary)'
            return (
              <button
                key={item.id} type="button" aria-pressed={on} onClick={() => toggle(item.id)}
                style={{
                  minHeight: 84, borderRadius: 18, padding: 8, boxSizing: 'border-box', cursor: 'pointer',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6,
                  background: on ? (item.icon === 'mood' ? 'var(--gold)' : tint) : 'var(--surface-1)', color: fg,
                  border: on ? '2px solid var(--text-primary)' : '1px solid var(--border-default)',
                }}
              >
                <SectionIcon sectionKey={item.icon} size={24} color={on ? fg : tint} />
                <span style={{ fontSize: 12, fontWeight: 700 }}>{item.label}</span>
              </button>
            )
          })}
        </div>

        <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          {cta('100%', 48)}
          {skip}
        </div>
      </div>
    </div>
  )
}
