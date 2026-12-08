import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../../store/useStore'
import { XP_RATES } from '../../lib/xp'
import {
  BasketballIcon, TargetIcon, GolfIcon, DiscIcon, VolleyballIcon, ChessIcon, PoolIcon, TableTennisIcon, SpikeballIcon,
  MountainIcon, BookIcon, GamepadIcon, HobbiesIcon, type IconComponent,
} from '../ui/Icon'
import { Kpi, Panel, PanelRow, ListRow } from '../stats-pages/desktopKit'
import { HubHeading } from './HubTiles'

interface SportTone { bg: string; fg: string }
const LIGHT = 'var(--surface-1)'
const INK = 'var(--color-ink)'

interface GameEvent { date: string; sport: string; win: boolean | null; detail: string; xp: number; draw?: boolean }

interface SportCard {
  key: string; label: string; to: string; Icon: IconComponent; tone: SportTone; sub: string; wins: number | null; barColor: string
}

const ALSO: { to: string; label: string; sub: string; Icon: IconComponent }[] = [
  { to: '/hiking', label: 'Hiking', sub: 'Trails and elevation', Icon: MountainIcon },
  { to: '/books', label: 'Books', sub: 'Reading log', Icon: BookIcon },
  { to: '/fortnite', label: 'Fortnite', sub: 'Wins and kills', Icon: GamepadIcon },
  { to: '/hobbies', label: 'Hobbies', sub: 'Everything else', Icon: HobbiesIcon },
]

