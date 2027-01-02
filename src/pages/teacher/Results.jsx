import { useMemo, useState } from 'react'
import ClassFields, { noStudents } from '../../components/ClassFields.jsx'
import Page from '../../components/Page.jsx'
import { fitClass, getClassChoices, getResults, saveResults, saveRules } from '../../lib/data.js'
import { mark, plural } from '../../lib/format.js'
import { DEFAULT_RULES, byMin, evaluate, percent, validMarks } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

const TABS = [['enter', 'Enter Marks', 'Load Students'], ['view', 'View Results', 'View'], ['rules', 'Marks Rules', 'Open Rules']]
const PALETTE = [['#DCFCE7', '#166534', '#16A34A'], ['#DCFCE7', '#166534', '#22C55E'], ['#DBEAFE', '#1E40AF', '#2563EB'], ['#E0E7FF', '#3730A3', '#6366F1'], ['#FEF3C7', '#92400E', '#F59E0B'], ['#FFEDD5', '#9A3412', '#F97316']]
const FAIL = ['#FEE2E2', '#991B1B', '#DC2626']

// Grades from best to lowest, each with its colours
function gradesOf(rules) {
  const list = byMin(rules.grade_scale)
  return list.map((g, i) => { const [bg, fg, bar] = i === list.length - 1 && list.length > 1 ? FAIL : PALETTE[Math.min(i, 5)]; return { ...g, bg, fg, bar } })
}
const num = (v) => (v === '' || v === null || Number.isNaN(Number(v)) ? null : Number(v))
const markError = (v, max) => (v === null ? '' : v < 0 ? "Can't be negative" : v > max ? `Max ${mark(max)}` : '')
const rulesText = (r) => `Assignment out of ${mark(r.max_assignment)} · Exam out of ${mark(r.max_exam)} · Pass: ${mark(r.pass_percent)}% of ${r.pass_on === 'total' ? 'total marks' : 'exam marks'}`
const matches = (s, q) => !q || s.name.toLowerCase().includes(q) || s.username.toLowerCase().includes(q) || String(s.no) === q
const warnText = (n, r) => `${n} student${n === 1 ? ' has' : 's have'} marks that break the rules (Assignment 0–${mark(r.max_assignment)}, Exam 0–${mark(r.max_exam)}). Fix them below.`
const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
const Grade = ({ g }) => <span className="rs-grade" style={{ background: g.bg, color: g.fg }}>{g.grade}</span>

export default function Results() {
  const load = useLoad('class-choices', getClassChoices)
  return <Page title="Results" load={load}>{() => <Main choices={load.data} />}</Page>
}

