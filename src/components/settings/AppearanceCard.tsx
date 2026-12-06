import { useEffect, useState } from 'react'
import { Card } from '../ui/Card'
import { SunIcon, MoonIcon, TrophyIcon } from '../ui/Icon'
import { DEFAULT_THEME, loadAllThemes, getThemeById, saveTheme, isLightMode, setLightMode, applyTheme, type Theme } from '../../lib/theme'
import { getPref } from '../../lib/prefs'
import { toRoman } from '../../lib/utils'
import { Chevron, Toggle } from './SettingsParts'

function ThemeSwatch({ theme, active, onSelect }: { theme: Theme; active: boolean; onSelect: () => void }) {
  return (
    <button
      onClick={onSelect}
      title={theme.name}
      style={{
        display: 'flex', alignItems: 'center', gap: 7,
        padding: '5px 10px 5px 7px',
        borderRadius: 999,
        border: active ? `1.5px solid ${theme.accent}` : '1.5px solid var(--border-subtle)',
        background: active
          ? `color-mix(in srgb, ${theme.accent} 10%, var(--surface-1))`
          : 'var(--surface-1)',
        cursor: 'pointer',
        transition: 'border-color 0.15s, background 0.15s',
        boxShadow: active ? `0 0 0 2px ${theme.accent}28` : 'none',
        flexShrink: 0,
      }}
    >
      <span style={{
        width: 11, height: 11, borderRadius: '50%',
        background: theme.accent, flexShrink: 0,
        outline: `2px solid ${theme.accent}44`, outlineOffset: 1,
      }} />
      <span style={{
        fontSize: 11.5, fontWeight: active ? 600 : 500,
        color: active ? theme.accent : 'var(--text-secondary)',
        whiteSpace: 'nowrap',
      }}>{theme.name}</span>
    </button>
  )
}

export function AppearanceCard({ level, levelStyle, onLevelStyle }: {
  level: number
  levelStyle: 'number' | 'roman'
  onLevelStyle: (style: 'number' | 'roman') => void
}) {
  const [themes, setThemes] = useState<Theme[]>([DEFAULT_THEME])
  const [loaded, setLoaded] = useState(false)
  const [activeId, setActiveId] = useState<string>(() => getPref<string | null>('theme', null) ?? DEFAULT_THEME.id)
  const [lightMode, setLightModeState] = useState(isLightMode)
  const [levelOpen, setLevelOpen] = useState(false)
  const [themesOpen, setThemesOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    void loadAllThemes().then(all => { if (!cancelled) { setThemes(all); setLoaded(true) } })
    return () => { cancelled = true }
  }, [])

  const activeTheme = themes.find(t => t.id === activeId) ?? DEFAULT_THEME

  function handleTheme(theme: Theme) {
    setActiveId(theme.id)
    saveTheme(theme)
    applyTheme(theme, lightMode)
  }

  const handleLevelStyle = onLevelStyle

  return (
    <Card id="set-appearance" className="mb-2">

      {/* Theme picker — always visible grid */}
      <div className="py-2">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Color Theme</p>
            <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{loaded ? activeTheme.name : ''}</p>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {(themesOpen ? themes : themes.filter((t, i) => i < 11 || t.id === activeTheme.id)).map(t => (
            <ThemeSwatch key={t.id} theme={t} active={activeTheme.id === t.id} onSelect={() => handleTheme(t)} />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setThemesOpen(o => !o)}
          aria-expanded={themesOpen}
          style={{ marginTop: 8, minHeight: 44, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', fontSize: 12, fontWeight: 600 }}
        >
          {themesOpen ? 'Show fewer themes' : `Show all ${themes.length} themes`}
        </button>
      </div>

      {/* Light / Dark mode toggle */}
      <div className="flex items-center justify-between py-2 mt-1">
        <div className="flex items-center gap-3">
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}>
            {lightMode ? <SunIcon size={18} /> : <MoonIcon size={18} />}
          </span>
          <div>
            <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
              {lightMode ? 'Light Mode' : 'Dark Mode'}
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>
              {lightMode ? 'Light background, dark accent' : 'Dark background, vivid accent'}
            </p>
          </div>
        </div>
        <Toggle
          value={lightMode}
          onToggle={() => {
            const next = !lightMode
            setLightModeState(next)
            setLightMode(next)
            void getThemeById(activeId).then(t => applyTheme(t, next))
          }}
        />
      </div>

      <div style={{ borderTop: '1px solid var(--border-faint)', margin: '2px 0' }} />

      {/* Level style row */}
      <button onClick={() => setLevelOpen(o => !o)} className="w-full flex items-center justify-between py-2">
        <div className="flex items-center gap-3">
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><TrophyIcon size={18} color="var(--text-secondary)" /></span>
          <div className="text-left">
            <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Level Display</p>
            <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{levelStyle === 'roman' ? `Roman — ${toRoman(level)}` : `Numeric — ${level}`}</p>
          </div>
        </div>
        <Chevron open={levelOpen} />
      </button>
      {levelOpen && (
        <div className="pb-2 pop-in">
          <div className="flex gap-3">
            {(['number', 'roman'] as const).map(style => (
              <button
                key={style}
                onClick={() => handleLevelStyle(style)}
                className="flex-1 py-3 rounded-xl font-bold transition-all"
                style={{
                  background: levelStyle === style ? 'var(--accent)' : 'var(--input-bg)',
                  color: levelStyle === style ? 'var(--base-bg)' : 'var(--text-muted)',
                  border: `1px solid ${levelStyle === style ? 'var(--accent)' : 'var(--border)'}`, fontSize: 20,
                }}
              >
                {style === 'number' ? level : toRoman(level)}
              </button>
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}
