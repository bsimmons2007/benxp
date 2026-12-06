import { useEffect, useState } from 'react'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { SECTION_DEFS, loadSectionOrder, loadHiddenSections } from '../../lib/sections'
import { useStore } from '../../store/useStore'
import { useNavStore } from '../../store/useNavStore'
import { getLevelTitle } from '../../lib/xp'
import { SectionIcon, HomeIcon, PersonIcon, TargetIcon, CalendarIcon, DotsIcon, SettingsIcon } from '../ui/Icon'
import { loadNavLayout, groupForPath } from '../../lib/navGroups'
import { DumbbellIcon, MoonIcon, TrendingIcon } from '../ui/Icon'
import { Mark } from '../brand/Mark'
import { Wordmark } from '../brand/Wordmark'

const SECONDARY_LINKS = [
  { to: '/profile',  label: 'Profile',  iconKey: '__person'   },
  { to: '/goals',    label: 'Goals',    iconKey: '__target'   },
  { to: '/progress', label: 'Progress', iconKey: '__calendar' },
  { to: '/more',     label: 'More',     iconKey: '__more'     },
]


function NavIcon({ iconKey, color, size = 18 }: { iconKey: string; color: string; size?: number }) {
  if (iconKey === '__home')     return <HomeIcon     size={size} color={color} />
  if (iconKey === '__person')   return <PersonIcon   size={size} color={color} />
  if (iconKey === '__target')   return <TargetIcon   size={size} color={color} />
  if (iconKey === '__calendar') return <CalendarIcon size={size} color={color} />
  if (iconKey === '__more')     return <DotsIcon     size={size} color={color} />
  if (iconKey === '__train')    return <DumbbellIcon size={size} color={color} />
  if (iconKey === '__life')     return <MoonIcon     size={size} color={color} />
  if (iconKey === '__stats')    return <TrendingIcon size={size} color={color} />
  if (iconKey === '__you')      return <PersonIcon   size={size} color={color} />
  return <SectionIcon sectionKey={iconKey} size={size} color={color} />
}

function DesktopNavItem({ to, label, iconKey, active }: { to: string; label: string; iconKey: string; active?: boolean }) {
  return (
    <div className="sidenav-item">
      <NavLink
        to={to}
        end={to === '/'}
        aria-label={label}
        className="sidenav-icon-btn"
        style={({ isActive: a }) => { const isActive = active ?? a; return {
          color:      isActive ? 'var(--accent)' : 'var(--text-secondary)',
          background: isActive ? 'var(--accent-subtle, rgba(245,166,35,0.1))' : 'transparent',
        } }}
      >
        {({ isActive: a }) => (
          <NavIcon iconKey={iconKey} color={(active ?? a) ? 'var(--accent)' : 'var(--text-secondary)'} />
        )}
      </NavLink>
      <span className="sidenav-flyout">{label}</span>
    </div>
  )
}

const mobileLink = (isActive: boolean): React.CSSProperties => ({
  display: 'flex', alignItems: 'center', gap: 10,
  padding: '8px 12px', borderRadius: 10, textDecoration: 'none',
  background: isActive ? 'var(--accent-subtle, rgba(245,166,35,0.1))' : 'transparent',
  color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
  fontWeight: isActive ? 600 : 400, fontSize: 13,
  transition: 'background 0.15s ease',
})

