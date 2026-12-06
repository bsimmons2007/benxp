import { useState, type ReactNode } from 'react'
import { Card } from '../ui/Card'
import { ActivityIcon, StarIcon, AmbientSceneIcon } from '../ui/Icon'
import {
  sfxEnabled, setSFX, setAmbient, ambientPlaying,
  AMBIENT_SCENES, ambientScene, setAmbientSceneId,
  getAmbientVolume, setAmbientVolume,
} from '../../lib/sounds'
import { Chevron, Toggle } from './SettingsParts'

export function SoundCard({ open, onToggleOpen }: { open: boolean; onToggleOpen: () => void }) {
  const [sfx, setSfxState]             = useState(sfxEnabled)
  const [ambient, setAmbientState]     = useState(ambientPlaying)
  const [activeScene, setActiveScene]  = useState(ambientScene)
  const [volume, setVolumeState]       = useState(getAmbientVolume)

  return (
    <Card id="set-sound" className="mb-2">
      <button onClick={() => onToggleOpen()} className="w-full flex items-center justify-between py-2">
        <div className="flex items-center gap-3">
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><ActivityIcon size={18} color="var(--text-secondary)" /></span>
          <div className="text-left">
            <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Sound</p>
            <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>
              {[sfx && 'SFX', ambient && `Ambient · ${AMBIENT_SCENES.find(s => s.id === activeScene)?.name ?? ''}`].filter(Boolean).join(' · ') || 'All off'}
            </p>
          </div>
        </div>
        <Chevron open={open} />
      </button>

      {open && (
        <div className="pb-1 pop-in">
          {[
            { label: 'Sound Effects', sub: 'XP chimes, level-up, PR burst', icon: <ActivityIcon size={16} color="var(--accent)" /> as ReactNode, value: sfx, toggle: () => { const n = !sfx; setSfxState(n); setSFX(n) } },
            { label: 'Ambient', sub: 'Background soundscape', icon: <StarIcon size={16} color="var(--accent)" /> as ReactNode, value: ambient, toggle: () => { const n = !ambient; setAmbientState(n); setAmbient(n) } },
          ].map(row => (
            <div key={row.label} className="flex items-center justify-between py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
              <div className="flex items-center gap-3">
                <span style={{ width: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{row.icon}</span>
                <div>
                  <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500 }}>{row.label}</p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{row.sub}</p>
                </div>
              </div>
              <Toggle value={row.value} onToggle={row.toggle} />
            </div>
          ))}

          {/* Volume */}
          <div className="flex items-center gap-3 py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
            <span style={{ width: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ActivityIcon size={16} color="var(--text-tertiary)" /></span>
            <div className="flex-1">
              <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500, marginBottom: 4 }}>Volume</p>
              <input
                type="range" min={0} max={1} step={0.01} value={volume}
                onChange={e => { const v = parseFloat(e.target.value); setVolumeState(v); setAmbientVolume(v) }}
                style={{
                  width: '100%',
                  background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${volume * 100}%, var(--surface-2) ${volume * 100}%, var(--surface-2) 100%)`,
                }}
              />
            </div>
            <span style={{ color: 'var(--text-muted)', fontSize: 11, minWidth: 28, textAlign: 'right' }}>{Math.round(volume * 100)}%</span>
          </div>

          {/* Scene picker */}
          <div style={{ borderTop: '1px solid var(--border-faint)', paddingTop: 12 }}>
            <p className="text-xs uppercase tracking-widest font-mono mb-2" style={{ color: 'var(--text-muted)' }}>Atmosphere</p>
            <div className="flex flex-col gap-1.5">
              {AMBIENT_SCENES.map(scene => {
                const isActive = activeScene === scene.id
                return (
                  <button
                    key={scene.id}
                    onClick={() => { setActiveScene(scene.id); setAmbientSceneId(scene.id, ambient) }}
                    className="flex items-center gap-3 px-3 py-2 rounded-xl transition-all text-left"
                    style={{
                      background: isActive ? 'var(--border)' : 'var(--input-bg)',
                      border: isActive ? '1px solid var(--accent)' : '1px solid var(--border-faint)',
                    }}
                  >
                    <span style={{ flexShrink: 0, minWidth: 36, display: 'flex', justifyContent: 'center' }}>
                      <AmbientSceneIcon id={scene.id} size={16} color="var(--accent)" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 600 }}>{scene.name}</p>
                      <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{scene.description}</p>
                    </div>
                    {isActive && <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0, animation: ambient ? 'glowPulse 2s ease-in-out infinite' : 'none' }} />}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </Card>
  )
}
