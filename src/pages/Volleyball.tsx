import { GameLogPage } from '../components/GameLogPage'
import { LedgerBarsCard } from '../components/gamelog/charts'
import { formatDate } from '../lib/utils'
import type { GameLogConfig } from '../components/GameLogPage'
import { usePageTitle } from '../hooks/usePageTitle'
import { XP_RATES } from '../lib/xp'
import { VolleyballIcon } from '../components/ui/Icon'
import type { VolleyballSession } from '../types'

const int = (v: string | undefined) => (v ? parseInt(v) : null)

const config: GameLogConfig<VolleyballSession> = {
  table: 'volleyball_sessions',
  title: 'Volleyball',
  backTo: '/hobbies',
  Icon: VolleyballIcon,
  emptyTitle: 'No games logged yet',
  emptySub: 'Log your first volleyball game to start tracking.',
  logButtonLabel: 'Log Game',
  saveLabel: 'Save',
  resultMode: 'winloss',
  tone: 'var(--cat-cardio)',
  xp: (win) => XP_RATES.volleyball_game + (win ? XP_RATES.volleyball_win : 0),
  variants: {
    key: 'format',
    options: [
      {
        key: 'Indoor',
        label: 'Indoor',
        emptySub: 'Log your first indoor volleyball game to start tracking.',
        scorePair: { aKey: 'sets_won', bKey: 'sets_lost', aLabel: 'Sets Won', bLabel: 'Sets Lost', aPlaceholder: '3', bPlaceholder: '1', showInHistory: false },
        textFields: [
          { key: 'aces', label: 'Aces', placeholder: '0', type: 'number', group: 'stats' },
          { key: 'kills', label: 'Kills', placeholder: '0', type: 'number', group: 'stats' },
          { key: 'blocks', label: 'Blocks', placeholder: '0', type: 'number', group: 'stats' },
          { key: 'digs', label: 'Digs', placeholder: '0', type: 'number', group: 'stats' },
          { key: 'assists', label: 'Assists', placeholder: '0', type: 'number', group: 'stats' },
          { key: 'opponent', label: 'Opponent (optional)', placeholder: 'Team name…' },
          { key: 'notes', label: 'Notes (optional)', placeholder: 'Gym, tournament…' },
        ],
        buildInsert: (d) => ({
          aces: int(d.aces), kills: int(d.kills), blocks: int(d.blocks), digs: int(d.digs), assists: int(d.assists),
          opponent: d.opponent || null,
          notes: d.notes || null,
        }),
        toast: (r) => (r === 'win' ? 'Spike!' : 'Keep grinding!'),
        historySub: (g) => (g.sets_won != null && g.sets_lost != null ? `${g.sets_won}—${g.sets_lost} sets` : 'Indoor'),
      },
      {
        key: 'Sand',
        label: 'Beach',
        emptySub: 'Log your first beach volleyball game to start tracking.',
        scorePair: { aKey: 'my_score', bKey: 'opp_score', aLabel: 'My Score', bLabel: 'Opp Score', aPlaceholder: '21', bPlaceholder: '18' },
        textFields: [
          { key: 'partner', label: 'Partner (optional)', placeholder: 'Name…' },
          { key: 'opponent', label: 'Opponent (optional)', placeholder: 'Team…' },
          { key: 'notes', label: 'Notes (optional)', placeholder: 'Location, tournament…' },
        ],
        buildInsert: (d) => ({
          partner: d.partner || null,
          opponent: d.opponent || null,
          notes: d.notes || null,
        }),
        toast: (r) => (r === 'win' ? 'Beach winner!' : 'Keep grinding!'),
        historySub: (g) => (g.partner ? `w/ ${g.partner}` : 'Beach'),
      },
      {
        key: 'Grass',
        label: 'Grass',
        emptySub: 'Log your first grass volleyball game to start tracking.',
        scorePair: { aKey: 'my_score', bKey: 'opp_score', aLabel: 'My Score', bLabel: 'Opp Score', aPlaceholder: '21', bPlaceholder: '18' },
        textFields: [
          { key: 'partner', label: 'Partner (optional)', placeholder: 'Name…' },
          { key: 'opponent', label: 'Opponent (optional)', placeholder: 'Team…' },
          { key: 'notes', label: 'Notes (optional)', placeholder: 'Park, tournament…' },
        ],
        buildInsert: (d) => ({
          partner: d.partner || null,
          opponent: d.opponent || null,
          notes: d.notes || null,
        }),
        toast: (r) => (r === 'win' ? 'Grass winner!' : 'Keep grinding!'),
        historySub: (g) => (g.partner ? `w/ ${g.partner}` : 'Grass'),
      },
    ],
  },
  toast: (r) => (r === 'win' ? 'Win!' : 'Keep grinding!'),
  extraStats: [
    {
      label: 'Record',
      value: (rows) => rows.length ? `${rows.filter(r => r.win).length}-${rows.filter(r => !r.win).length}` : '—',
    },
    { label: 'Aces', value: (rows) => rows.reduce((a, r) => a + (r.aces ?? 0), 0) || '—' },
    {
      label: 'Win %',
      value: (rows) => rows.length ? `${Math.round((rows.filter(r => r.win).length / rows.length) * 100)}%` : '—',
    },
    { label: 'Sessions', value: (rows) => rows.length || '—' },
  ],
  heroSub: (all) => `${all.filter(r => r.win).length}-${all.filter(r => !r.win).length} record`,
  desktopChart: (all) => {
    const sets = all.some(r => r.sets_won != null)
    return (
      <LedgerBarsCard
        title={sets ? 'Sets won per session' : 'Points per session'}
        color="var(--cat-cardio)"
        data={[...all].reverse().slice(-8).map(r => ({ label: formatDate(r.date).slice(0, 6), value: (sets ? r.sets_won : r.my_score) ?? 0 }))}
      />
    )
  },
}

export function Volleyball() {
  usePageTitle('Volleyball')
  return <GameLogPage cfg={config} />
}
