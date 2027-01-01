import { useEffect, useRef, useState } from 'react'
import { level } from '../lib/rules.js'

export const CELL = { P: ['#DCFCE7', '#166534'], A: ['#FEE2E2', '#991B1B'], L: ['#FEF3C7', '#92400E'], '-': ['#F1F5F9', '#64748B'] }

export function Bar({ value, color = level(value).color }) {
  return (
    <div className="att-bar">
      <div className="att-bar-track"><div className="att-bar-fill" style={{ width: `${value}%`, background: color }} /></div>
      <span className="att-bar-text" style={{ color }}>{value}%</span>
    </div>
  )
}

export function Ring({ value, color }) {
  return (
    <div className="att-ring" role="img" aria-label={`Overall attendance ${value} percent`} style={{ background: `conic-gradient(${color} 0% ${value}%, var(--ring, #EEF0F4) ${value}% 100%)` }}>
      <div className="att-ring-inner">
        <div style={{ fontSize: 24, fontWeight: 800, color }}>{value}%</div>
        <div style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>Overall</div>
      </div>
    </div>
  )
}

// Present / Absent buttons of one student
export function Seg({ name, value, onChange }) {
  return (
    <div className="att-seg" role="group" aria-label={`Mark ${name}`}>
      <button type="button" className={value === 'P' ? 'on-p' : ''} aria-pressed={value === 'P'} onClick={() => onChange('P')}>Present</button>
      <button type="button" className={value === 'A' ? 'on-a' : ''} aria-pressed={value === 'A'} onClick={() => onChange('A')}>Absent</button>
    </div>
  )
}

// Search box that suggests students while typing. onPick gives the student, or null while typing.
export function StudentPicker({ students, onPick, showNo, label = 'Student', placeholder }) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    const close = (e) => { if (!box.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  const q = text.trim().toLowerCase()
  const found = q ? students.filter((s) => s.name.toLowerCase().includes(q) || s.username.toLowerCase().includes(q) || String(s.user_no) === q).slice(0, 8) : []
  return (
    <div ref={box} style={{ position: 'relative' }}>
      <label htmlFor="pick_student">{label}</label>
      <input
        type="text" id="pick_student" className="form-control" autoComplete="off" placeholder={placeholder} value={text}
        onChange={(e) => { setText(e.target.value); setOpen(true); onPick(null) }}
        onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}
      />
      {open && q && (
        <div className="att-suggest" style={{ display: 'block', left: 0, right: 0 }}>
          {found.map((s) => (
            <button key={s.id} type="button" className="att-suggest-item" onClick={() => { setText(`${s.name} (${s.username})`); setOpen(false); onPick(s) }}>
              {s.name} ({s.username}){showNo && ` · ID ${s.user_no}`}
            </button>
          ))}
          {found.length === 0 && <div className="att-suggest-item" style={{ color: '#64748B' }}>No match found</div>}
        </div>
      )}
    </div>
  )
}
