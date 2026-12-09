import { getPref, setPref } from './prefs'
import { toDisplayWeight, getWeightUnit, toDisplayDistance, getDistanceUnit } from './units'
import type { AppStats } from './xp'
import {
  TrophyIcon,
  DumbbellIcon, RunIcon, SkateIcon, MountainIcon, MoonIcon, UtensilsIcon, DropletIcon, BrainIcon, RulerIcon,
  BookIcon, GamepadIcon, BasketballIcon, TargetIcon, ChessIcon, GolfIcon, DiscIcon, PoolIcon, TableTennisIcon,
  VolleyballIcon, SpikeballIcon, PersonIcon, CrownIcon, SettingsIcon, ShareIcon, ZapIcon, HobbiesIcon, GridIcon,
  type IconComponent,
} from '../components/ui/Icon'

export type NavLayout = 'v2' | 'classic'
export type GroupId = 'train' | 'life' | 'play' | 'you'  // 'play' is a sub-hub reached from Life; it highlights the Life tab

export function loadNavLayout(): NavLayout {
  return getPref<NavLayout>('navLayout', 'v2') === 'classic' ? 'classic' : 'v2'
}
export function saveNavLayout(v: NavLayout): void {
  setPref('navLayout', v)
  window.dispatchEvent(new Event('sections-updated'))
}

export interface HubItem {
  to: string
  label: string
  Icon: IconComponent
  sub: string
  value?: (s: AppStats) => string | null
}

export interface HubGroup {
  id: GroupId
  label: string
  blurb: string
  items: HubItem[]
}

const fmt = (n: number | null | undefined, unit: string) => (n == null || n === 0 ? null : `${n} ${unit}`)

