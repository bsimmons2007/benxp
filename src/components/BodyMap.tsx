// Strength map: flat muscle tiles, front and back side by side.
// Geometry lives in lib/bodyShapes.ts (200x420 box, one path per half).

import { useState, useCallback } from 'react'
import type { MuscleScoreResult } from '../lib/muscleScore'
import { getMuscle } from '../lib/muscleScore'
import { FRONT_SHAPES, BACK_SHAPES } from '../lib/bodyShapes'

export type MapMode = 'rank' | 'fresh'

interface Props {
  scores:          MuscleScoreResult[]
  selected:        string | null
  onSelect:        (key: string) => void
  imbalancedKeys?: Set<string>
  mode?:           MapMode
  maxWidth?:       number
}

const UNRANKED = '#e2dbc9'
const SMALL_TILES = new Set(['adductors', 'glute_med', 'serratus', 'tibialis'])
const TIER_COLORS: Record<string, string> = {
  bronze: '#d9692a', silver: '#8497b5', gold: '#f0b400', platinum: '#2fb3a8',
  diamond: '#3f84e0', elite: '#8b55dc', champion: '#e5443f', god: '#1c1b19',
}

const TIER_ORDER = Object.keys(TIER_COLORS)
// Non-color cue: denser diagonal hatching for higher tiers (bronze sparse ... god crosshatched).
function hatchSpacing(familyIndex: number): number { return Math.max(3, 14 - familyIndex * 1.5) }
function hatchInk(family: string): string { return family === 'god' ? 'var(--card-bg)' : 'var(--text-primary)' }

export function tierFamily(rankId: string): string {
  return rankId.replace(/[0-9]+$/, '')
}

export function tierColor(rankId: string): string {
  return TIER_COLORS[tierFamily(rankId)] ?? UNRANKED
}

function daysSince(d: Date | null): number | null {
  return d ? Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000)) : null
}

export function tileFill(result: MuscleScoreResult | undefined, mode: MapMode): { fill: string; opacity: number } {
  if (mode === 'fresh') {
    const d = daysSince(result?.lastActive ?? null)
    if (d === null) return { fill: UNRANKED, opacity: 0.7 }
    const pct = Math.max(0, Math.round((1 - Math.min(d, 14) / 14) * 100))
    return { fill: `color-mix(in srgb, var(--accent) ${pct}%, ${UNRANKED})`, opacity: 1 }
  }
  if (!result || result.rank.tier === 0) return { fill: UNRANKED, opacity: 0.7 }
  return { fill: tierColor(result.rank.id), opacity: 1 }
}

interface BodyProps {
  shapes:  Record<string, string[]>
  label:   string
  scores:  MuscleScoreResult[]
  sel:     string | null
  hov:     string | null
  mode:    MapMode
  imb?:    Set<string>
  onSel:   (k: string) => void
  onHov:   (k: string | null) => void
}

