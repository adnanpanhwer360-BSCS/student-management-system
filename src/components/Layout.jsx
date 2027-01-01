import { Fragment, Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { BottomBar, Tiles, usePhone, usePhoneTables } from './Phone.jsx'
import { useAuth } from '../lib/auth.jsx'
import { getCounts } from '../lib/data.js'
import { clearRefused, state } from '../lib/server.js'
import { HOME, MENUS, ROLE_NAMES } from '../lib/menus.js'

function Count({ n }) {
  return n > 0 ? <span className="badge">{n}</span> : null
}

const TITLES = {
  hod: 'Student Management System HOD Login',
  teacher: 'Student Management System | Teacher Dashboard',
  student: 'Student Management System | Student Dashboard',
}

// A top bar button that opens a small menu. Closes on a click outside or Escape.
function Drop({ icon, label, count, wide, children }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !box.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <div className="drop" ref={box}>
      <button type="button" className="tool" aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        <i className={icon} /><Count n={count} />
      </button>
      {open && <div className={`dropdown-menu ${wide ? 'wide' : ''}`} onClick={() => setOpen(false)}>{children}</div>}
    </div>
  )
}

function useTheme() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme !== 'light')
  function change() {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem('sms-theme', next)
    } catch { /* the choice lasts until refresh */ }
    setDark(!dark)
  }
  return [dark, change]
}

function ThemeButton({ dark, change }) {
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode'
  return (
    <button type="button" className="tool" onClick={change} aria-label={label} title={label}>
      <i className={dark ? 'fas fa-sun' : 'fas fa-moon'} />
    </button>
  )
}

// Shown only when there is no internet, or when the server did not accept a change that was made without it
function InternetNote() {
  const [now, setNow] = useState({ ...state })
  useEffect(() => {
    const read = () => setNow({ ...state })
    window.addEventListener('sms-state', read)
    return () => window.removeEventListener('sms-state', read)
  }, [])
  const n = now.waiting
  return (
    <>
      {now.offline && <div className="net-note" role="status"><i className="fas fa-wifi" /> No internet.{n > 0 && ` ${n} change${n === 1 ? '' : 's'} saved here, will be sent when the internet is back.`}</div>}
      {now.refused.length > 0 && (
        <div className="net-note bad" role="alert">
          <i className="fas fa-exclamation-circle" /> {now.refused.length === 1 ? 'A change' : `${now.refused.length} changes`} made without internet could not be saved: {[...new Set(now.refused)].join(' ')}
          <button type="button" aria-label="Close" onClick={clearRefused}>×</button>
        </div>
      )}
    </>
  )
}

const YEAR = new Date().getFullYear()