export const HUB_GROUPS: Record<GroupId, HubGroup> = {
  train: {
    id: 'train', label: 'Train', blurb: 'Lift, run, move',
    items: [
      { to: '/lifting',  label: 'Lifting',  Icon: DumbbellIcon, sub: 'Sets, PRs & body map', value: s => fmt(s.benchPR == null ? s.benchPR : toDisplayWeight(s.benchPR), getWeightUnit() + ' bench') },
      { to: '/cardio',   label: 'Cardio',   Icon: RunIcon,      sub: 'Run, bike, swim, walk', value: s => fmt(Math.round(toDisplayDistance(s.cardioMiles)), getDistanceUnit()) },
      { to: '/skate',    label: 'Skate',    Icon: SkateIcon,    sub: 'Miles skated',          value: s => fmt(Math.round(toDisplayDistance(s.totalMiles)), getDistanceUnit()) },
      { to: '/strength', label: 'Strength', Icon: TargetIcon,   sub: 'Strength score & trends' },
    ],
  },
  life: {
    id: 'life', label: 'Life', blurb: 'Sleep, food, body, play',
    items: [
      { to: '/sleep',        label: 'Sleep',        Icon: MoonIcon,     sub: 'Hours & quality',      value: s => fmt(s.sleepAvg7, 'h avg') },
      { to: '/nutrition',    label: 'Nutrition',    Icon: UtensilsIcon, sub: 'Meals & macros' },
      { to: '/water',        label: 'Water',        Icon: DropletIcon,  sub: 'Daily hydration',      value: s => fmt(s.waterOzToday, 'oz today') },
      { to: '/mood',         label: 'Mood',         Icon: BrainIcon,    sub: 'How you feel',         value: s => fmt(s.moodAvg30, '/10 avg') },
      { to: '/measurements', label: 'Measurements', Icon: RulerIcon,    sub: 'Body composition',     value: s => fmt(s.latestWeight == null ? s.latestWeight : toDisplayWeight(s.latestWeight), getWeightUnit()) },
      { to: '/play',         label: 'Play',         Icon: GridIcon,     sub: 'Sports, games & hobbies' },
    ],
  },
  play: {
    id: 'play', label: 'Play', blurb: 'Sports, games, hobbies',
    items: [
      { to: '/hiking',       label: 'Hiking',       Icon: MountainIcon,   sub: 'Trails & elevation',   value: s => fmt(s.hikeMiles == null ? s.hikeMiles : toDisplayDistance(s.hikeMiles), getDistanceUnit()) },
      { to: '/books',        label: 'Books',        Icon: BookIcon,       sub: 'Reading log',          value: s => fmt(s.booksThisYear, 'this year') },
      { to: '/basketball',   label: 'Basketball',   Icon: BasketballIcon, sub: 'Box scores',           value: s => fmt(s.basketballGames, 'games') },
      { to: '/pickleball',   label: 'Pickleball',   Icon: TargetIcon,     sub: 'Wins & losses',        value: s => fmt(s.pickleballGames, 'games') },
      { to: '/golf',         label: 'Golf',         Icon: GolfIcon,       sub: 'Rounds & scorecards',  value: s => fmt(s.golfRounds, 'rounds') },
      { to: '/disc-golf',    label: 'Disc Golf',    Icon: DiscIcon,       sub: 'Rounds vs par',        value: s => fmt(s.discGolfRounds, 'rounds') },
      { to: '/chess',        label: 'Chess',        Icon: ChessIcon,      sub: 'Games & rating',       value: s => fmt(s.chessGames, 'games') },
      { to: '/pool',         label: 'Pool',         Icon: PoolIcon,       sub: 'Wins & losses',        value: s => fmt(s.poolGames, 'games') },
      { to: '/table-tennis', label: 'Table Tennis', Icon: TableTennisIcon, sub: 'Wins & losses' },
      { to: '/volleyball',   label: 'Volleyball',   Icon: VolleyballIcon, sub: 'Indoor & sand' },
      { to: '/spikeball',    label: 'Spikeball',    Icon: SpikeballIcon,  sub: 'Wins & losses' },
      { to: '/fortnite',     label: 'Fortnite',     Icon: GamepadIcon,    sub: 'Wins & kills',         value: s => fmt(s.winCount, 'wins') },
      { to: '/hobbies',      label: 'Hobbies',      Icon: HobbiesIcon,    sub: 'Everything else' },
    ],
  },
  you: {
    id: 'you', label: 'You', blurb: 'Quests, goals and settings',
    items: [
      { to: '/challenges',  label: 'Quests',      Icon: ZapIcon,      sub: 'Weekly, monthly & boss quests' },
      { to: '/profile',     label: 'Profile',     Icon: PersonIcon,   sub: 'Badges, skills & identity' },
      { to: '/badges',      label: 'Badges',      Icon: TrophyIcon,   sub: 'Earned and still locked' },
      { to: '/skills',      label: 'Skills',      Icon: ZapIcon,      sub: 'Seven skill trees' },
      { to: '/goals',       label: 'Goals',       Icon: TargetIcon,   sub: 'Set targets, earn XP' },
      { to: '/leaderboard', label: 'Leaderboard', Icon: CrownIcon,    sub: 'See how you rank' },
      { to: '/share',       label: 'Share Card',  Icon: ShareIcon,    sub: 'Export your progress card' },
      { to: '/settings',    label: 'Settings',    Icon: SettingsIcon, sub: 'Themes, sections & account' },
    ],
  },
}

/** Which bottom-nav tab owns a given pathname. Home and Stats are standalone. */
export function groupForPath(pathname: string): GroupId | 'home' | 'stats' | null {
  if (pathname === '/') return 'home'
  if (pathname.startsWith('/stats') || pathname.startsWith('/progress')) return 'stats'
  if (pathname === '/records') return 'train'
  if (pathname === '/more') return 'you'
  for (const g of Object.values(HUB_GROUPS)) {
    const owner = g.id === 'play' ? 'life' : g.id
    if (pathname === `/${g.id}`) return owner
    if (g.items.some(i => pathname === i.to || pathname.startsWith(i.to + '/'))) return owner
  }
  return null
}
