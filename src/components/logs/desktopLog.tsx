import type { ReactNode } from 'react'

export interface DesktopStat {
  label: string
  value: ReactNode
  unit?: string
  color?: string
}

interface DesktopLogHeaderProps {
  title: string
  sub?: string
  stats?: DesktopStat[]
  action?: ReactNode
}

/** Desktop (>=1280px) page head: big title, mono subline, and a row of stat cards. Hidden on phones. */
export function DesktopLogHeader({ title, sub, stats, action }: DesktopLogHeaderProps) {
  return (
    <div className="hidden xl:block" style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 34, lineHeight: 1, letterSpacing: '-0.03em', color: 'var(--text-primary)', margin: 0 }}>{title}</h1>
          {sub && (
            <div className="font-mono" style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginTop: 6, letterSpacing: '0.08em', textTransform: 'uppercase' }}>{sub}</div>
          )}
        </div>
        {action}
      </div>
      {stats && stats.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(stats.length, 4)}, minmax(0, 1fr))`, gap: 14, marginTop: 20 }}>
          {stats.map(st => (
            <div key={st.label} style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 16, minWidth: 0 }}>
              <div className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>{st.label}</div>
              <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 34, lineHeight: 1.05, letterSpacing: '-0.02em', color: st.color ?? 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {st.value}
                {st.unit && <span className="font-mono" style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginLeft: 3, letterSpacing: 0 }}>{st.unit}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Wraps a phone-only block (e.g. the LogHero band) so it disappears at >=1280px. */
export function PhoneOnly({ children }: { children: ReactNode }) {
  return <div className="xl:hidden">{children}</div>
}

interface LogColumnsProps {
  /** Renders first on phones, right-hand column on wide screens (forms, extras). */
  side: ReactNode
  /** Renders second on phones, left-hand column on wide screens (charts, history). */
  main: ReactNode
  /** Phones: show `main` before `side` (default shows `side` first). */
  mainFirst?: boolean
  /** Desktop shows only `side` (main is phone-only), so skip the two-column grid at 2xl. */
  sideOnlyDesktop?: boolean
}

/** Single column on phones and narrow desktops; two columns (main | side) at >=1536px. */
export function LogColumns({ side, main, mainFirst, sideOnlyDesktop }: LogColumnsProps) {
  if (sideOnlyDesktop) {
    return (
      <div className="flex flex-col">
        <div className={`min-w-0${mainFirst ? ' order-2' : ''}`}>{side}</div>
        <div className={`min-w-0 xl:hidden${mainFirst ? ' order-1' : ''}`}>{main}</div>
      </div>
    )
  }
  return (
    <div className="flex flex-col 2xl:grid 2xl:items-start 2xl:gap-4 2xl:grid-cols-[1.4fr_1fr]">
      <div className={`min-w-0 2xl:order-2 2xl:col-start-2 2xl:row-start-1${mainFirst ? ' order-2' : ''}`}>{side}</div>
      <div className={`min-w-0 2xl:order-1 2xl:col-start-1 2xl:row-start-1${mainFirst ? ' order-1' : ''}`}>{main}</div>
    </div>
  )
}