export default function Layout() {
  const { user, signOut } = useAuth()
  const { role } = user
  const { pathname } = useLocation()
  const [counts, setCounts] = useState({})
  const phone = usePhone()
  const main = useRef(null)
  usePhoneTables(main, phone)
  const [dark, changeTheme] = useTheme()
  // null = normal for this screen size (open on a computer, closed on a phone)
  const [menu, setMenu] = useState(null)
  const isPhone = () => window.matchMedia('(max-width: 991px)').matches

  // The red numbers: on every page change, after every save, and once a minute
  useEffect(() => {
    let active = true
    const read = () => getCounts().then((n) => active && setCounts(n), () => {})
    const look = () => { if (!document.hidden) read() }
    read()
    const timer = setInterval(look, 60000)
    window.addEventListener('sms-changed', read)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('sms-changed', read)
    }
  }, [pathname])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  const toggle = () => setMenu((m) => !(m ?? !isPhone()))
  const afterClick = () => { if (isPhone()) setMenu(null) }

  return (
    <div className={`shell ${menu === true ? 'menu-open' : ''} ${menu === false ? 'menu-closed' : ''}`}>
      <aside className="hd-side">
        <Link className="brand-link" to={HOME[role]} onClick={afterClick}>
          <span className="hd-logo"><i className="fas fa-graduation-cap" /></span>
          <span className="brand-text">
            <span className="hd-title">BIG DREAM</span>
            <span className="hd-subtitle"><i>SMS System</i></span>
          </span>
        </Link>

        <div className="side-body">
          {role !== 'hod' && (
            <Link className="hd-user" to={`/${role}/profile`} title="My profile" onClick={afterClick}>
              <span className="hd-avatar" style={user.photo_url ? { backgroundImage: `url("${user.photo_url}")` } : undefined}>
                {!user.photo_url && <i className="fas fa-user" />}
              </span>
              <span className="hd-user-text">
                <span className="hd-user-name">{user.first_name} {user.last_name}</span>
                <span className="hd-user-role">{ROLE_NAMES[role]}</span>
              </span>
            </Link>
          )}

          <nav className="side-nav" aria-label="Main menu">
            {MENUS[role].map((g) => (
              <Fragment key={g.group}>
                <div className="nav-header">{g.group}</div>
                {g.items.map((it) => (
                  <NavLink key={it.to} className="nav-link" to={it.to} end={it.to === HOME[role]} onClick={afterClick}>
                    <i className={it.icon} /><span className="nav-label">{it.label}</span>
                    {it.count && <Count n={counts[it.count]} />}
                  </NavLink>
                ))}
              </Fragment>
            ))}
          </nav>
        </div>
      </aside>
      <button type="button" className="shade" aria-label="Close menu" onClick={() => setMenu(null)} />

      <div className="desk">
        <InternetNote />
        <header className={`main-header ${role === 'hod' ? '' : 'tall'}`}>
          {phone ? (
            <Link className="ph-brand" to={HOME[role]}><span className="hd-logo"><i className="fas fa-graduation-cap" /></span><span>BIG DREAM<small>{ROLE_NAMES[role]}</small></span></Link>
          ) : (
            <>
              <button type="button" className="tool" onClick={toggle} aria-label="Open or close the menu"><i className="fas fa-bars" /></button>
              <h4>{TITLES[role]}</h4>
              <ThemeButton dark={dark} change={changeTheme} />
            </>
          )}
          {role === 'hod' && (
            <>
              <Drop icon="fas fa-comments" label="Feedback" count={(counts.studentFeedback ?? 0) + (counts.teacherFeedback ?? 0)}>
                <Link className="dropdown-item" to="/hod/student-feedback">Student feedback <span className="badge">{counts.studentFeedback ?? 0}</span></Link>
                <Link className="dropdown-item" to="/hod/teacher-feedback">Teacher feedback <span className="badge">{counts.teacherFeedback ?? 0}</span></Link>
              </Drop>
              <Link className="tool" to="/hod/leave" aria-label="Student leave requests" title="Student leave requests">
                <i className="fas fa-envelope-open-text" /><Count n={counts.leave} />
              </Link>
            </>
          )}
          <Link className="tool" to={`/${role}/announcements`} aria-label="Announcements" title="Announcements">
            <i className="fas fa-bell" /><Count n={counts.announcements} />
          </Link>
          <Drop icon="fas fa-cog" label="Settings" wide>
            <Link className="dropdown-item" to={`/${role}/profile`}><i className="fas fa-user-edit" /> Update Profile</Link>
            <button type="button" className="dropdown-item" onClick={signOut}><i className="fas fa-power-off" /> Logout</button>
          </Drop>
        </header>

        <main className="content-wrapper" ref={main}>
          {phone && pathname === HOME[role] && <div className="ph-home"><Tiles role={role} counts={counts} /></div>}
          <Suspense fallback={null}><Outlet /></Suspense>
        </main>

        <footer className="main-footer">
          <span><strong>Copyright © {YEAR}, <Link to={HOME[role]}>Team Big Dream</Link>.</strong> All rights reserved.</span>
          <span className="version"><b>Version</b> 1.0</span>
        </footer>
      </div>
      {phone && <BottomBar role={role} counts={counts} dark={dark} onTheme={changeTheme} onLogout={signOut} />}
    </div>
  )
}
