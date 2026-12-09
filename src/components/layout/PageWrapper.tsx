import { useLocation } from 'react-router-dom'
import { useEffect, useRef, type ReactNode } from 'react'
import { animatePageEnter } from '../../lib/animations'

interface PageWrapperProps {
  children:   ReactNode
  noPadding?: boolean
}

export function PageWrapper({ children, noPadding = false }: PageWrapperProps) {
  const { pathname } = useLocation()
  const containerRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (containerRef.current) animatePageEnter(containerRef.current)
    // announce the new page to screen readers / keyboard users: move focus to the main landmark
    mainRef.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <main
      id="main"
      ref={mainRef}
      tabIndex={-1}
      className="page-main"
      style={{
        paddingTop:    'calc(72px + env(safe-area-inset-top))',
        paddingBottom: 'calc(100px + env(safe-area-inset-bottom))',
        paddingLeft:   noPadding ? 0 : 20,
        paddingRight:  noPadding ? 0 : 20,
        minHeight:     '100dvh',
        outline:       'none',
      }}
    >
      <div key={pathname} ref={containerRef}>
        {children}
      </div>
    </main>
  )
}
