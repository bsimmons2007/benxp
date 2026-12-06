import { useState } from 'react'
import { Card } from '../ui/Card'
import { loadNavLayout, saveNavLayout, type NavLayout } from '../../lib/navGroups'

export function NavigationCard() {
  const [navLayout, setNavLayout] = useState<NavLayout>(loadNavLayout)

  return (
    <Card className="mb-2">
      <div className="flex items-center justify-between py-2 gap-3">
        <div>
          <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Navigation</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {navLayout === 'v2' ? 'Home, Train, Life, Stats, You' : 'Classic: your own section tabs'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => { const next = navLayout === 'v2' ? 'classic' : 'v2'; setNavLayout(next); saveNavLayout(next) }}
          className="text-xs font-semibold"
          style={{ padding: '10px 14px', borderRadius: 8, cursor: 'pointer', background: 'var(--accent-subtle)', border: '1px solid var(--accent-dim)', color: 'var(--accent)' }}
        >
          Switch to {navLayout === 'v2' ? 'classic' : 'new'}
        </button>
      </div>
    </Card>
  )
}
