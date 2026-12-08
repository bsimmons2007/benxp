import type { ReactNode } from 'react'
import { CloseIcon, type IconComponent } from '../ui/Icon'

export const BANNER_ACTION_COLOR = 'color-mix(in srgb, var(--accent) 78%, var(--text-primary))'

export type BannerTone = 'ink' | 'green' | 'accent' | 'gold'

const TONES: Record<BannerTone, { bg: string; fg: string }> = {
  ink:    { bg: 'var(--text-primary)', fg: 'var(--surface-0)' },
  green:  { bg: 'var(--green)',        fg: 'var(--surface-1)' },
  accent: { bg: 'var(--accent)',       fg: 'var(--text-primary)' },
  gold:   { bg: 'var(--gold)',         fg: 'var(--text-primary)' },
}

interface BannerCardProps {
  Icon: IconComponent
  tone?: BannerTone
  title: string
  sub?: string
  actionLabel?: string
  onAction?: () => void
  onDismiss?: () => void
  children?: ReactNode
}

/** Calm Ledger banner: paper card, tinted icon tile, title + sub, optional mono action. */
export function BannerCard({ Icon, tone = 'ink', title, sub, actionLabel, onAction, onDismiss }: BannerCardProps) {
  const t = TONES[tone]
  return (
    <div
      role="status"
      style={{
        background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18,
        padding: 12, display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, boxSizing: 'border-box',
        boxShadow: 'var(--shadow-md)',
      }}
    >
      <span style={{ width: 38, height: 38, borderRadius: 12, background: t.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={19} color={t.fg} />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</div>
        {sub && <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>{sub}</div>}
      </div>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="font-mono"
          style={{ minHeight: 44, minWidth: 44, padding: '0 6px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700, color: BANNER_ACTION_COLOR }}>
          {actionLabel}
        </button>
      )}
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss"
          style={{ minHeight: 44, minWidth: 36, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <CloseIcon size={14} />
        </button>
      )}
    </div>
  )
}

interface AchievementCardProps { Icon: IconComponent; name: string; desc?: string; xp?: number }

/** Calm achievement card: gold badge tile, BADGE UNLOCKED label, name, +XP. */
export function AchievementCard({ Icon, name, desc, xp }: AchievementCardProps) {
  return (
    <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 12, display: 'flex', gap: 12, alignItems: 'center', boxShadow: 'var(--shadow-md)' }}>
      <span style={{ width: 52, height: 52, borderRadius: 16, background: 'var(--gold)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={26} color="var(--text-primary)" />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', color: 'var(--text-secondary)' }}>BADGE UNLOCKED</div>
        <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)' }}>{name}</div>
        {desc && <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>{desc}</div>}
      </div>
      {xp != null && <span className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: BANNER_ACTION_COLOR }}>+{xp}</span>}
    </div>
  )
}
