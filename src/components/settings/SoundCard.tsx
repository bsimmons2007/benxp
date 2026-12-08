import { useState } from 'react'
import { ActivityIcon, AmbientSceneIcon } from '../ui/Icon'
import {
  sfxEnabled, setSFX, setAmbient, ambientPlaying,
  AMBIENT_SCENES, ambientScene, setAmbientSceneId,
  getAmbientVolume, setAmbientVolume,
  playXPGain, playLevelUp, playPR, playGoalComplete,
} from '../../lib/sounds'
import { Toggle } from './SettingsParts'
import { usePanelForced } from './panelContext'
import { buzz, hapticsEnabled, hapticsSupported, setHaptics, confettiEnabled, setConfetti } from '../../lib/feedback'
import { LedgerCard, CardHead, Row, MONO_LABEL } from './ledgerParts'

const PREVIEWS: { label: string; sub: string; bg: string; fg: string; play: () => void }[] = [
  { label: 'Log',      sub: 'Short tick',   bg: 'var(--accent)',       fg: 'var(--text-primary)', play: playXPGain },
  { label: 'Level up', sub: 'Rising chime', bg: 'var(--gold)',         fg: 'var(--text-primary)', play: playLevelUp },
  { label: 'PR',       sub: 'Big hit',      bg: 'var(--text-primary)', fg: 'var(--surface-0)',    play: playPR },
  { label: 'Claim',    sub: 'Coin drop',    bg: 'var(--green)',        fg: 'var(--text-primary)', play: playGoalComplete },
]

export function SoundCard({ open, onToggleOpen }: { open: boolean; onToggleOpen: () => void }) {
  const [sfx, setSfxState]             = useState(sfxEnabled)
  const [ambient, setAmbientState]     = useState(ambientPlaying)
  const [activeScene, setActiveScene]  = useState(ambientScene)
  const [volume, setVolumeState]       = useState(getAmbientVolume)
  const [haptics, setHapticsState]    = useState(hapticsEnabled)
  const [confetti, setConfettiState]  = useState(confettiEnabled)

  const forced = usePanelForced()
  const subtitle = [sfx && 'SFX', ambient && `Ambient / ${AMBIENT_SCENES.find(s => s.id === activeScene)?.name ?? ''}`].filter(Boolean).join(' / ') || 'All off'

  const tileGrid = (cols: string) => (
    <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 10, marginBottom: 8 }}>
      {PREVIEWS.map(p => (
        <button
          key={p.label}
          type="button"
          onClick={p.play}
          aria-label={`Preview ${p.label} sound`}
          style={{
            background: p.bg, color: p.fg, border: 'none', borderRadius: 22, padding: 14, height: forced ? 110 : 116, cursor: 'pointer',
            boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-start', textAlign: 'left',
          }}
        >
          <span style={{ width: 38, height: 38, borderRadius: 19, background: 'color-mix(in srgb, var(--surface-1) 25%, transparent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIcon size={20} color={p.fg} />
          </span>
          <span>
            <span style={{ display: 'block', fontSize: 17, fontWeight: 700 }}>{p.label}</span>
            <span style={{ display: 'block', fontSize: 12, fontWeight: 500, opacity: 0.85 }}>{p.sub}</span>
          </span>
        </button>
      ))}
    </div>
  )

  const rows = (
    <>
      <Row label="Sound effects" sub={forced ? 'Taps, level ups, claims' : 'XP chimes, level-up, PR burst'} right={<Toggle value={sfx} onToggle={() => { const n = !sfx; setSfxState(n); setSFX(n) }} />} />
      <Row
        label="Haptics"
        sub={hapticsSupported() ? 'Vibrate on log' : 'Not supported on this device'}
        right={<Toggle value={haptics && hapticsSupported()} onToggle={() => { if (!hapticsSupported()) return; const n = !haptics; setHapticsState(n); setHaptics(n); if (n) buzz('log') }} />}
      />
      <Row label="Confetti" sub="On level up and PRs" last={forced} right={<Toggle value={confetti} onToggle={() => { const n = !confetti; setConfettiState(n); setConfetti(n) }} />} />
      {!forced && <Row label="Ambient" sub="Background soundscape" right={<Toggle value={ambient} onToggle={() => { const n = !ambient; setAmbientState(n); setAmbient(n) }} />} />}
    </>
  )

  const volume_ = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, borderBottom: forced ? 'none' : '1px solid var(--border-default)' }}>
      {!forced && <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>Volume</span>}
      <input
        type="range" min={0} max={1} step={0.01} value={volume} aria-label="Ambient volume"
        onChange={e => { const v = parseFloat(e.target.value); setVolumeState(v); setAmbientVolume(v) }}
        style={{
          flex: 1, minHeight: 44,
          background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${volume * 100}%, var(--border-default) ${volume * 100}%, var(--border-default) 100%)`,
        }}
      />
      <span className="font-mono" style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 700, minWidth: 40, textAlign: 'right' }}>{Math.round(volume * 100)}%</span>
    </div>
  )

  const atmosphere = (
    <>
          <p className="font-mono" style={{ ...MONO_LABEL, margin: '14px 0 4px' }}>Atmosphere</p>
          {AMBIENT_SCENES.map((scene, i) => {
            const isActive = activeScene === scene.id
            return (
              <button
                key={scene.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => { setActiveScene(scene.id); setAmbientSceneId(scene.id, ambient) }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 56, textAlign: 'left', cursor: 'pointer',
                  background: 'none', border: 'none', padding: 0,
                  borderBottom: i < AMBIENT_SCENES.length - 1 ? '1px solid var(--border-default)' : 'none',
                }}
              >
                <AmbientSceneIcon id={scene.id} size={18} color={isActive ? 'var(--accent)' : 'var(--text-secondary)'} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{scene.name}</span>
                  <span style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{scene.description}</span>
                </span>
                {isActive && <span style={{ width: 10, height: 10, borderRadius: 5, background: 'var(--accent)', flexShrink: 0, animation: ambient ? 'glowPulse 2s ease-in-out infinite' : 'none' }} />}
              </button>
            )
          })}
    </>
  )

  if (forced) {
    return (
      <div id="set-sound">
        <LedgerCard>{rows}</LedgerCard>
        <LedgerCard>
          <div style={{ padding: '16px 0 4px' }}>
            <p className="font-mono" style={MONO_LABEL}>Volume</p>
            {volume_}
          </div>
        </LedgerCard>
        {tileGrid('repeat(4, 1fr)')}
        <LedgerCard>
          <Row label="Ambient" sub="Background soundscape" right={<Toggle value={ambient} onToggle={() => { const n = !ambient; setAmbientState(n); setAmbient(n) }} />} />
          {atmosphere}
        </LedgerCard>
      </div>
    )
  }

  return (
    <LedgerCard id="set-sound">
      <CardHead title="Sound" sub={subtitle} open={open} onClick={onToggleOpen} last={false} />
      {open && (
        <div className="pop-in" style={{ paddingBottom: 12 }}>
          <p className="font-mono" style={{ ...MONO_LABEL, margin: '12px 0 8px' }}>Tap to preview</p>
          {tileGrid('1fr 1fr')}
          {rows}
          {volume_}
          {atmosphere}
        </div>
      )}
    </LedgerCard>
  )
}