export function PlayDesktop() {
  const raw = useStore(s => s.rawRows)

  const data = useMemo(() => {
    if (!raw) return null
    const year = String(new Date().getFullYear())
    const events: GameEvent[] = []
    const score = (a: number | null, b: number | null) => (a != null && b != null ? `${a}-${b}` : '')
    raw.pbRows.forEach(r => events.push({ date: r.date, sport: 'Pickleball', win: r.win, detail: score(r.my_score, r.opp_score), xp: XP_RATES.pickleball_game + (r.win ? XP_RATES.pickleball_win : 0) }))
    raw.vbRows.forEach(r => events.push({ date: r.date, sport: 'Volleyball', win: r.win, detail: r.format ?? '', xp: XP_RATES.volleyball_game + (r.win ? XP_RATES.volleyball_win : 0) }))
    raw.poolRows.forEach(r => events.push({ date: r.date, sport: 'Pool', win: r.win, detail: r.game_type ?? '', xp: XP_RATES.pool_game + (r.win ? XP_RATES.pool_win : 0) }))
    raw.ttRows.forEach(r => events.push({ date: r.date, sport: 'Table tennis', win: r.win, detail: score(r.my_score, r.opp_score), xp: XP_RATES.table_tennis_game + (r.win ? XP_RATES.table_tennis_win : 0) }))
    raw.sbRows.forEach(r => events.push({ date: r.date, sport: 'Spikeball', win: r.win, detail: '', xp: XP_RATES.spikeball_game + (r.win ? XP_RATES.spikeball_win : 0) }))
    raw.chessRows.forEach(r => events.push({
      date: r.date, sport: 'Chess', win: r.result === 'win' ? true : r.result === 'loss' ? false : null, draw: r.result === 'draw',
      detail: r.rating_after ? `rating ${r.rating_after}` : '', xp: XP_RATES.chess_game + (r.result === 'win' ? XP_RATES.chess_win : 0),
    }))
    raw.bbRows.forEach(r => events.push({ date: r.date, sport: 'Basketball', win: null, detail: `${r.points} pts`, xp: XP_RATES.basketball_session + (r.points ?? 0) * XP_RATES.basketball_per_point }))
    raw.golfRows.forEach(r => events.push({ date: r.date, sport: 'Golf', win: null, detail: String(r.score), xp: XP_RATES.golf_round }))
    raw.dgRows.forEach(r => events.push({ date: r.date, sport: 'Disc golf', win: null, detail: String(r.score), xp: XP_RATES.disc_golf_round }))

    const thisYear = events.filter(e => e.date.startsWith(year))
    const decided = events.filter(e => e.win !== null).sort((a, b) => b.date.localeCompare(a.date))
    const decidedYear = thisYear.filter(e => e.win !== null)
    const winRate = decidedYear.length ? Math.round((decidedYear.filter(e => e.win).length / decidedYear.length) * 100) : null
    let streak = 0
    const lead = decided[0]?.win
    for (const e of decided) { if (e.win === lead) streak++; else break }
    const peak = raw.chessRows.reduce((m, r) => Math.max(m, r.rating_after ?? 0), 0)
    const bestGolf = raw.golfRows.length ? Math.min(...raw.golfRows.map(r => r.score)) : null
    const bestDisc = raw.dgRows.length ? Math.min(...raw.dgRows.map(r => r.score - r.par)) : null

    const rec = (rows: { win: boolean }[]) => `${rows.filter(r => r.win).length}-${rows.filter(r => !r.win).length}`
    const wins = (rows: { win: boolean }[]) => rows.filter(r => r.win).length
    const chessWins = raw.chessRows.filter(r => r.result === 'win').length
    const lastRating = [...raw.chessRows].sort((a, b) => b.date.localeCompare(a.date)).find(r => r.rating_after)?.rating_after

    const cards: SportCard[] = [
      { key: 'pb', label: 'Pickleball', to: '/pickleball', Icon: TargetIcon, tone: { bg: 'var(--green)', fg: LIGHT }, sub: rec(raw.pbRows), wins: wins(raw.pbRows), barColor: 'var(--green)' },
      { key: 'bb', label: 'Basketball', to: '/basketball', Icon: BasketballIcon, tone: { bg: 'var(--cat-cardio)', fg: LIGHT }, sub: `${raw.bbRows.length} games`, wins: null, barColor: 'var(--cat-cardio)' },
      { key: 'golf', label: 'Golf', to: '/golf', Icon: GolfIcon, tone: { bg: 'var(--green)', fg: LIGHT }, sub: bestGolf != null ? `best ${bestGolf}` : 'no rounds', wins: null, barColor: 'var(--green)' },
      { key: 'dg', label: 'Disc golf', to: '/disc-golf', Icon: DiscIcon, tone: { bg: 'color-mix(in srgb, var(--green) 55%, var(--cat-cardio))', fg: LIGHT }, sub: bestDisc != null ? `best ${bestDisc > 0 ? '+' : ''}${bestDisc}` : 'no rounds', wins: null, barColor: 'var(--cat-cardio)' },
      { key: 'vb', label: 'Volleyball', to: '/volleyball', Icon: VolleyballIcon, tone: { bg: 'var(--cat-cardio)', fg: LIGHT }, sub: rec(raw.vbRows), wins: wins(raw.vbRows), barColor: 'var(--cat-cardio)' },
      { key: 'chess', label: 'Chess', to: '/chess', Icon: ChessIcon, tone: { bg: 'var(--tier-monthly)', fg: LIGHT }, sub: lastRating ? String(lastRating) : `${raw.chessRows.length} games`, wins: chessWins, barColor: 'var(--tier-monthly)' },
      { key: 'pool', label: 'Pool', to: '/pool', Icon: PoolIcon, tone: { bg: 'var(--accent)', fg: LIGHT }, sub: rec(raw.poolRows), wins: wins(raw.poolRows), barColor: 'var(--accent)' },
      { key: 'tt', label: 'Table tennis', to: '/table-tennis', Icon: TableTennisIcon, tone: { bg: 'var(--warning)', fg: INK }, sub: rec(raw.ttRows), wins: wins(raw.ttRows), barColor: 'var(--warning)' },
      { key: 'sb', label: 'Spikeball', to: '/spikeball', Icon: SpikeballIcon, tone: { bg: 'var(--green)', fg: LIGHT }, sub: rec(raw.sbRows), wins: wins(raw.sbRows), barColor: 'var(--green)' },
    ]
    const recent = [...events].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4)
    const winBars = cards.filter(c => c.wins != null && c.wins > 0).sort((a, b) => (b.wins ?? 0) - (a.wins ?? 0))
    const best = peak ? { label: 'Chess', value: String(peak) } : bestGolf != null ? { label: 'Golf', value: String(bestGolf) } : null
    return { cards, recent, winBars, games: thisYear.length, winRate, streak, lead, best }
  }, [raw])

  const cards = data?.cards ?? []
  const maxWins = Math.max(1, ...(data?.winBars ?? []).map(c => c.wins ?? 0))
  return (
    <>
      <HubHeading title="Play" sub={`${cards.length} sports and games${data ? ` / ${data.games} games this year` : ''}`} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 14, marginTop: 14 }}>
        <Kpi label="Games" value={data ? String(data.games) : '-'} size={30} />
        <Kpi label="Win rate" value={data?.winRate != null ? String(data.winRate) : '-'} unit={data?.winRate != null ? '%' : undefined} color="var(--green)" size={30} />
        <Kpi label="Streak" value={data && data.streak ? `${data.lead ? 'W' : 'L'}${data.streak}` : '-'} color="var(--accent)" size={30} />
        <Kpi label="Best game" value={data?.best ? `${data.best.label} ${data.best.value}` : '-'} color="var(--tier-monthly)" size={30} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, marginTop: 14 }}>
        {cards.map(c => (
          <Link key={c.key} to={c.to} aria-label={c.label}
            style={{ background: c.tone.bg, color: c.tone.fg, borderRadius: 22, padding: 18, height: 104, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', textDecoration: 'none' }}>
            <c.Icon size={30} color={c.tone.fg} />
            <div>
              <div style={{ fontSize: 22, fontWeight: 700 }}>{c.label}</div>
              <div className="font-mono" style={{ fontSize: 13, fontWeight: 500, opacity: 0.85 }}>{c.sub}</div>
            </div>
          </Link>
        ))}
      </div>
      <PanelRow cols="1fr 1fr">
        <Panel label="Recent" style={{ paddingBottom: 8 }}>
          <div style={{ marginTop: 6 }}>
            {(data?.recent ?? []).length === 0 && <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 10 }}>No games logged yet.</p>}
            {(data?.recent ?? []).map((e, i, arr) => {
              const card = cards.find(c => c.label === e.sport)
              const I = card?.Icon ?? TargetIcon
              return (
                <ListRow
                  key={`${e.sport}-${e.date}-${i}`}
                  icon={<I size={18} color={card?.tone.fg ?? LIGHT} />}
                  iconBg={card?.tone.bg}
                  title={`${e.sport}${e.win === true ? ' win' : e.win === false ? ' loss' : e.draw ? ' draw' : ''}`}
                  sub={e.detail || e.date}
                  right={`+${Math.round(e.xp)}`}
                  last={i === arr.length - 1}
                />
              )
            })}
          </div>
        </Panel>
        <Panel label="Wins by sport">
          {(data?.winBars ?? []).length === 0 && <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 10 }}>Win a game and it shows up here.</p>}
          {(data?.winBars ?? []).map(c => (
            <div key={c.key} style={{ margin: '9px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                <span>{c.label}</span><span className="font-mono">{c.wins}</span>
              </div>
              <div style={{ height: 8, borderRadius: 4, background: 'var(--border-default)', marginTop: 4 }}>
                <div style={{ width: `${((c.wins ?? 0) / maxWins) * 100}%`, height: 8, borderRadius: 4, background: c.barColor }} />
              </div>
            </div>
          ))}
        </Panel>
      </PanelRow>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12, marginTop: 14 }}>
        {ALSO.map(a => (
          <Link key={a.to} to={a.to} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 60, padding: '0 16px', background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, textDecoration: 'none' }}>
            <a.Icon size={20} color="var(--text-primary)" />
            <span>
              <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{a.label}</span>
              <span style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)' }}>{a.sub}</span>
            </span>
          </Link>
        ))}
      </div>
    </>
  )
}
