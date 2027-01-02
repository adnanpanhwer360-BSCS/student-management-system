/* eslint-disable react-refresh/only-export-components */
import { useMemo, useState } from 'react'
import { mark } from '../lib/format.js'
import { byMin, evaluate, percent, validMarks } from '../lib/rules.js'

// The results of one class: numbers, grades and the table. The teacher can correct a result. The HOD only reads (no `store`).
const PALETTE = [['#DCFCE7', '#166534', '#16A34A'], ['#DCFCE7', '#166534', '#22C55E'], ['#DBEAFE', '#1E40AF', '#2563EB'], ['#E0E7FF', '#3730A3', '#6366F1'], ['#FEF3C7', '#92400E', '#F59E0B'], ['#FFEDD5', '#9A3412', '#F97316']]
const FAIL = ['#FEE2E2', '#991B1B', '#DC2626']

// Grades from best to lowest, each with its colours
export function gradesOf(rules) {
  const list = byMin(rules.grade_scale)
  return list.map((g, i) => { const [bg, fg, bar] = i === list.length - 1 && list.length > 1 ? FAIL : PALETTE[Math.min(i, 5)]; return { ...g, bg, fg, bar } })
}
export const num = (v) => (v === '' || v === null || Number.isNaN(Number(v)) ? null : Number(v))
export const markError = (v, max) => (v === null ? '' : v < 0 ? "Can't be negative" : v > max ? `Max ${mark(max)}` : '')
export const rulesText = (r) => `Assignment out of ${mark(r.max_assignment)} · Exam out of ${mark(r.max_exam)} · Pass: ${mark(r.pass_percent)}% of ${r.pass_on === 'total' ? 'total marks' : 'exam marks'}`
export const matches = (s, q) => !q || s.name.toLowerCase().includes(q) || s.username.toLowerCase().includes(q) || String(s.no) === q
const warnText = (n, r) => `${n} student${n === 1 ? ' has' : 's have'} marks that break the rules (Assignment 0–${mark(r.max_assignment)}, Exam 0–${mark(r.max_exam)}). Fix them below.`
export const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
export const Grade = ({ g }) => <span className="rs-grade" style={{ background: g.bg, color: g.fg }}>{g.grade}</span>

export function Title({ data, prefix = '', children }) {
  return (
    <div>
      <h3 className="ui-head-title">{prefix}{data.subject.name} {data.subject.semester && <span className="ui-pill blue">{data.subject.semester}</span>}</h3>
      {children}
    </div>
  )
}
export const Warning = ({ n, rules, only, onToggle }) => n > 0 && (
  <div className="rs-warn" style={{ display: 'flex' }}>
    <span><i className="fas fa-exclamation-triangle" /> {warnText(n, rules)}</span>
    <button type="button" onClick={onToggle}>{only ? 'Show all students' : 'Show only these'}</button>
  </div>
)

