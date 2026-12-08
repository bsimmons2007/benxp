import { GameLogPage } from '../components/GameLogPage'
import { LedgerLineCard } from '../components/gamelog/charts'
import { formatDate } from '../lib/utils'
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
  saveLabel: 'Log round',
  saveLabelDesktop: 'Save round',
  alwaysOpen: true,
  tone: 'color-mix(in srgb, var(--cat-wellness) 45%, var(--color-ink))',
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
  heroSub: (all) => `best ${vsParLabel(Math.min(...all.map(r => r.score - r.par)))}`,
  desktopStats: (all) => {
    const diffs = all.map(r => r.score - r.par)
    const best = diffs.length ? Math.min(...diffs) : null
    const avg = diffs.length ? Math.round(diffs.reduce((a, b) => a + b, 0) / diffs.length) : null
    return [
      { label: 'Best', value: best !== null ? vsParLabel(best) : '—', color: best !== null ? vsParColor(best) : undefined },
      { label: 'Average', value: avg !== null ? vsParLabel(avg) : '—', color: avg !== null ? vsParColor(avg) : undefined },
      { label: 'Rounds', value: all.length || '—' },
      { label: 'Under par', value: diffs.filter(d => d < 0).length || '—', color: 'var(--green)' },
    ]
  },
  desktopChart: (all) => (
    <LedgerLineCard
      title="Score vs par"
      color="color-mix(in srgb, var(--cat-wellness) 45%, var(--color-ink))"
      zeroLine
      format={vsParLabel}
      data={[...all].reverse().slice(-12).map(r => ({ label: formatDate(r.date).slice(0, 6), value: r.score - r.par }))}
    />
  ),
}

export function DiscGolf() {
  usePageTitle('Disc Golf')
  return <GameLogPage cfg={config} />
}
