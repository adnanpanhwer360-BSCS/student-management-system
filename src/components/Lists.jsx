import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { initials } from '../lib/format.js'

// Small round photo, or the initials when there is no photo
export function Face({ person, css }) {
  const style = person?.photo_url ? { backgroundImage: `url("${person.photo_url}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined
  return <span className={css} style={style}>{!style && initials(person ?? {})}</span>
}

// Title, search box and add button on top of a list. `p` is the style prefix of the page.
export function ListHead({ p, title, placeholder, search, onSearch, addTo, addText, children }) {
  return (
    <div className={`${p}-head`}>
      <h3 className={`${p}-title`}>{title}</h3>
      {children}
      <div className={`${p}-search`}>
        <i className="fas fa-search" />
        <input type="text" placeholder={placeholder} aria-label={placeholder} value={search} onChange={(e) => onSearch(e.target.value)} />
      </div>
      {addTo && <Link className={`${p}-add`} to={addTo}>{addText}</Link>}
    </div>
  )
}

// Keeps the rows whose text contains the search words
export function useSearch(rows, textOf) {
  const [search, setSearch] = useState('')
  const q = search.trim().toLowerCase()
  const shown = useMemo(() => (q ? rows.filter((r) => textOf(r).join(' ').toLowerCase().includes(q)) : rows), [rows, q, textOf])
  return [shown, search, setSearch]
}

// Click a column title to sort. columns: [title, valueOf, style]. No valueOf = not sortable.
export function useSort(rows, columns) {
  const [by, setBy] = useState({ i: -1, asc: true })
  const sorted = useMemo(() => {
    const value = columns[by.i]?.[1]
    if (!value) return rows
    return [...rows].sort((a, b) => {
      const x = value(a), y = value(b)
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).toLowerCase().localeCompare(String(y).toLowerCase())
      return by.asc ? r : -r
    })
  }, [rows, columns, by])
  const head = columns.map(([title, value, style], i) => (
    <th
      key={title} style={style} className={value ? 'sortable' : undefined}
      onClick={value ? () => setBy({ i, asc: by.i === i ? !by.asc : true }) : undefined}
    >
      {title}{by.i === i && (by.asc ? ' ▲' : ' ▼')}
    </th>
  ))
  return [sorted, head]
}

export function Modal({ id, title, onClose, footer, children }) {
  // placed straight in the page body, so it always covers the whole screen
  return createPortal(
    <div className="modal" id={id} role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="modal-content">
        <div className="modal-header">
          <h5 className="modal-title">{title}</h5>
          <button type="button" className="close" aria-label="Close" autoFocus onClick={onClose}>&times;</button>
        </div>
        <div className="modal-body">{children}</div>
        <div className="modal-footer">{footer}</div>
      </div>
    </div>,
    document.body,
  )
}
