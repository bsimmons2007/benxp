import { useEffect, useState } from 'react'
import { DEFAULT_THEME, loadAllThemes, getThemeById, saveTheme, isLightMode, setLightMode, applyTheme, timeThemeEnabled, setTimeThemeEnabled, applyTimeOrSavedTheme, type Theme } from '../../lib/theme'
import { getPref } from '../../lib/prefs'
import { toRoman } from '../../lib/utils'
import { Toggle } from './SettingsParts'
import { LedgerCard, Row, SegButton, MONO_LABEL } from './ledgerParts'

function ThemeDot({ theme, active, onSelect }: { theme: Theme; active: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      title={theme.name}
      aria-label={`${theme.name} theme`}
      aria-pressed={active}
      style={{
        flex: 'none', width: 44, height: 44, borderRadius: 22, cursor: 'pointer', padding: 0,
        background: theme.accent,
        border: active ? '3px solid var(--text-primary)' : '1px solid var(--border-default)',
      }}
    />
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
  const [timeTheme, setTimeTheme] = useState(timeThemeEnabled)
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

  const shown = themesOpen ? themes : themes.filter((t, i) => i < 11 || t.id === activeTheme.id)

  return (
    <div id="set-appearance" style={{ marginBottom: 8, scrollMarginTop: 84 }}>
      <p className="font-mono" style={{ ...MONO_LABEL, margin: '14px 0 8px' }}>
        {loaded ? activeTheme.name : ''}{loaded ? ', ' : ''}{lightMode ? 'Light' : 'Dark'}
      </p>

      <div style={{
        background: 'var(--surface-0)', border: '3px solid var(--text-primary)', boxShadow: '5px 5px 0 var(--accent)',
        borderRadius: 24, padding: 16, marginBottom: 18,
      }}>
        <div className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', color: 'var(--text-primary)' }}>PREVIEW</div>
        <div style={{ fontSize: 56, lineHeight: 1, fontWeight: 700, letterSpacing: '-0.04em', color: 'var(--text-primary)' }}>
          Level {levelStyle === 'roman' ? toRoman(level) : level}
        </div>
        <div style={{ marginTop: 8, height: 10, borderRadius: 5, background: 'var(--border-default)' }}>
          <div style={{ width: '20%', height: 10, borderRadius: 5, background: 'var(--accent)' }} />
        </div>
      </div>

      <div role="group" aria-label="Color theme" style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        {shown.map(t => (
          <ThemeDot key={t.id} theme={t} active={activeTheme.id === t.id} onSelect={() => handleTheme(t)} />
        ))}
      </div>
      <button
        type="button"
        onClick={() => setThemesOpen(o => !o)}
        aria-expanded={themesOpen}
        className="font-mono"
        style={{ minHeight: 44, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}
      >
        {themesOpen ? 'Show fewer themes' : `Show all ${themes.length} themes`}
      </button>

      <div style={{ marginTop: 4 }}>
        <LedgerCard>
          <Row
            label="Switch by time of day"
            sub="Auto-picks a theme by the hour"
            right={<Toggle value={timeTheme} onToggle={() => {
              const next = !timeTheme
              setTimeTheme(next)
              setTimeThemeEnabled(next)
              void applyTimeOrSavedTheme().then(t => { if (next) setActiveId(t.id) })
            }} />}
          />
          <Row
            last
            label={lightMode ? 'Light mode' : 'Dark mode'}
            sub={lightMode ? 'Light background, dark accent' : 'Dark background, vivid accent'}
            right={<Toggle value={lightMode} onToggle={() => {
              const next = !lightMode
              setLightModeState(next)
              setLightMode(next)
              void getThemeById(activeId).then(t => applyTheme(t, next))
            }} />}
          />
          <div style={{ borderTop: '1px solid var(--border-default)', padding: '12px 0 16px' }}>
            <p className="font-mono" style={{ ...MONO_LABEL, marginBottom: 8 }}>Level display</p>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['number', 'roman'] as const).map(style => (
                <SegButton key={style} on={levelStyle === style} onClick={() => onLevelStyle(style)}>
                  {style === 'number' ? level : toRoman(level)}
                </SegButton>
              ))}
            </div>
          </div>
        </LedgerCard>
      </div>
    </div>
  )
}