function Main({ choices }) {
  const { subjects, sessions } = choices
  const [tab, setTab] = useState('enter')
  const [chosen, setPick] = useState({ semester: '' })
  // Marks are entered only for the class of today. Old results can also be viewed.
  const shown = fitClass(choices, chosen, tab !== 'enter')
  const { pick } = shown
  const [data, setData] = useState(null)
  const [draft, setDraft] = useState({})
  const [message, setMessage] = useState('')
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)

  const choose = (key, value) => { setPick(fitClass(choices, { ...pick, [key]: value }, tab !== 'enter').pick); setData(null); setDraft({}); setMessage(''); setSaved('') }
  // Runs one action at a time and shows its problem
  async function run(action) {
    setBusy(true)
    setMessage('')
    setSaved('')
    try {
      return await action()
    } catch (e) {
      setMessage(e.message)
      return null
    } finally {
      setBusy(false)
    }
  }
  const open = (e) => {
    e.preventDefault()
    if (!pick.session && tab !== 'rules') { setData(null); setSaved(''); setMessage(noStudents(shown.subject)); return }
    run(async () => { setData(await getResults(pick.subject, pick.session)); setDraft({}) })
  }
  // Saves marks and copies the saved ones into the page
  const store = (items) => run(async () => {
    const result = await saveResults(pick.subject, items)
    const done = new Map(items.filter((i) => result.saved.includes(i.id)).map((i) => [i.id, i]))
    setData((d) => ({ ...d, students: d.students.map((s) => (done.has(s.id) ? { ...s, assignment: done.get(s.id).assignment, exam: done.get(s.id).exam } : s)) }))
    setDraft((d) => Object.fromEntries(Object.entries(d).filter(([id]) => !done.has(Number(id)))))
    return result
  })
  function openTab(id) {
    const next = fitClass(choices, pick, id !== 'enter').pick
    if (next.subject !== pick.subject || next.session !== pick.session) { setData(null); setDraft({}) }
    setPick(next)
    setTab(id)
    setSaved('')
    setMessage('')
  }
  const shared = { data, run, store, busy, setMessage, setSaved }

  return (
    <div className="ui">
      <div className="ui-card rs-card-filters">
        <div className="rs-tabs" role="tablist">
          {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={`rs-tab ${tab === id ? 'active' : ''}`} onClick={() => openTab(id)}>{label}</button>)}
        </div>
        {subjects.length && sessions.length ? (
          <form className="rs-filters" onSubmit={open}>
            <ClassFields css={['ui-field rs-mid', 'ui-field rs-grow', 'ui-field rs-mid']} semesters={choices.semesters} shown={shown} choose={choose} />
            <button type="submit" className="ui-btn ui-btn-primary" disabled={busy}>{TABS.find(([id]) => id === tab)[2]}</button>
          </form>
        ) : <div className="ui-empty" style={{ padding: '8px 0' }}>{subjects.length ? 'No session year has been added yet.' : 'No subjects are assigned to you yet.'}</div>}
        {message && <div className="alert alert-warning" role="alert" style={{ margin: '16px 0 0' }}>{message}</div>}
      </div>
      {saved && <div className="alert alert-success" role="status">{saved}</div>}
      {data && tab === 'enter' && <Enter {...shared} draft={draft} setDraft={setDraft} />}
      {data && tab === 'view' && <View {...shared} />}
      {data && tab === 'rules' && <Rules key={pick.subject} {...shared} subjectId={pick.subject} onSaved={(rules) => setData({ ...data, rules })} />}
    </div>
  )
}

function Title({ data, prefix = '', children }) {
  return (
    <div>
      <h3 className="ui-head-title">{prefix}{data.subject.name} {data.subject.semester && <span className="ui-pill blue">{data.subject.semester}</span>}</h3>
      {children}
    </div>
  )
}
const Warning = ({ n, rules, only, onToggle }) => n > 0 && (
  <div className="rs-warn" style={{ display: 'flex' }}>
    <span><i className="fas fa-exclamation-triangle" /> {warnText(n, rules)}</span>
    <button type="button" onClick={onToggle}>{only ? 'Show all students' : 'Show only these'}</button>
  </div>
)

// ---------- Enter Marks ----------
function rowState(s, d, rules) {
  const text = { a: d?.a ?? mark(s.assignment), e: d?.e ?? mark(s.exam) }
  const a = num(text.a), e = num(text.e)
  const errA = d?.badA ? 'Numbers only' : markError(a, rules.max_assignment)
  const errE = d?.badE ? 'Numbers only' : markError(e, rules.max_exam)
  const invalid = !!(errA || errE), filled = a !== null && e !== null
  const same = filled && a === s.assignment && e === s.exam
  return { text, a, e, errA, errE, invalid, filled, partial: (a === null) !== (e === null), saved: same && !invalid, changed: filled && !same }
}
const stateName = (r) => (r.invalid ? ['red', 'Invalid'] : r.partial ? ['amber', 'Incomplete'] : r.saved ? ['green', 'Saved'] : r.filled ? ['amber', 'Not saved'] : ['grey', 'Empty'])

