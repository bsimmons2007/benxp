import { GameLogPage } from '../components/GameLogPage'
import type { GameLogConfig } from '../components/GameLogPage'
import { usePageTitle } from '../hooks/usePageTitle'
import { formatDate } from '../lib/utils'
import { XP_RATES } from '../lib/xp'
import { ChessIcon } from '../components/ui/Icon'
import type { ChessRow } from '../components/gamelog/rowTypes'

const TIME_CONTROLS = ['Bullet', 'Blitz', 'Rapid', 'Classical']

const count = (rows: ChessRow[], r: ChessRow['result']) => rows.filter(g => g.result === r).length

const config: GameLogConfig<ChessRow> = {
  table: 'chess_games',
  title: 'Chess',
  backTo: '/hobbies',
  Icon: ChessIcon,
  emptyTitle: 'No games logged yet',
  emptySub: 'Log games and your rating to track your ELO progression over time.',
  logButtonLabel: 'Log Game',
  saveLabel: 'Save game',
  resultMode: 'wdl',
  alwaysOpen: true,
  tone: 'color-mix(in srgb, var(--cat-gaming) 70%, var(--color-ink))',
  lastUsedPrefix: 'chess',
  essentialSelects: [
    { key: 'time_control', label: 'Time', options: TIME_CONTROLS },
  ],
  essentialText: [{ key: 'opponent_rating', label: 'Opponent ELO', placeholder: '1310', type: 'number' }],
  optionalColumns: ['opponent_rating'],
  selectField: { key: 'color', label: 'Color', options: ['White', 'Black'] },
  filterField: 'time_control',
  ratingField: {
    key: 'rating_after',
    formLabel: 'Rating after game (optional)',
    editLabel: 'Rating After',
    placeholder: '1240',
    heroLabel: 'Current Rating',
    trendTitle: 'Rating Trend',
    tooltipLabel: 'Rating',
  },
  textFields: [
    { key: 'opponent', label: 'Opponent (optional)', placeholder: 'GrandmasterFox' },
    { key: 'opening', label: 'Opening (optional)', placeholder: 'Sicilian Defense' },
    { key: 'notes', label: 'Notes (optional)', placeholder: 'Blundered the queen on move 22…' },
  ],
  buildInsert: (d) => ({
    opponent_rating: d.opponent_rating ? parseInt(d.opponent_rating) : null,
    opponent: d.opponent || null,
    opening: d.opening || null,
    notes: d.notes || null,
  }),
  xp: (_win, r) => XP_RATES.chess_game + (r === 'win' ? XP_RATES.chess_win : 0) + (r === 'draw' ? XP_RATES.chess_draw : 0),
  toast: (r) => (r === 'win' ? 'Checkmate!' : r === 'draw' ? 'Draw logged' : 'Game logged'),
  searchFields: ['opponent', 'opening', 'notes', 'time_control'],
  searchPlaceholder: 'Search opponent, opening, notes...',
  historyLabel: 'Game History',
  monthlyChart: false,
  statColumns: 4,
  nonWinIcon: ChessIcon,
  extraStats: [
    { label: 'Wins',   value: (rows) => count(rows, 'win'),  color: 'var(--green)' },
    { label: 'Draws',  value: (rows) => count(rows, 'draw'), color: 'var(--warning)' },
    { label: 'Losses', value: (rows) => count(rows, 'loss'), color: 'var(--red)' },
    { label: 'Win %',  value: (rows) => rows.length ? `${Math.round((count(rows, 'win') / rows.length) * 100)}%` : '—', color: 'var(--accent)' },
  ],
  heroSub: (all) => { const r = all.find(g => g.rating_after != null)?.rating_after; return r ? `rating ${r}` : `${all.length} games` },
  desktopStats: (all) => {
    const rated = all.filter(g => g.rating_after != null)
    const w = count(all, 'win'), l = count(all, 'loss'), d = count(all, 'draw')
    let streak = 0
    for (const g of all) { if (g.result === 'win') streak++; else break }
    return [
      { label: 'Rating', value: rated[0]?.rating_after ?? '—', color: 'var(--cat-gaming)' },
      { label: 'Record', value: all.length ? `${w}-${l}${d ? `-${d}` : ''}` : '—' },
      { label: 'Streak', value: streak ? `W${streak}` : '—', color: 'var(--accent)' },
      { label: 'Peak', value: rated.length ? Math.max(...rated.map(g => g.rating_after as number)) : '—' },
    ]
  },
  rowTitle: (g, label) => (g.opponent_rating ? `${label} vs ${g.opponent_rating}` : label),
  rowRight: (g, all) => {
    if (g.rating_after == null) return undefined
    const older = all.slice(all.findIndex(x => x.id === g.id) + 1).find(x => x.rating_after != null)
    if (!older) return g.rating_after
    const delta = g.rating_after - (older.rating_after as number)
    return delta > 0 ? `+${delta}` : String(delta)
  },
  summary: (all) => {
    if (all.length === 0) return null
    let streak = 0
    for (const g of all) { if (g.result === 'win') streak++; else break }
    return {
      left: `${all.length} games`,
      right: streak > 1 ? <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--green)' }}>{streak} win streak</span> : undefined,
    }
  },
  historyTag: (g) => (
    <>
      {g.time_control}
      {g.color && <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--text-secondary)', background: 'var(--surface-2)', padding: '1px 5px', borderRadius: 4 }}>{g.color}</span>}
    </>
  ),
  historySub: (g) => (g.opening || g.opponent) ? (
    <>
      {g.opening && <p>{g.opening}</p>}
      {g.opponent && <p>vs {g.opponent}</p>}
    </>
  ) : null,
  historyRight: (g) => g.rating_after ? <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{g.rating_after}</p> : null,
  editTitle: (g) => `${formatDate(g.date)} — ${g.time_control}`,
}

export function Chess() {
  usePageTitle('Chess')
  return <GameLogPage cfg={config} />
}
