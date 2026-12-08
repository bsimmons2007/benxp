import { useState } from 'react'
import { loadHiddenSections, SECTION_DEFS } from '../lib/sections'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { useStats } from '../hooks/useStats'
import { useXP } from '../hooks/useXP'
import { useUserName } from '../hooks/useUserName'
import { usePageTitle } from '../hooks/usePageTitle'
import { HUB_GROUPS, type GroupId } from '../lib/navGroups'
import { getLevelTitle } from '../lib/xp'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { TrainExtras, LifeExtras, YouExtras } from '../components/hubs/DesktopHubExtras'
import { PlayDesktop } from '../components/hubs/DesktopPlay'
import { HubHeading, HubGrid, HubTile, HUB_TONES, INK_TONE } from '../components/hubs/HubTiles'

function YouCard() {
  const { level, progress } = useXP()
  const name = useUserName()
  const { totalXP } = useXP()
  const desktop = useIsDesktop()
  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)))
  return (
    <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: desktop ? 26 : 18, padding: desktop ? '22px 26px' : 16, marginBottom: 12 }}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <span style={{ width: 60, height: 60, borderRadius: 30, background: 'var(--text-primary)', color: 'var(--surface-0)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 700, flexShrink: 0 }}>
          {(name || 'Y').charAt(0).toUpperCase()}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>{name || 'You'}</div>
          <div className="font-mono" style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)', textTransform: 'uppercase' }}>
            Level {level} / {getLevelTitle(level)}
          </div>
        </div>
        {desktop && (
          <div style={{ textAlign: 'right' }}>
            <div className="font-mono" style={{ fontSize: 44, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.04em', color: 'var(--text-primary)' }}>{Math.round(totalXP).toLocaleString()}</div>
            <div className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', color: 'var(--text-secondary)' }}>LIFETIME XP</div>
          </div>
        )}
      </div>
      <div style={{ height: 8, borderRadius: 4, background: 'var(--border-default)', marginTop: 12 }}>
        <div style={{ width: `${pct}%`, height: 8, borderRadius: 4, background: 'var(--accent)' }} />
      </div>
    </div>
  )
}

export function GroupHub({ group }: { group: GroupId }) {
  const g = HUB_GROUPS[group]
  const { stats } = useStats()
  usePageTitle(g.label)
  const isYou = group === 'you'
  const desktop = useIsDesktop()
  const [showHidden, setShowHidden] = useState(false)
  const hiddenPaths = new Set(loadHiddenSections().map(k => SECTION_DEFS[k]?.path).filter(Boolean))
  const visibleItems = showHidden ? g.items : g.items.filter(item => !hiddenPaths.has(item.to))
  const hiddenCount = g.items.length - g.items.filter(item => !hiddenPaths.has(item.to)).length
  const cols = group === 'train' ? 4 : group === 'life' ? 5 : group === 'you' ? 4 : 4
  return (
    <>
      <TopBar title={g.label} />
      <PageWrapper>
        {desktop && group === 'play' ? <PlayDesktop /> : <>
        {isYou ? <YouCard /> : <HubHeading title={g.label} sub={g.blurb} />}
        <HubGrid desktopCols={cols}>
          {visibleItems.map((item, i) => {
            const isPlayLink = item.to === '/play' || item.to === '/hobbies'
            return (
              <HubTile
                key={item.to}
                to={item.to}
                label={item.label}
                sub={item.sub}
                value={item.value?.(stats) ?? null}
                Icon={item.Icon}
                tone={isPlayLink ? INK_TONE : HUB_TONES[i % HUB_TONES.length]}
                height={desktop ? (isYou ? 110 : group === 'play' ? 120 : 150) : isYou ? 96 : group === 'play' ? 118 : 140}
                wide={isPlayLink && !(desktop && group === 'life')}
              />
            )
          })}
        </HubGrid>
        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setShowHidden(v => !v)}
            className="font-mono"
            style={{ marginTop: 12, minHeight: 44, background: 'none', border: 0, cursor: 'pointer', color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600, letterSpacing: '0.06em' }}
          >
            {showHidden ? 'Hide hidden sections' : `Show ${hiddenCount} hidden`}
          </button>
        )}
        {desktop && group === 'train' && <TrainExtras />}
        {desktop && group === 'life' && <LifeExtras />}
        {desktop && isYou && <YouExtras />}
        </>}
      </PageWrapper>
    </>
  )
}
