// Standalone /strength route — thin wrapper around StrengthTab.
// The main entry point is now the Strength Map tab inside /lifting.

import { useNavigate } from 'react-router-dom'
import { PageWrapper } from '../components/layout/PageWrapper'
import { StrengthTab } from '../components/StrengthTab'
import { usePageTitle } from '../hooks/usePageTitle'
import { ChevronLeftIcon } from '../components/ui/Icon'

export function Strength() {
  usePageTitle('Strength')
  const navigate = useNavigate()
  return (
    <>
      <header
        className="fixed top-0 left-0 right-0 flex items-center px-4 py-3 z-40 lg:hidden"
        style={{ background: 'var(--surface-0)', borderBottom: '1px solid var(--border-default)' }}
      >
        <button onClick={() => navigate(-1)} aria-label="Back" className="mr-2" style={{ color: 'var(--accent)', minWidth: 44, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer' }}><ChevronLeftIcon size={22} /></button>
        <span className="font-bold" style={{ color: 'var(--text-primary)', fontSize: 26, lineHeight: 1.1, letterSpacing: '-0.02em' }}>Strength Map</span>
      </header>
      <PageWrapper>
        <StrengthTab triggerLoad={true} />
      </PageWrapper>
    </>
  )
}
