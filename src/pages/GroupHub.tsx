import { Link } from 'react-router-dom'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Card } from '../components/ui/Card'
import { ChevronRightIcon } from '../components/ui/Icon'
import { useStats } from '../hooks/useStats'
import { usePageTitle } from '../hooks/usePageTitle'
import { HUB_GROUPS, type GroupId } from '../lib/navGroups'

export function GroupHub({ group }: { group: GroupId }) {
  const g = HUB_GROUPS[group]
  const { stats } = useStats()
  usePageTitle(g.label)
  return (
    <>
      <TopBar title={g.label} />
      <PageWrapper>
        <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 12 }}>{g.blurb}</p>
        <div className="flex flex-col gap-2">
          {g.items.map(item => {
            const live = item.value?.(stats) ?? null
            return (
              <Link key={item.to} to={item.to} style={{ textDecoration: 'none' }}>
                <Card className="card-hover" style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 10, flexShrink: 0,
                      background: 'var(--surface-2)', border: '1px solid var(--border-subtle)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <item.Icon size={18} color="var(--text-secondary)" />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{item.label}</p>
                      <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>{item.sub}</p>
                    </div>
                    {live && <span className="font-mono" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', flexShrink: 0 }}>{live}</span>}
                    <ChevronRightIcon size={16} color="var(--text-disabled)" />
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      </PageWrapper>
    </>
  )
}