function Enter({ data, draft, setDraft, store, busy, setMessage, setSaved }) {
  const { rules } = data
  const [search, setSearch] = useState('')
  const [only, setOnly] = useState(false)
  const students = useMemo(() => data.students.filter((s) => s.now), [data.students])
  const rows = useMemo(() => students.map((s) => ({ s, ...rowState(s, draft[s.id], rules) })), [students, draft, rules])
  const grades = gradesOf(rules)
  const wrong = rows.filter((r) => r.invalid).length
  const done = rows.filter((r) => r.saved).length
  const q = search.trim().toLowerCase()
  const shown = rows.filter((r) => matches(r.s, q) && (!only || !wrong || r.invalid))

  const type = (id, key, e) => {
    setSaved('')
    const bad = e.target.validity.badInput
    setDraft((d) => ({ ...d, [id]: { ...d[id], [key]: e.target.value, [`bad${key.toUpperCase()}`]: bad } }))
  }
  async function saveAll() {
    const partial = rows.filter((r) => r.partial && !r.invalid).length
    if (wrong || partial) {
      const parts = []
      if (wrong) parts.push(`${wrong} student${wrong === 1 ? ' has' : 's have'} wrong marks (shown in red; Assignment must be 0–${mark(rules.max_assignment)}, Exam 0–${mark(rules.max_exam)})`)
      if (partial) parts.push(`${partial} student${partial === 1 ? ' has' : 's have'} only one mark filled`)
      setSaved('')
      setMessage(`Nothing was saved. ${parts.join(', and ')}.`)
      return
    }
    const items = rows.filter((r) => r.changed).map((r) => ({ id: r.s.id, assignment: r.a, exam: r.e }))
    if (!items.length) { setMessage('Nothing new to save.'); return }
    const result = await store(items)
    if (result) setSaved(`Saved ${plural(result.saved.length, 'result')}.${result.failed ? ` ${result.failed} could not be saved.` : ''}`)
  }
  const field = (r, key, label, max, error) => (
    <td>
      <input
        type="number" step="any" min="0" max={max} className={`rs-input ${error ? 'is-invalid' : ''}`} aria-invalid={!!error} aria-label={`${label} marks for ${r.s.name}`}
        value={r.text[key]} onChange={(e) => type(r.s.id, key, e)} onWheel={(e) => e.currentTarget.blur()}
      />
      <span className="rs-err">{error}</span>
    </td>
  )

  return (
    <div className="ui-card flush">
      <div className="ui-head">
        <Title data={data}>
          <div className="ui-meta">{students.length} students · {done} saved · {students.length - done} not saved</div>
          <div className="rs-rules-line">{rulesText(rules)}</div>
        </Title>
        <div className="rs-tools"><input type="text" placeholder="Search name or ID" aria-label="Search student" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      </div>
      <Warning n={wrong} rules={rules} only={only} onToggle={() => setOnly(!only)} />
      <div className="scroll-x">
        <table className="ui-table" style={{ minWidth: 900 }}>
          <thead><tr><th>Student</th><th style={{ width: 100 }}>Attendance</th><th style={{ width: 120 }}>Assignment</th><th style={{ width: 120 }}>Exam</th><th style={{ width: 80 }}>Total</th><th style={{ width: 70 }}>Grade</th><th style={{ width: 110 }}>Status</th></tr></thead>
          <tbody>
            {shown.map((r) => {
              const { s } = r
              const result = r.filled && !r.invalid && evaluate(r.a, r.e, rules)
              const [tone, label] = stateName(r)
              return (
                <tr key={s.id} className={r.invalid ? 'rs-break' : ''}>
                  <td><div className="rs-person"><span className="rs-avatar">{initials(s.name)}</span><span><span className="rs-name">{s.name}{r.invalid && <span className="rs-break-tag">Over limit</span>}</span><span className="rs-sub">ID {s.no} · {s.username}</span></span></div></td>
                  {s.attendance === null ? <td className="ui-muted">–</td> : <td style={{ fontWeight: 700, color: s.attendance < 50 ? '#DC2626' : s.attendance < 75 ? '#B45309' : '#15803D' }}>{s.attendance}%</td>}
                  {field(r, 'a', 'Assignment', rules.max_assignment, r.errA)}
                  {field(r, 'e', 'Exam', rules.max_exam, r.errE)}
                  <td className="ui-strong">{result ? mark(result.total) : <span className="ui-muted">–</span>}</td>
                  <td>{result ? <Grade g={grades.find((g) => g.grade === result.grade)} /> : <span className="ui-muted">–</span>}</td>
                  <td><span className={`ui-pill ${tone}`}>{label}</span></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {shown.length === 0 && <div className="ui-empty">{students.length ? 'No student matches your search.' : "No students found for this subject's course, semester and session year."}</div>}
      <div className="ui-foot"><button type="button" className="ui-btn ui-btn-primary" disabled={busy} onClick={saveAll}><i className="fas fa-save" /> {busy ? 'Saving...' : 'Save All'}</button></div>
    </div>
  )
}

// ---------- View Results ----------
function View({ data, store, busy, setMessage, setSaved }) {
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
            <thead><tr><th style={{ width: 60 }}>Rank</th><th>Student</th><th style={{ width: 110 }}>Assignment</th><th style={{ width: 110 }}>Exam</th><th style={{ width: 80 }}>Total</th><th style={{ width: 160 }}>Percentage</th><th style={{ width: 70 }}>Grade</th><th style={{ width: 80 }}>Status</th><th className="rs-actions" style={{ width: 150 }} aria-label="Action" /></tr></thead>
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
                    <td className="rs-actions" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {editing ? (
                        <><button type="button" className="rs-icon-btn primary" disabled={busy} onClick={() => save(r)}>{busy ? 'Saving...' : 'Save'}</button>{' '}<button type="button" className="rs-icon-btn" onClick={() => setEdit(null)}>Cancel</button></>
                      ) : <button type="button" className="rs-icon-btn" aria-label={`Edit result of ${r.s.name}`} onClick={() => { setSaved(''); setMessage(''); setEdit({ id: r.s.id, a: mark(r.s.assignment), e: mark(r.s.exam) }) }}><i className="fas fa-pen" /> Edit</button>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {shown.length === 0 && <div className="ui-empty">{list.length ? 'No result matches your search.' : 'No results saved for this subject yet. Use Enter Marks to add them.'}</div>}
      </div>
    </>
  )
}

// ---------- Marks Rules ----------
const toForm = (r) => ({ a: mark(r.max_assignment), e: mark(r.max_exam), p: mark(r.pass_percent), on: r.pass_on, grades: byMin(r.grade_scale).map((g, i) => ({ key: i, grade: g.grade, min: mark(g.min) })) })

function readForm(f) {
  const a = num(f.a), e = num(f.e), p = num(f.p)
  const errors = {
    a: a === null || a <= 0 || a > 1000 ? 'Must be 1 to 1000' : '', e: e === null || e <= 0 || e > 1000 ? 'Must be 1 to 1000' : '', p: p === null || p < 0 || p > 100 ? 'Must be 0 to 100' : '', grades: '', bad: {},
  }
  const names = new Set(), mins = new Set()
  const grades = f.grades.map((g) => {
    const name = g.grade.trim(), min = num(g.min)
    const badName = !name || names.has(name.toUpperCase()), badMin = min === null || min < 0 || min > 100 || mins.has(min)
    if (badName) errors.grades ||= name ? `Grade '${name}' is used twice.` : 'Each grade needs a name.'
    if (badMin) errors.grades ||= 'Each grade needs a different minimum % between 0 and 100.'
    errors.bad[g.key] = { badName, badMin }
    names.add(name.toUpperCase())
    if (min !== null) mins.add(min)
    return { grade: name, min }
  })
  if (!grades.length) errors.grades ||= 'Add at least one grade.'
  if (!mins.has(0)) errors.grades ||= 'The lowest grade must start at 0%.'
  return { errors, ok: !(errors.a || errors.e || errors.p || errors.grades), rules: { max_assignment: a, max_exam: e, pass_percent: p, pass_on: f.on, grade_scale: grades } }
}

function Rules({ data, run, busy, setMessage, setSaved, subjectId, onSaved }) {
  const [form, setForm] = useState(() => toForm(data.rules))
  const { errors, ok, rules } = readForm(form)
  const set = (patch) => { setSaved(''); setForm({ ...form, ...patch }) }
  const setGrade = (key, patch) => set({ grades: form.grades.map((g) => (g.key === key ? { ...g, ...patch } : g)) })

  async function save() {
    if (!ok) { setMessage('Rules not saved. Fix the fields shown in red.'); return }
    const next = await run(() => saveRules(subjectId, rules))
    if (!next) return
    onSaved(next)
    setForm(toForm(next))
    setSaved(`Marks rules saved for ${data.subject.name}.`)
  }
  const number = (key, label, min, max) => (
    <div className="ui-field">
      <label htmlFor={`r_${key}`}>{label}</label>
      <input type="number" step="any" min={min} max={max} id={`r_${key}`} className={`form-control ${errors[key] ? 'is-invalid' : ''}`} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} />
      <span className="rs-err">{errors[key]}</span>
    </div>
  )
  const total = (rules.max_assignment ?? 0) + (rules.max_exam ?? 0)
  const passMarks = ((rules.pass_on === 'total' ? total : rules.max_exam) * rules.pass_percent) / 100

  return (
    <div className="ui-row">
      <div className="ui-card flush ui-col-2">
        <div className="ui-head"><Title data={data} prefix="Marks Rules · "><div className="ui-meta">{data.rules.saved ? 'Saved rules for this subject' : 'Using the default rules (not saved yet)'}</div></Title></div>
        <div className="ui-body">
          <div className="rs-grid">
            {number('a', 'Assignment out of', 1, 1000)}
            {number('e', 'Exam out of', 1, 1000)}
            {number('p', 'Pass %', 0, 100)}
            <div className="ui-field">
              <label htmlFor="r_on">Pass % is based on</label>
              <select id="r_on" className="form-control" value={form.on} onChange={(e) => set({ on: e.target.value })}><option value="exam">Exam marks only</option><option value="total">Total marks (assignment + exam)</option></select>
            </div>
          </div>
          <div className="ui-field" style={{ marginBottom: 8 }}><label>Grade scale (minimum % of total marks)</label></div>
          {form.grades.map((g) => (
            <div key={g.key} className="rs-grade-row">
              <input type="text" maxLength={5} className={`rs-grade-name ${errors.bad[g.key].badName ? 'is-invalid' : ''}`} aria-label="Grade name" placeholder="A" value={g.grade} onChange={(e) => setGrade(g.key, { grade: e.target.value })} />
              <input type="number" step="any" min="0" max="100" className={`rs-grade-min ${errors.bad[g.key].badMin ? 'is-invalid' : ''}`} aria-label="Minimum %" placeholder="Min %" value={g.min} onChange={(e) => setGrade(g.key, { min: e.target.value })} />
              <span className="ui-muted" style={{ fontSize: 13 }}>% and above</span>
              <button type="button" className="rs-remove" aria-label={`Remove grade ${g.grade}`} onClick={() => set({ grades: form.grades.filter((x) => x.key !== g.key) })}><i className="fas fa-trash" /></button>
            </div>
          ))}
          <span className="rs-err">{errors.grades}</span>
          <button type="button" className="rs-icon-btn" style={{ marginTop: 8 }} onClick={() => set({ grades: [...form.grades, { key: Math.max(-1, ...form.grades.map((g) => g.key)) + 1, grade: '', min: '' }] })}><i className="fas fa-plus" /> Add grade</button>
        </div>
        <div className="ui-foot">
          <button type="button" className="ui-btn ui-btn-light" style={{ height: 44 }} onClick={() => { setSaved(''); setForm(toForm(DEFAULT_RULES)) }}>Reset to default</button>
          <button type="button" className="ui-btn ui-btn-primary" disabled={busy} onClick={save}><i className="fas fa-save" /> {busy ? 'Saving...' : 'Save Rules'}</button>
        </div>
      </div>
      <div className="ui-card ui-col-1">
        <div className="ui-head-title mb-3">Preview</div>
        <div className="rs-preview">
          {!ok ? 'Fix the fields in red to see the preview.' : (
            <>
              <div><b>Total marks:</b> {mark(total)}</div>
              <div><b>To pass:</b> at least {mark(passMarks)} {rules.pass_on === 'total' ? 'total marks' : 'exam marks'} ({mark(rules.pass_percent)}%)</div>
              <div><b>Grades:</b> {byMin(rules.grade_scale).map((g) => `${g.grade}: ${mark(Math.ceil(total * g.min) / 100)}+ marks`).join(' · ')}</div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
