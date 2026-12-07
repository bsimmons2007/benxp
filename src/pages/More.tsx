import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { HubHeading, SectionLabel, CalmGroup, CalmRow, HUB_TONES } from '../components/hubs/HubTiles'
import {
  PersonIcon, TargetIcon, RulerIcon, ShareIcon, TrendingIcon,
  TerminalIcon, CrownIcon, SettingsIcon,
} from '../components/ui/Icon'
import type { CSSProperties } from 'react'
import { usePageTitle } from '../hooks/usePageTitle'

type IconFn = (props: { size?: number; color?: string; style?: CSSProperties }) => React.ReactElement

const NAV_LINKS: { to: string; Icon: IconFn; label: string; sub: string; sidebarOnly?: boolean }[] = [
  { to: '/profile',      Icon: PersonIcon,   label: 'Profile',            sub: 'Badges, skills & identity'    },
  { to: '/progress',     Icon: TrendingIcon, label: 'Progress',           sub: 'Week, month, year, history & PRs' },
  { to: '/goals',        Icon: TargetIcon,   label: 'Goals',              sub: 'Set targets, earn XP',         sidebarOnly: true },
  { to: '/measurements', Icon: RulerIcon,    label: 'Measurements',       sub: 'Body composition over time'   },
  { to: '/share',        Icon: ShareIcon,    label: 'Share Card',         sub: 'Export your progress card'    },
  { to: '/leaderboard',  Icon: CrownIcon,    label: 'Leaderboard',        sub: 'See how you rank globally'    },
  { to: '/settings',     Icon: SettingsIcon, label: 'Settings',           sub: 'Themes, sections & account'   },
  // Dev tools only visible in local development
  ...(import.meta.env.DEV ? [
    { to: '/dev', Icon: TerminalIcon, label: 'Dev Tools', sub: 'XP engine & diagnostics' },
  ] : []),
]

const GROUPS: { label: string; tos: string[] }[] = [
  { label: 'You', tos: ['/profile', '/goals', '/leaderboard', '/share'] },
  { label: 'Data', tos: ['/progress', '/measurements'] },
  { label: 'App', tos: ['/settings', '/dev'] },
]

export function More() {
  usePageTitle('More')
  const byTo = new Map(NAV_LINKS.map(l => [l.to, l]))
  return (
    <>
      <TopBar title="More" />
      <PageWrapper>
        <HubHeading title="More" sub="Everything else" />
        {GROUPS.map(grp => {
          const links = grp.tos.map(t => byTo.get(t)).filter((l): l is NonNullable<typeof l> => !!l)
          if (links.length === 0) return null
          return (
            <div key={grp.label}>
              <SectionLabel>{grp.label}</SectionLabel>
              <CalmGroup>
                {links.map((link, i) => (
                  <div key={link.to} className={link.sidebarOnly ? 'md:hidden' : ''}>
                    <CalmRow to={link.to} label={link.label} sub={link.sub} Icon={link.Icon}
                      tone={HUB_TONES[(GROUPS.indexOf(grp) * 2 + i) % HUB_TONES.length]} last={i === links.length - 1} />
                  </div>
                ))}
              </CalmGroup>
            </div>
          )
        })}
      </PageWrapper>
    </>
  )
}
