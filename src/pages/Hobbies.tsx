import { useMemo } from 'react'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { useStore } from '../store/useStore'
import { usePageTitle } from '../hooks/usePageTitle'
import { BasketballIcon, GamepadIcon, TargetIcon, GolfIcon, DiscIcon, MountainIcon, TableTennisIcon, ChessIcon, VolleyballIcon, SpikeballIcon, PoolIcon, type IconComponent } from '../components/ui/Icon'
import { HubHeading, HubGrid, HubTile, HUB_TONES } from '../components/hubs/HubTiles'
import { PlayDesktop } from '../components/hubs/DesktopPlay'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { toDisplayDistance, getDistanceUnit } from '../lib/units'

// ── Main page ─────────────────────────────────────────────────────────────────

export function Hobbies() {
  usePageTitle('Hobbies')
  const desktop = useIsDesktop()
  const rawRows = useStore(s => s.rawRows)

  // Derived from the store's rawRows — no per-page queries (null = still loading)
  const stats = useMemo(() => {
    if (!rawRows) return null
    const wins = (rows: { win: boolean }[]) => rows.filter(r => r.win).length
    const hikeMiles = rawRows.hikeRows.reduce((s, r) => s + Number(r.distance_miles), 0)
    return {
      bbSessions: rawRows.bbRows.length,
      fnWins:     wins(rawRows.gameRows),
      pbWins:     wins(rawRows.pbRows),
      golfRounds: rawRows.golfRows.length,
      dgRounds:   rawRows.dgRows.length,
      hikeMiles:  Math.round(toDisplayDistance(hikeMiles) * 10) / 10,
      ttWins:     wins(rawRows.ttRows),
      chessGames: rawRows.chessRows.length,
      vbWins:     wins(rawRows.vbRows),
      sbWins:     wins(rawRows.sbRows),
      poolWins:   wins(rawRows.poolRows),
    }
  }, [rawRows])

  const bbSessions = stats?.bbSessions ?? null
  const fnWins     = stats?.fnWins     ?? null
  const pbWins     = stats?.pbWins     ?? null
  const golfRounds = stats?.golfRounds ?? null
  const dgRounds   = stats?.dgRounds   ?? null
  const hikeMiles  = stats?.hikeMiles  ?? null
  const ttWins     = stats?.ttWins     ?? null
  const chessGames = stats?.chessGames ?? null
  const vbWins     = stats?.vbWins     ?? null
  const sbWins     = stats?.sbWins     ?? null
  const poolWins   = stats?.poolWins   ?? null

  const items: { Icon: IconComponent; label: string; sub: string; path: string; unit: string; value: number | null }[] = [
    { Icon: ChessIcon,      label: 'Chess',        sub: 'ELO rating trend, W/D/L record',      path: '/chess',        unit: 'games',    value: chessGames },
    { Icon: DiscIcon,       label: 'Disc Golf',    sub: 'Score vs par, course history',        path: '/disc-golf',    unit: 'rounds',   value: dgRounds },
    { Icon: GamepadIcon,    label: 'Fortnite',     sub: 'Wins, kill streaks & placement',      path: '/fortnite',     unit: 'wins',     value: fnWins },
    { Icon: GolfIcon,       label: 'Golf',         sub: 'Score vs par, putts & rounds',        path: '/golf',         unit: 'rounds',   value: golfRounds },
    { Icon: MountainIcon,   label: 'Hiking',       sub: 'Trails, miles & elevation gain',      path: '/hiking',       unit: getDistanceUnit() === 'km' ? 'km' : 'miles',    value: hikeMiles },
    { Icon: BasketballIcon, label: 'Basketball',   sub: 'Shot charts, box scores & streaks',   path: '/basketball',   unit: 'sessions', value: bbSessions },
    { Icon: TargetIcon,     label: 'Pickleball',   sub: 'Wins, scores & win rate',             path: '/pickleball',   unit: 'wins',     value: pbWins },
    { Icon: PoolIcon,       label: 'Pool',         sub: '8-Ball, 9-Ball, break & runs',        path: '/pool',         unit: 'wins',     value: poolWins },
    { Icon: SpikeballIcon,  label: 'Spikeball',    sub: 'Wins, scores & partner tracking',     path: '/spikeball',    unit: 'wins',     value: sbWins },
    { Icon: TableTennisIcon, label: 'Table Tennis', sub: 'Games, win rate & streak',           path: '/table-tennis', unit: 'wins',     value: ttWins },
    { Icon: VolleyballIcon, label: 'Volleyball',   sub: 'Indoor & sand, wins, sets & stats',   path: '/volleyball',   unit: 'wins',     value: vbWins },
  ]

  return (
    <>
      <TopBar title="Hobbies" />
      <PageWrapper>
        {desktop ? <PlayDesktop /> : <>
        <HubHeading title="Play" sub="Sports, games, hobbies" />
        <HubGrid desktopCols={4}>
          {items.map((it, i) => (
            <HubTile
              key={it.path}
              to={it.path}
              label={it.label}
              sub={it.sub}
              value={it.value == null ? null : `${it.value} ${it.unit}`}
              Icon={it.Icon}
              tone={HUB_TONES[i % HUB_TONES.length]}
              height={120}
              wide={i === 0}
            />
          ))}
        </HubGrid>
        </>}
      </PageWrapper>
    </>
  )
}
