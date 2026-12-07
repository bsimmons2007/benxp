import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { useStats } from '../hooks/useStats'
import { useXP } from '../hooks/useXP'
import { useUserName } from '../hooks/useUserName'
import { usePageTitle } from '../hooks/usePageTitle'
import { HUB_GROUPS, type GroupId } from '../lib/navGroups'
import { getLevelTitle } from '../lib/xp'
import { HubHeading, HubGrid, HubTile, HUB_TONES, INK_TONE } from '../components/hubs/HubTiles'

function YouCard() {
  const { level, progress } = useXP()
  const name = useUserName()
  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)))
  return (
    <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 16, marginBottom: 12 }}>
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
  return (
    <>
      <TopBar title={g.label} />
      <PageWrapper>
        {isYou ? <YouCard /> : <HubHeading title={g.label} sub={g.blurb} />}
        <HubGrid>
          {g.items.map((item, i) => {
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
                height={isYou ? 96 : group === 'play' ? 118 : 140}
                wide={isPlayLink}
              />
            )
          })}
        </HubGrid>
      </PageWrapper>
    </>
  )
}
