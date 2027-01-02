/* eslint-disable react-refresh/only-export-components */
// The phone look: a bar at the bottom, a menu with every feature, and tables shown as cards.
// Used only on small screens. The computer look is not changed by this file.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { HOME, MENUS } from '../lib/menus.js'

const screen = window.matchMedia('(max-width: 767px)')
const listen = (fn) => { screen.addEventListener('change', fn); return () => screen.removeEventListener('change', fn) }
export const usePhone = () => useSyncExternalStore(listen, () => screen.matches)

const BAR = {
  hod: [['/hod/students', 'Students'], ['/hod/attendance', 'Attendance'], ['/hod/fees', 'Fees']],
  teacher: [['/teacher/take-attendance', 'Attendance'], ['/teacher/results', 'Results'], ['/teacher/messages', 'Messages']],
  student: [['/student/attendance', 'Attendance'], ['/student/results', 'Results'], ['/student/fees', 'Fees']],
}
const Badge = ({ n }) => (n > 0 ? <span className="ph-badge">{n > 99 ? '99+' : n}</span> : null)

// Every page of this role. `extra` adds announcements and the profile, which are in the top bar on a computer.
function everything(role, counts) {
  const number = { messages: counts.messages, [`/${role}/leave`]: counts.leave, '/hod/student-feedback': counts.studentFeedback, '/hod/teacher-feedback': counts.teacherFeedback, [`/${role}/announcements`]: counts.announcements }
  return [
    ...MENUS[role].flatMap((g) => g.items),
    { to: `/${role}/announcements`, label: 'Announcements', icon: 'fas fa-bell' },
    { to: `/${role}/profile`, label: 'My Profile', icon: 'fas fa-user-circle' },
  ].map((it) => ({ ...it, n: number[it.count ?? it.to] }))
}

export function Tiles({ role, counts, onOpen }) {
  return (
    <nav className="ph-tiles" aria-label="All features">
      {everything(role, counts).filter((it) => it.to !== HOME[role]).map((it, i) => (
        <Link key={it.to} className={`ph-tile c${i % 6}`} to={it.to} onClick={onOpen}>
          <span className="ph-tile-icon"><i className={it.icon} /><Badge n={it.n} /></span>
          <span>{it.label}</span>
        </Link>
      ))}
    </nav>
  )
}

export function BottomBar({ role, counts, dark, onTheme, onLogout }) {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [open])

  const icons = Object.fromEntries(MENUS[role].flatMap((g) => g.items).map((it) => [it.to, it.icon]))
  const items = [[HOME[role], 'Home'], ...BAR[role]]
  const inBar = new Set(items.map(([to]) => to))
  const waiting = everything(role, counts).filter((it) => !inBar.has(it.to)).reduce((sum, it) => sum + (it.n || 0), 0)
  const close = () => setOpen(false)
  return (
    <>
      {open && (
        <div className="ph-sheet-back" onClick={close}>
          <div className="ph-sheet" role="dialog" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            <div className="ph-grip" />
            <Tiles role={role} counts={counts} onOpen={close} />
            <div className="ph-sheet-row">
              <button type="button" onClick={onTheme}><i className={dark ? 'fas fa-sun' : 'fas fa-moon'} /> {dark ? 'Light mode' : 'Dark mode'}</button>
              <button type="button" className="out" onClick={onLogout}><i className="fas fa-power-off" /> Logout</button>
            </div>
            <div className="ph-copy">Copyright © {new Date().getFullYear()}, Team Big Dream. Version 1.0</div>
          </div>
        </div>
      )}
      <nav className="ph-bar" aria-label="Main pages">
        {items.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === HOME[role]} onClick={close}>
            <span className="ph-bar-icon"><i className={icons[to]} />{to.endsWith('/messages') && <Badge n={counts.messages} />}</span>{label}
          </NavLink>
        ))}
        <button type="button" aria-expanded={open} className={open || !items.some(([to]) => (to === HOME[role] ? pathname === to : pathname.startsWith(to))) ? 'active' : ''} onClick={() => setOpen(!open)}>
          <span className="ph-bar-icon"><i className="fas fa-th-large" /><Badge n={waiting} /></span>Menu
        </button>
      </nav>
    </>
  )
}

// A wide table does not fit on a phone. Each row becomes a card, and each value gets the name of its column.
export function usePhoneTables(box, phone) {
  useEffect(() => {
    if (!phone || !box.current) return
    const mark = () => {
      for (const table of box.current.querySelectorAll('table:not(.att-reg)')) {
        const names = [...(table.tHead?.rows[0]?.cells ?? [])].map((c) => c.textContent.replace(/[▲▼↑↓]/g, '').trim())
        if (!names.length) continue
        const cards = (names.length > 4 && !table.classList.contains('pr-table')) || names.includes('Leave dates')
        table.toggleAttribute('data-cards', cards)
        table.toggleAttribute('data-slim', !cards)
        ;[...table.tHead.rows[0].cells].forEach((cell, i) => {
          const kind = names[i] === '#' ? 'no' : names[i] === 'ID' ? 'id' : ''
          if ((cell.dataset.kind ?? '') !== kind) cell.dataset.kind = kind
        })
        const main = names.findIndex((n) => n !== '#' && n !== 'ID')
        for (const row of table.tBodies[0]?.rows ?? []) {
          ;[...row.cells].forEach((cell, i) => {
            const kind = cell.colSpan > 1 ? 'wide' : i === main ? 'main' : names[i] === '#' ? 'no' : names[i] === 'ID' ? 'id' : /^actions?$/i.test(names[i]) || !names[i] ? 'do' : 'value'
            if (cell.dataset.kind !== kind) cell.dataset.kind = kind
            if (cell.dataset.label !== names[i]) cell.dataset.label = names[i] ?? ''
          })
        }
      }
    }
    mark()
    const watch = new MutationObserver(mark)
    watch.observe(box.current, { childList: true, subtree: true })
    return () => watch.disconnect()
  }, [box, phone])
}
