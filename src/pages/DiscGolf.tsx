import { GameLogPage } from '../components/GameLogPage'
import type { GameLogConfig } from '../components/GameLogPage'
import { VsParChart, vsParLabel, vsParColor } from '../components/gamelog/vsPar'
import { usePageTitle } from '../hooks/usePageTitle'
import { XP_RATES } from '../lib/xp'
import { DiscIcon } from '../components/ui/Icon'
import type { DiscGolfRound } from '../types'

const defaultPar = (holes: number) => (holes === 9 ? 27 : 54)

const config: GameLogConfig<DiscGolfRound> = {
  table: 'disc_golf_rounds',
  title: 'Disc Golf',
  backTo: '/hobbies',
  Icon: DiscIcon,
  emptyTitle: 'No rounds logged yet',
  emptySub: 'Log your first disc golf round to start tracking scores.',
  logButtonLabel: 'Log Round',
  resultMode: 'vs-par',
  noun: 'round',
  searchFields: ['course', 'notes'],
  searchPlaceholder: 'Search course, notes...',
  historyLabel: 'Round History',
  monthlyChart: false,
  vsPar: {
    scoreKey: 'score',
    parKey: 'par',
    holesKey: 'holes',
    titleKey: 'course',
    titleLabel: 'Course',
    titlePlaceholder: 'Papago Disc Golf',
    holesLabel: 'Holes',
    holesOptions: ['9', '18'],
    defaultHoles: '18',
    defaultPar,
    parPlaceholder: '54',
    scorePlaceholder: '56',
    notesPlaceholder: 'Wooded course, great weather…',
    xp: (diff) => XP_RATES.disc_golf_round + (diff < 0 ? Math.abs(diff) * XP_RATES.disc_golf_under_par : 0),
    toast: (diff) => (diff < 0 ? `${vsParLabel(diff)} Under par!` : `Round logged (${vsParLabel(diff)})`),
  },
  extraStats: [
    { label: 'Rounds', value: (rows) => rows.length || '—' },
    {
      label: 'Best',
      value: (rows) => rows.length ? vsParLabel(Math.min(...rows.map(r => r.score - r.par))) : '—',
      color: (rows) => rows.length ? vsParColor(Math.min(...rows.map(r => r.score - r.par))) : undefined,
    },
    { label: 'Under Par', value: (rows) => rows.filter(r => r.score < r.par).length || '—', color: 'var(--green)' },
  ],
  summary: (all) => {
    if (all.length === 0) return null
    const avg = Math.round(Math.round((all.reduce((a, r) => a + (r.score - r.par), 0) / all.length) * 10) / 10)
    return {
      left: `${all.length} round${all.length !== 1 ? 's' : ''}`,
      right: <span style={{ fontSize: 14, fontWeight: 700, color: vsParColor(avg) }}>Avg {vsParLabel(avg)}</span>,
    }
  },
  renderChart: (all) => <VsParChart rows={all} />,
}

export function DiscGolf() {
  usePageTitle('Disc Golf')
  return <GameLogPage cfg={config} />
}
