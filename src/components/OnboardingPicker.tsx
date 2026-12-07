import { useState } from 'react'
import { SectionIcon } from './ui/Icon'
import { DEFAULT_ORDER, saveSectionOrder, saveHiddenSections } from '../lib/sections'
import type { SectionKey } from '../lib/sections'
import { setPref } from '../lib/prefs'

// First-run interest picker: seeds section order (tap order = nav order),
// hides unpicked sections, and seeds the Home stat widgets. Quests stay
// visible regardless — they adapt to whatever the user logs.

const INTERESTS: { key: SectionKey; label: string; sub: string; stats: string[] }[] = [
  { key: 'lifting',   label: 'Lifting',        sub: 'Sets, PRs & strength',      stats: ['bench', 'squat', 'deadlift'] },
  { key: 'cardio',    label: 'Cardio',         sub: 'Runs, rides & miles',       stats: ['cardio_miles', 'run_miles'] },
  { key: 'sleep',     label: 'Sleep',          sub: 'Hours, quality & debt',     stats: ['sleep_avg'] },
  { key: 'nutrition', label: 'Nutrition',      sub: 'Meals & calories',          stats: [] },
  { key: 'water',     label: 'Water',          sub: 'Daily hydration',           stats: ['water_today'] },
  { key: 'mood',      label: 'Mood',           sub: 'Daily check-ins',           stats: ['mood_avg'] },
  { key: 'books',     label: 'Reading',        sub: 'Books finished',            stats: ['books'] },
  { key: 'hobbies',   label: 'Sports & Games', sub: 'Pickleball, golf, chess…',  stats: [] },
]

export function OnboardingPicker({ onDone, preview = false }: { onDone: () => void; preview?: boolean }) {
  const [picked, setPicked] = useState<SectionKey[]>([])

  function toggle(key: SectionKey) {
    setPicked(p => p.includes(key) ? p.filter(k => k !== key) : [...p, key])
  }

  function finish(selection: SectionKey[]) {
    // preview (from /dev): render-only — never touch prefs or section config
    if (preview) { onDone(); return }
    if (selection.length > 0) {
      const rest = DEFAULT_ORDER.filter(k => !selection.includes(k))
      saveSectionOrder([...selection, ...rest])
      const hideable = DEFAULT_ORDER.filter(k => k !== 'challenges')
      saveHiddenSections(hideable.filter(k => !selection.includes(k)))
      const stats = selection.flatMap(k => INTERESTS.find(i => i.key === k)?.stats ?? []).slice(0, 6)
      if (stats.length) setPref('homeStatPicks', stats)
    }
    setPref('onboardingDone', true)
    onDone()
  }

  const TILE_COLORS = ['var(--accent)', 'var(--chart-alt)', 'var(--green)', 'var(--text-primary)']
  const count = picked.length

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 'var(--z-modal)',
      background: 'var(--surface-0)', overflowY: 'auto',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: 'calc(48px + env(safe-area-inset-top)) 24px calc(32px + env(safe-area-inset-bottom))',
    }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', color: 'var(--text-secondary)' }}>
          STEP 1 OF 2
        </div>
        <h1 style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.03em', marginTop: 6, color: 'var(--text-primary)' }}>
          What do you want to level up?
        </h1>
        <p style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)', margin: '8px 0 16px' }}>
          Pick a few. You can change this anytime.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {INTERESTS.map(item => {
            const idx = picked.indexOf(item.key)
            const selected = idx >= 0
            const fill = TILE_COLORS[idx % TILE_COLORS.length]
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggle(item.key)}
                aria-pressed={selected}
                style={{
                  minHeight: 92, borderRadius: 18, padding: 12, boxSizing: 'border-box',
                  display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                  alignItems: 'flex-start', textAlign: 'left', cursor: 'pointer',
                  background: selected ? fill : 'var(--surface-1)',
                  color: selected ? 'var(--surface-1)' : 'var(--text-primary)',
                  border: selected ? '2px solid var(--text-primary)' : '1px solid var(--border-default)',
                }}
              >
                <SectionIcon sectionKey={item.key} size={24} color={selected ? 'var(--surface-1)' : 'var(--accent)'} />
                <span style={{ fontSize: 15, fontWeight: 700 }}>{item.label}</span>
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={() => finish(picked)}
          disabled={count === 0}
          style={{
            width: '100%', minHeight: 48, marginTop: 18, borderRadius: 24, border: 'none',
            background: count > 0 ? 'var(--accent)' : 'var(--surface-2)',
            color: count > 0 ? 'var(--text-primary)' : 'var(--text-disabled)',
            fontSize: 15, fontWeight: 700, cursor: count > 0 ? 'pointer' : 'default',
          }}
        >
          {count === 0 ? 'Pick at least one' : `Continue, ${count} picked`}
        </button>
        <button
          type="button"
          onClick={() => finish([])}
          style={{
            width: '100%', marginTop: 6, minHeight: 44, background: 'none', border: 'none', cursor: 'pointer',
            color: 'var(--text-secondary)', fontSize: 13, fontWeight: 600,
          }}
        >
          Skip, use the defaults
        </button>
      </div>
    </div>
  )
}
