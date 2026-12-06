import { useState, useEffect } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { SECTION_DEFS, loadSectionOrder, loadHiddenSections } from '../../lib/sections'
import { SectionIcon, HomeIcon, DotsIcon, PlusIcon, DumbbellIcon, MoonIcon, TrendingIcon, PersonIcon } from '../ui/Icon'
import { loadNavLayout, groupForPath } from '../../lib/navGroups'
import { useNavStore } from '../../store/useNavStore'

export function BottomNav() {
  const [order,  setOrder]  = useState(() => loadSectionOrder())
  const [hidden, setHidden] = useState(() => loadHiddenSections())
  const [layout, setLayout] = useState(() => loadNavLayout())
  const { pathname } = useLocation()
  const openQuickLog = useNavStore(s => s.openQuickLog)

  useEffect(() => {
    function onUpdate() {
      setOrder(loadSectionOrder())
      setHidden(loadHiddenSections())
      setLayout(loadNavLayout())
    }
    window.addEventListener('sections-updated', onUpdate)
    window.addEventListener('prefs-hydrated', onUpdate)
    return () => {
      window.removeEventListener('sections-updated', onUpdate)
      window.removeEventListener('prefs-hydrated', onUpdate)
    }
  }, [])

  // Core sections only — the top of the user's section order. Everything else
  // stays reachable via the hamburger drawer (SideNav) and More.
  const CORE_TABS = 4
  const V2_TABS = [
    { to: '/',      label: 'Home',  Icon: HomeIcon,     id: 'home' },
    { to: '/train',  label: 'Train', Icon: DumbbellIcon, id: 'train' },
    { to: '/life',   label: 'Life',  Icon: MoonIcon,     id: 'life' },
    { to: '/stats',  label: 'Stats', Icon: TrendingIcon, id: 'stats' },
    { to: '/you',    label: 'You',   Icon: PersonIcon,   id: 'you' },
  ]
  const activeGroup = groupForPath(pathname)
  const tabs = [
    { to: '/',     label: 'Home', iconKey: '__home' },
    ...order
      .filter(key => !hidden.includes(key))
      .slice(0, CORE_TABS)
      .map(key => ({ to: SECTION_DEFS[key].path, label: SECTION_DEFS[key].label, iconKey: key })),
    { to: '/more', label: 'More', iconKey: '__more' },
  ]

  return (
    <>
    <button
      type="button"
      onClick={() => openQuickLog('open')}
      aria-label="Quick log"
      data-tutorial="quick-log-fab"
      className="md:hidden"
      style={{
        position: 'fixed', right: 16, bottom: 'calc(60px + env(safe-area-inset-bottom) + 14px)', zIndex: 41,
        width: 54, height: 54, borderRadius: 18, border: 'none', cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--accent)', color: 'var(--base-bg)',
        boxShadow: '0 6px 18px color-mix(in srgb, var(--accent) 35%, transparent)',
      }}
    >
      <PlusIcon size={24} />
    </button>
    <nav
      data-tutorial="bottom-nav"
      className="fixed bottom-0 left-0 right-0 flex justify-around items-start z-40 md:hidden"
      style={{
        background:    'var(--nav-bg)',
        borderTop:     '1px solid var(--border-faint)',
        height:        'calc(60px + env(safe-area-inset-bottom))',
        paddingTop:    6,
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {layout === 'v2' ? V2_TABS.map(tab => {
        const isActive = activeGroup === tab.id
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            className="flex flex-col items-center gap-0.5 px-1"
            style={{ color: isActive ? 'var(--accent)' : 'var(--text-tertiary)', minWidth: 48, textDecoration: 'none' }}
          >
            <span style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              height: 30, width: 46, borderRadius: 10,
              background: isActive ? 'var(--accent-subtle)' : 'transparent',
              transition: 'background 0.15s ease',
            }}>
              <tab.Icon size={20} />
            </span>
            <span style={{ fontSize: 11, fontWeight: isActive ? 700 : 500, letterSpacing: '0.02em', lineHeight: 1, maxWidth: 64, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tab.label}</span>
          </NavLink>
        )
      }) : tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.to === '/'}
          className="flex flex-col items-center gap-0.5 px-1"
          style={({ isActive }) => ({
            color:   isActive ? 'var(--accent)' : 'var(--text-tertiary)',
            minWidth: 48,
            textDecoration: 'none',
          })}
        >
          {({ isActive }) => (
            <>
              <span style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                height: 30, width: 46, borderRadius: 10,
                background: isActive ? 'var(--accent-subtle)' : 'transparent',
                transition: 'background 0.15s ease',
              }}>
                {tab.iconKey === '__home'
                  ? <HomeIcon size={20} />
                  : tab.iconKey === '__more'
                  ? <DotsIcon size={20} />
                  : <SectionIcon sectionKey={tab.iconKey} size={20} />
                }
              </span>
              <span style={{ fontSize: 11, fontWeight: isActive ? 700 : 500, letterSpacing: '0.02em', lineHeight: 1, maxWidth: 64, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {tab.label}
              </span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
    </>
  )
}