function Body({ shapes, label, scores, sel, hov, mode, imb, onSel, onHov }: BodyProps) {
  const keys = Object.keys(shapes)
  const draw = (k: string, overlay: 'sel' | 'imb' | null) =>
    shapes[k].map((d, i) => {
      if (overlay === 'sel') return <path key={k + i} d={d} fill="none" stroke="var(--text-primary)" strokeWidth={3} strokeLinejoin="round" style={{ pointerEvents: 'none' }} />
      const small = SMALL_TILES.has(k)
      if (overlay === 'imb') return <path key={k + i} d={d} fill="none" stroke="var(--accent)" strokeWidth={2.2} strokeDasharray={small ? '3 2' : '4 3'} strokeLinejoin="round" style={{ pointerEvents: 'none' }} />
      const f = tileFill(scores.find(r => r.muscleKey === k), mode)
      const handlers = { onClick: () => onSel(k), onMouseEnter: () => onHov(k), onMouseLeave: () => onHov(null) }
      return (
        <g key={k + i}>
          <path
            d={d} fill={f.fill} fillOpacity={hov === k ? Math.min(1, f.opacity + 0.15) : f.opacity}
            stroke="var(--card-bg)" strokeWidth={2.2} strokeLinejoin="round"
            style={{ cursor: 'pointer', transition: 'fill-opacity 0.12s' }}
            {...handlers}
            {...(i === 0 ? {
              role: 'button', tabIndex: 0, 'aria-pressed': sel === k,
              'aria-label': `${getMuscle(k)?.name ?? k}${scores.find(r => r.muscleKey === k)?.rank.label ? ', ' + scores.find(r => r.muscleKey === k)!.rank.label : ''}`,
              onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSel(k) } },
              onFocus: () => onHov(k), onBlur: () => onHov(null),
            } : { 'aria-hidden': true })}
          />
          {small && <path d={d} fill="none" stroke="transparent" strokeWidth={18} strokeLinejoin="round" style={{ pointerEvents: 'stroke', cursor: 'pointer' }} {...handlers} />}
        </g>
      )
    })
  const pid = `hatch-${label.toLowerCase()}`
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <svg viewBox="12 40 176 382" overflow="visible" style={{ width: '100%', display: 'block', userSelect: 'none' }} role="group" aria-label={label}>
        <defs>
          {TIER_ORDER.map((fam, i) => {
            const sp = hatchSpacing(i)
            return (
              <pattern key={fam} id={`${pid}-${fam}`} width={sp} height={sp} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2={sp} stroke={hatchInk(fam)} strokeWidth={1} opacity={0.4} />
                {fam === 'god' && <line x1="0" y1="0" x2={sp} y2="0" stroke={hatchInk(fam)} strokeWidth={1} opacity={0.4} />}
              </pattern>
            )
          })}
        </defs>
        {keys.map(k => draw(k, null))}
        {mode === 'rank' && keys.flatMap(k => {
          const r = scores.find(x => x.muscleKey === k)
          if (!r || r.rank.tier === 0) return []
          const fam = tierFamily(r.rank.id)
          if (!TIER_COLORS[fam]) return []
          return shapes[k].map((d, i) => <path key={`h-${k}-${i}`} d={d} fill={`url(#${pid}-${fam})`} stroke="none" style={{ pointerEvents: 'none' }} />)
        })}
        {imb && keys.filter(k => imb.has(k)).map(k => draw(k, 'imb'))}
        {sel && shapes[sel] && draw(sel, 'sel')}
      </svg>
      <p className="font-mono" style={{ textAlign: 'center', fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-tertiary)', marginTop: 4 }}>{label}</p>
    </div>
  )
}

export function BodyMap({ scores, selected, onSelect, imbalancedKeys, mode = 'rank', maxWidth = 460 }: Props) {
  const [hovered, setHovered] = useState<string | null>(null)
  const onHov = useCallback((k: string | null) => setHovered(k), [])
  const common = { scores, sel: selected, hov: hovered, mode, imb: imbalancedKeys, onSel: onSelect, onHov }
  return (
    <div style={{ display: 'flex', gap: 8, width: '100%', maxWidth, margin: '0 auto' }}>
      <Body shapes={FRONT_SHAPES} label="Front" {...common} />
      <Body shapes={BACK_SHAPES} label="Back" {...common} />
    </div>
  )
}

export function MapLegend({ mode }: { mode: MapMode }) {
  const items = mode === 'rank'
    ? [['Unranked', UNRANKED], ...Object.entries(TIER_COLORS).map(([k, c]) => [k[0].toUpperCase() + k.slice(1), c])]
    : [['Today', 'var(--accent)'], ['1 week', 'color-mix(in srgb, var(--accent) 50%, #e2dbc9)'], ['2+ weeks', UNRANKED]]
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 10px', justifyContent: 'center', marginTop: 8 }}>
      {items.map(([l, c]) => (
        <span key={l} className="font-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--text-tertiary)' }}>
          <span style={{
            width: 11, height: 11, borderRadius: 3, background: c, display: 'inline-block',
            ...(mode === 'rank' && TIER_ORDER.indexOf(l.toLowerCase()) >= 0 ? {
              backgroundImage: `repeating-linear-gradient(45deg, transparent 0 ${hatchSpacing(TIER_ORDER.indexOf(l.toLowerCase())) - 1}px, ${l === 'God' ? 'var(--card-bg)' : 'color-mix(in srgb, var(--text-primary) 45%, transparent)'} ${hatchSpacing(TIER_ORDER.indexOf(l.toLowerCase())) - 1}px ${hatchSpacing(TIER_ORDER.indexOf(l.toLowerCase()))}px)`,
            } : {}),
          }} />{l}
        </span>
      ))}
    </div>
  )
}
