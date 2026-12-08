import { lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { usePageTitle } from '../hooks/usePageTitle'

// Each tab is its own chunk — a visit to one view doesn't pay for the others.
const WeeklyContent    = lazy(() => import('./Weekly').then(m => ({ default: m.WeeklyContent })))
const MonthlyContent   = lazy(() => import('./Monthly').then(m => ({ default: m.MonthlyContent })))
const YearlyContent    = lazy(() => import('./Yearly').then(m => ({ default: m.YearlyContent })))
const XPHistoryContent = lazy(() => import('./XPHistory').then(m => ({ default: m.XPHistoryContent })))
const StatsOverview   = lazy(() => import('../components/stats/StatsOverview').then(m => ({ default: m.StatsOverview })))
const PRFeedContent    = lazy(() => import('./PRFeed').then(m => ({ default: m.PRFeedContent })))

type TabId = 'overview' | 'week' | 'month' | 'year' | 'history' | 'prs'

const TABS: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'All' },
  { id: 'week',    label: 'Week' },
  { id: 'month',   label: 'Month' },
  { id: 'year',    label: 'Year' },
  { id: 'history', label: 'History' },
  { id: 'prs',     label: 'PRs' },
]

export function Progress() {
  usePageTitle('Stats')
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: TabId = TABS.some(t => t.id === raw) ? raw as TabId : 'overview'

  return (
    <>
      <TopBar title="Stats" />
      <PageWrapper>

        <div role="tablist" className="flex gap-1.5 mb-4 xl:flex-wrap" style={{ overflowX: 'auto', scrollbarWidth: 'none' }}>
          {TABS.map(t => {
            const on = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setParams({ tab: t.id }, { replace: true })}
                style={{
                  flexShrink: 0, minHeight: 44, padding: '0 16px', borderRadius: 22, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                  background: on ? 'var(--text-primary)' : 'transparent',
                  color: on ? 'var(--surface-0)' : 'var(--text-primary)',
                  border: `1.5px solid ${on ? 'var(--text-primary)' : 'var(--border-default)'}`,
                }}
              >
                {t.label}
              </button>
            )
          })}
        </div>

        <div className="xl:max-w-[1100px]">
        <Suspense fallback={null}>
          {tab === 'overview' && <StatsOverview />}
          {tab === 'week'    && <WeeklyContent />}
          {tab === 'month'   && <MonthlyContent />}
          {tab === 'year'    && <YearlyContent />}
          {tab === 'history' && <XPHistoryContent />}
          {tab === 'prs'     && <PRFeedContent />}
        </Suspense>
        </div>

      </PageWrapper>
    </>
  )
}
