import { GameLogPage } from '../components/GameLogPage'
import type { GameLogConfig } from '../components/GameLogPage'
import type { PickleballRow } from '../components/gamelog/rowTypes'
import { usePageTitle } from '../hooks/usePageTitle'
import { XP_RATES } from '../lib/xp'
import { TargetIcon } from '../components/ui/Icon'

const config: GameLogConfig<PickleballRow> = {
  table: 'pickleball_games',
  title: 'Pickleball',
  backTo: '/hobbies',
  Icon: TargetIcon,
  emptyTitle: 'No games logged yet',
  emptySub: 'Log your first pickleball game to start tracking wins and streaks.',
  logButtonLabel: 'Log Game',
  saveLabel: 'Save game',
  resultMode: 'winloss',
  hasScores: true,
  essentialChips: { key: 'game_type', label: 'Game Type', options: ['Singles', 'Doubles'] },
  essentialText: [{ key: 'partner', label: 'Partner', placeholder: 'Sam' }],
  optionalColumns: ['partner'],
  filterField: 'game_type',
  searchFields: ['opponent', 'partner', 'notes', 'game_type'],
  textFields: [
    { key: 'opponent', label: 'Opponent (optional)', placeholder: 'John' },
    { key: 'notes', label: 'Notes (optional)', placeholder: 'Great drop shots' },
  ],
  buildInsert: (d) => ({ partner: d.partner || null, opponent: d.opponent || null, notes: d.notes || null }),
  xp: (win) => XP_RATES.pickleball_game + (win ? XP_RATES.pickleball_win : 0),
  toast: (r) => (r === 'win' ? 'Dink master!' : 'Keep grinding!'),
  historyTag: (r) => r.game_type,
  historySub: (r) => (r.partner ? `With ${r.partner}` : r.opponent ? `vs ${r.opponent}` : null),
}

export function Pickleball() {
  usePageTitle('Pickleball')
  return <GameLogPage cfg={config} />
}
