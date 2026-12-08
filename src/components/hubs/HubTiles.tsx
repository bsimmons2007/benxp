import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRightIcon, type IconComponent } from '../ui/Icon'
import { useIsDesktop } from '../../hooks/useMediaQuery'

export interface Tone { bg: string; fg: string }

export const HUB_TONES: Tone[] = [
  { bg: 'var(--accent)',    fg: 'var(--text-primary)' },
  { bg: 'var(--chart-alt)', fg: 'var(--surface-1)' },
  { bg: 'var(--green)',     fg: 'var(--text-primary)' },
  { bg: 'var(--gold)',      fg: 'var(--text-primary)' },
  { bg: 'color-mix(in srgb, var(--accent) 55%, var(--chart-alt))', fg: 'var(--surface-1)' },
  { bg: 'color-mix(in srgb, var(--green) 60%, var(--chart-alt))',  fg: 'var(--surface-1)' },
]

export const INK_TONE: Tone = { bg: 'var(--text-primary)', fg: 'var(--surface-0)' }

export function HubHeading({ title, sub }: { title: string; sub?: string }) {
  const desktop = useIsDesktop()
  return (
    <div style={{ padding: desktop ? '0 0 6px' : '6px 0 14px' }}>
      <h1 style={{ fontSize: desktop ? 34 : 56, lineHeight: desktop ? 1 : 0.95, fontWeight: 700, letterSpacing: desktop ? '-0.03em' : '-0.04em', color: 'var(--text-primary)', margin: 0 }}>
        {title}<span style={{ color: 'var(--accent)' }}>.</span>
      </h1>
      {sub && (
        <p className="font-mono" style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginTop: 6, textTransform: 'uppercase' }}>{sub}</p>
      )}
    </div>
  )
}

interface HubTileProps {
  to: string
  label: string
  sub?: string
  value?: string | null
  Icon: IconComponent
  tone: Tone
  height?: number
  wide?: boolean
}

export function HubTile({ to, label, sub, value, Icon, tone, height = 130, wide }: HubTileProps) {
  const style: CSSProperties = {
    background: tone.bg, color: tone.fg, borderRadius: 22, padding: 16, minHeight: height,
    boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
    textDecoration: 'none', gridColumn: wide ? 'span 2' : undefined,
  }
  return (
    <Link to={to} style={style} aria-label={label}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <Icon size={24} color={tone.fg} />
        {value && <span className="font-mono" style={{ fontSize: 13, fontWeight: 700, textAlign: 'right' }}>{value}</span>}
      </div>
      <div>
        <div style={{ fontSize: 18, fontWeight: 700 }}>{label}</div>
        {sub && <div style={{ fontSize: 12, fontWeight: 500, opacity: 0.85, marginTop: 1 }}>{sub}</div>}
      </div>
    </Link>
  )
}

export function HubGrid({ children, desktopCols }: { children: ReactNode; desktopCols?: number }) {
  const desktop = useIsDesktop()
  const cols = desktop && desktopCols ? `repeat(${desktopCols}, minmax(0, 1fr))` : '1fr 1fr'
  return <div style={{ display: 'grid', gridTemplateColumns: cols, gap: desktop ? 14 : 12, marginTop: desktop ? 14 : 0 }}>{children}</div>
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', color: 'var(--text-secondary)', margin: '18px 0 6px', textTransform: 'uppercase' }}>
      {children}
    </p>
  )
}

export function CalmGroup({ children }: { children: ReactNode }) {
  return (
    <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: '0 16px' }}>
      {children}
    </div>
  )
}

export function CalmRow({ to, label, sub, Icon, last, tone }: {
  to: string; label: string; sub?: string; Icon: IconComponent; last?: boolean; tone?: Tone
}) {
  const t = tone ?? HUB_TONES[0]
  return (
    <Link to={to} style={{
      display: 'flex', alignItems: 'center', gap: 12, minHeight: 60, textDecoration: 'none',
      borderBottom: last ? 'none' : '1px solid var(--border-default)',
    }}>
      <span style={{ width: 36, height: 36, borderRadius: 12, background: t.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={18} color={t.fg} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{label}</span>
        {sub && <span style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)' }}>{sub}</span>}
      </span>
      <ChevronRightIcon size={18} color="var(--text-secondary)" />
    </Link>
  )
}