export function SideNav() {
  const navigate   = useNavigate()
  const location   = useLocation()
  const [order,  setOrder]  = useState(() => loadSectionOrder())
  const [hidden, setHidden] = useState(() => loadHiddenSections())
  const [layout, setLayout] = useState(() => loadNavLayout())
  const { level, progress } = useStore()
  const isOpen   = useNavStore(s => s.navOpen)
  const closeNav = useNavStore(s => s.closeNav)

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

  useEffect(() => { closeNav() }, [location.pathname]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') closeNav() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [closeNav])

  const v2 = layout === 'v2'
  const activeGroup = groupForPath(location.pathname)
  const mainTabs: { to: string; label: string; iconKey: string; active?: boolean }[] = v2 ? [
    { to: '/',      label: 'Home',  iconKey: '__home',  active: activeGroup === 'home' },
    { to: '/train', label: 'Train', iconKey: '__train', active: activeGroup === 'train' },
    { to: '/life',  label: 'Life',  iconKey: '__life',  active: activeGroup === 'life' },
    { to: '/stats', label: 'Stats', iconKey: '__stats', active: activeGroup === 'stats' },
    { to: '/you',   label: 'You',   iconKey: '__you',   active: activeGroup === 'you' || activeGroup === 'play' },
  ] : [
    { to: '/', label: 'Home', iconKey: '__home' },
    ...order.filter(k => !hidden.includes(k)).map(k => ({
      to: SECTION_DEFS[k].path, label: SECTION_DEFS[k].label, iconKey: k,
    })),
  ]
  const secondary = v2 ? [] : SECONDARY_LINKS

  return (
    <>
      {/* ── DESKTOP: persistent 64px icon strip ─────────────── */}
      <aside
        className="hidden md:flex"
        style={{
          position: 'fixed', top: 0, left: 0, height: '100%', width: 64,
          zIndex: 49, flexDirection: 'column', alignItems: 'center',
          background: 'var(--nav-bg)', borderRight: '1px solid var(--border-faint)',
          paddingTop: 10, paddingBottom: 12,
        }}
      >
        {/* Logo mark */}
        <div className="sidenav-item" style={{ marginBottom: 2 }}>
          <button
            onClick={() => navigate('/')}
            aria-label="YouXP home"
            className="sidenav-icon-btn"
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          >
            <Mark size={22} />
          </button>
          <span className="sidenav-flyout" style={{ fontWeight: 600 }}>
            Lv {level} · {getLevelTitle(level)}
          </span>
        </div>

        {/* XP mini-bar */}
        <div style={{ width: 32, height: 2, borderRadius: 1, background: 'var(--border)', overflow: 'hidden', marginBottom: 10 }}>
          <div style={{ height: '100%', width: `${Math.round(progress * 100)}%`, background: 'var(--accent)', transition: 'width 0.4s ease' }} />
        </div>

        {/* Main nav items */}
        <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, width: '100%' }}>
          {mainTabs.map(tab => (
            <DesktopNavItem key={tab.to} to={tab.to} label={tab.label} iconKey={tab.iconKey} active={tab.active} />
          ))}

          <div style={{ height: 1, width: 32, background: 'var(--border-faint)', margin: '6px auto' }} />

          {secondary.map(link => (
            <DesktopNavItem key={link.to} to={link.to} label={link.label} iconKey={link.iconKey} />
          ))}
        </nav>

        {/* Settings */}
        <div className="sidenav-item">
          <NavLink
            to="/settings"
            aria-label="Settings"
            className="sidenav-icon-btn"
            style={({ isActive }) => ({
              color:      isActive ? 'var(--accent)' : 'var(--text-secondary)',
              background: isActive ? 'var(--accent-subtle, rgba(245,166,35,0.1))' : 'transparent',
            })}
          >
            {({ isActive }) => (
              <SettingsIcon size={18} color={isActive ? 'var(--accent)' : 'var(--text-secondary)'} />
            )}
          </NavLink>
          <span className="sidenav-flyout">Settings</span>
        </div>
      </aside>

      {/* ── MOBILE: backdrop ────────────────────────────────── */}
      <div
        onClick={closeNav}
        className="md:hidden"
        style={{
          position: 'fixed', inset: 0, zIndex: 48,
          background: 'var(--overlay)',
          opacity: isOpen ? 1 : 0,
          pointerEvents: isOpen ? 'auto' : 'none',
          transition: 'opacity 0.25s ease',
        }}
      />

      {/* ── MOBILE: slide-in drawer ──────────────────────────── */}
      <aside
        className="md:hidden"
        aria-hidden={!isOpen}
        style={{
          position: 'fixed', top: 0, left: 0, height: '100%', width: 240,
          zIndex: 49, display: 'flex', flexDirection: 'column',
          background: 'var(--nav-bg)', borderRight: '1px solid var(--border)',
          transform: isOpen ? 'translateX(0)' : 'translateX(-100%)',
          transition: 'transform 0.26s cubic-bezier(0.22,1,0.36,1)',
          willChange: 'transform',
        }}
      >
        {/* Brand */}
        <button
          onClick={() => { navigate('/'); closeNav() }}
          style={{
            background: 'none', border: 'none', textAlign: 'left',
            padding: '20px 20px 16px', cursor: 'pointer',
            borderBottom: '1px solid var(--border-faint)',
          }}
        >
          <div style={{ marginBottom: 6 }}>
            <Wordmark size={20} showPulse={false} />
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: 11, marginBottom: 6, letterSpacing: '0.04em' }}>
            Lv {level} · {getLevelTitle(level)}
          </p>
          <div style={{ height: 3, borderRadius: 2, background: 'var(--border)', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${Math.round(progress * 100)}%`, background: 'var(--accent)', borderRadius: 2, transition: 'width 0.4s ease' }} />
          </div>
        </button>

        {/* Nav */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '12px 12px 8px', flex: 1, overflowY: 'auto' }}>
          {mainTabs.map(tab => (
            <NavLink key={tab.to} to={tab.to} end={tab.to === '/'} style={({ isActive }) => mobileLink(tab.active ?? isActive)}>
              {({ isActive: a }) => (
                <>
                  <NavIcon iconKey={tab.iconKey} color={(tab.active ?? a) ? 'var(--accent)' : 'var(--text-secondary)'} size={16} />
                  <span>{tab.label}</span>
                </>
              )}
            </NavLink>
          ))}

          <div style={{ height: 1, background: 'var(--border-faint)', margin: '8px 4px' }} />

          {secondary.map(link => (
            <NavLink key={link.to} to={link.to} style={({ isActive }) => mobileLink(isActive)}>
              {({ isActive }) => (
                <>
                  <NavIcon iconKey={link.iconKey} color={isActive ? 'var(--accent)' : 'var(--text-secondary)'} size={16} />
                  <span>{link.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div style={{ padding: '10px 12px', borderTop: '1px solid var(--border-faint)' }}>
          <NavLink to="/settings" style={({ isActive }) => mobileLink(isActive)}>
            {({ isActive }) => (
              <>
                <SettingsIcon size={16} color={isActive ? 'var(--accent)' : 'var(--text-secondary)'} />
                <span>Settings</span>
              </>
            )}
          </NavLink>
        </div>
      </aside>
    </>
  )
}