export default function ResultsView({ data, store, busy, setMessage, setSaved }) {
  const { rules } = data
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [edit, setEdit] = useState(null) // { id, a, e }
  const grades = gradesOf(rules)
  const list = useMemo(() => data.students.filter((s) => s.assignment !== null && s.exam !== null)
    .map((s) => ({ s, ...evaluate(s.assignment, s.exam, rules), broken: !validMarks(s.assignment, s.exam, rules) }))
    .sort((a, b) => b.total - a.total).map((r, i) => ({ ...r, rank: i + 1 })), [data.students, rules])
  const passCount = list.filter((r) => r.passed).length
  const broken = list.filter((r) => r.broken).length
  const by = broken || filter !== 'issues' ? filter : 'all'
  const q = search.trim().toLowerCase()
  const shown = list.filter((r) => matches(r.s, q) && (by === 'all' || (by === 'pass' && r.passed) || (by === 'fail' && !r.passed) || (by === 'issues' && r.broken)))
  const average = list.length ? Math.round(list.reduce((n, r) => n + r.percent, 0) / list.length) : 0
  const gradeOf = (r) => grades.find((g) => g.grade === r.grade)

  async function save(r) {
    const a = num(edit.a), e = num(edit.e)
    if (a === null || e === null || !validMarks(a, e, rules)) {
      setMessage(`Not saved. Assignment must be 0 to ${mark(rules.max_assignment)} and Exam 0 to ${mark(rules.max_exam)}.`)
      return
    }
    const result = await store([{ id: r.s.id, assignment: a, exam: e }])
    if (!result) return
    setEdit(null)
    if (result.saved.length) setSaved(`Result updated for ${r.s.name}.`)
    else setMessage('Could not update this result.')
  }
  function exportCsv() {
    const rows = [['Rank', 'Student', 'ID', 'Assignment', 'Exam', 'Total', 'Percentage', 'Grade', 'Status'], ...list.map((r) => [r.rank, r.s.name, r.s.no, mark(r.s.assignment), mark(r.s.exam), mark(r.total), `${r.percent}%`, r.grade, r.passed ? 'Pass' : 'Fail'])]
    // A name that starts like a formula is kept as text, so Excel never runs it
    const cell = (v) => `"${String(v).replace(/^(?=[=+\-@\t\r])/, "'").replaceAll('"', '""')}"`
    const url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: `results-${data.subject.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv` })
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const field = (key, label, max) => {
    const v = num(edit[key])
    return <td><input type="number" step="any" min="0" max={max} autoFocus={key === 'a'} className={`rs-input ${v === null || markError(v, max) ? 'is-invalid' : ''}`} aria-label={label} value={edit[key]} onChange={(e) => setEdit({ ...edit, [key]: e.target.value })} onWheel={(e) => e.currentTarget.blur()} /></td>
  }
  const stat = (tone, icon, label, value, color, sub) => (
    <div className="ui-stat"><span className={`ui-stat-icon ${tone}`}><i className={`fas ${icon}`} /></span><span className="ui-stat-text"><span className="ui-stat-label">{label}</span><span className="ui-stat-value" style={{ color }}>{value}</span>{sub && <span className="ui-muted" style={{ fontSize: 12 }}>{sub}</span>}</span></div>
  )

  return (
    <>
      <div className="ui-stats">
        {stat('blue', 'fa-users', 'Students', list.length)}
        {stat('indigo', 'fa-chart-line', 'Class Average', `${average}%`, '#1D4ED8')}
        {stat('green', 'fa-trophy', 'Highest', list.length ? mark(list[0].total) : '–', '#15803D', list[0]?.s.name)}
        {stat('amber', 'fa-check-double', 'Pass Rate', `${percent(passCount, list.length)}%`, '#B45309')}
      </div>
      <div className="ui-card">
        <div className="ui-head-title mb-3">Grade Distribution</div>
        <div className="rs-dist">{grades.map((g) => { const n = list.filter((r) => r.grade === g.grade).length; return n > 0 && <div key={g.grade} style={{ width: `${(n * 100) / list.length}%`, background: g.bar }} /> })}</div>
        <div className="rs-legend">{grades.map((g) => <span key={g.grade}><span className="rs-dot" style={{ background: g.bar }} />{g.grade} · {list.filter((r) => r.grade === g.grade).length}</span>)}</div>
      </div>
      <div className="ui-card flush">
        <div className="ui-head">
          <Title data={data}><div className="rs-rules-line">{rulesText(rules)}</div></Title>
          <div className="rs-tools">
            <input type="text" placeholder="Search name or ID" aria-label="Search student" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select aria-label="Filter by status" value={by} onChange={(e) => setFilter(e.target.value)}><option value="all">All</option><option value="pass">Pass</option><option value="fail">Fail</option><option value="issues">Rule issues</option></select>
            <button type="button" className="rs-icon-btn" onClick={exportCsv}><i className="fas fa-file-csv" /> Export CSV</button>
            <button type="button" className="rs-icon-btn" onClick={() => window.print()}><i className="fas fa-print" /> Print</button>
          </div>
        </div>
        <Warning n={broken} rules={rules} only={by === 'issues'} onToggle={() => setFilter(by === 'issues' ? 'all' : 'issues')} />
        <div className="scroll-x">
          <table className="ui-table" style={{ minWidth: 960 }}>
            <thead><tr><th style={{ width: 60 }}>Rank</th><th>Student</th><th style={{ width: 110 }}>Assignment</th><th style={{ width: 110 }}>Exam</th><th style={{ width: 80 }}>Total</th><th style={{ width: 160 }}>Percentage</th><th style={{ width: 70 }}>Grade</th><th style={{ width: 80 }}>Status</th>{store && <th className="rs-actions" style={{ width: 150 }} aria-label="Action" />}</tr></thead>
            <tbody>
              {shown.map((r) => {
                const editing = edit?.id === r.s.id
                return (
                  <tr key={r.s.id} className={editing ? 'is-editing' : r.broken ? 'rs-break' : ''}>
                    <td><span className={`rs-rank ${r.rank <= 3 ? `r${r.rank}` : ''}`}>{r.rank}</span></td>
                    <td><span className="rs-name">{r.s.name}{r.broken && <span className="rs-break-tag">Over limit</span>}</span><span className="rs-sub">ID {r.s.no}</span></td>
                    {editing ? <>{field('a', 'Assignment marks', rules.max_assignment)}{field('e', 'Exam marks', rules.max_exam)}</> : (
                      <><td className={r.s.assignment > rules.max_assignment ? 'rs-over' : ''}>{mark(r.s.assignment)}</td><td className={r.s.exam > rules.max_exam ? 'rs-over' : ''}>{mark(r.s.exam)}</td></>
                    )}
                    <td style={{ fontWeight: 800 }}>{mark(r.total)}</td>
                    <td><div className="rs-bar"><div className="rs-bar-track"><div className="rs-bar-fill" style={{ width: `${Math.min(r.percent, 100)}%`, background: gradeOf(r).bar }} /></div><span style={{ width: 38, fontSize: 13, fontWeight: 700 }}>{r.percent}%</span></div></td>
                    <td><Grade g={gradeOf(r)} /></td>
                    <td><span className={`ui-pill ${r.passed ? 'green' : 'red'}`}>{r.passed ? 'Pass' : 'Fail'}</span></td>
                    {store && <td className="rs-actions" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {editing ? (
                        <><button type="button" className="rs-icon-btn primary" disabled={busy} onClick={() => save(r)}>{busy ? 'Saving...' : 'Save'}</button>{' '}<button type="button" className="rs-icon-btn" onClick={() => setEdit(null)}>Cancel</button></>
                      ) : <button type="button" className="rs-icon-btn" aria-label={`Edit result of ${r.s.name}`} onClick={() => { setSaved(''); setMessage(''); setEdit({ id: r.s.id, a: mark(r.s.assignment), e: mark(r.s.exam) }) }}><i className="fas fa-pen" /> Edit</button>}
                    </td>}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {shown.length === 0 && <div className="ui-empty">{list.length ? 'No result matches your search.' : store ? 'No results saved for this subject yet. Use Enter Marks to add them.' : 'No results saved for this subject yet.'}</div>}
      </div>
    </>
  )
}
