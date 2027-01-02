import { useCallback, useEffect, useState } from 'react'
import { Bar, CELL, Ring, Seg, StudentPicker } from '../../components/Attendance.jsx'
import ClassFields, { noStudents } from '../../components/ClassFields.jsx'
import Page from '../../components/Page.jsx'
import { deleteClassDay, fitClass, getClassChoices, getClassDay, getHeldDates, getMonth, getReportStudents, getStudentReport, saveClassDay } from '../../lib/data.js'
import { plural, showDay, showMonth, showShort } from '../../lib/format.js'
import { level, today } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

const TABS = [['daily', 'Daily View'], ['monthly', 'Monthly View'], ['report', 'Student Report']]
const choices = async () => ({ ...(await getClassChoices()), students: await getReportStudents() })
const FIELDS = ['col-lg-2 col-md-6 att-field form-group', 'col-lg-3 col-md-6 att-field form-group', 'col-lg-3 col-md-6 att-field form-group']
const PILL = { P: ['green', 'Present'], A: ['red', 'Absent'], L: ['amber', 'On Leave'], '-': ['grey', 'Not marked'] }

export default function Attendance() {
  const load = useLoad('update-choices', choices)
  const [tab, setTab] = useState('daily')
  return (
    <Page title="View & Update Attendance" load={load}>
      {() => {
        const tabs = (
          <div className="att-tabs" role="tablist">
            {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={`att-tab-btn ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>{label}</button>)}
          </div>
        )
        const { subjects, sessions } = load.data
        const empty = !subjects.length || !sessions.length
        return (
          <div className="att-ui pg-update">
            {empty ? <div className="att-card att-filters">{tabs}<div className="alert alert-warning" style={{ marginBottom: 0 }}>{subjects.length ? 'No session year has been added yet.' : 'No subjects are assigned to you yet.'}</div></div> : (
              <>
                {/* All tabs stay alive, so nothing is lost when switching */}
                <div hidden={tab !== 'daily'}><Daily tabs={tabs} data={load.data} /></div>
                <div hidden={tab !== 'monthly'}><Monthly tabs={tabs} data={load.data} /></div>
                <div hidden={tab !== 'report'}><Report tabs={tabs} {...load.data} /></div>
              </>
            )}
          </div>
        )
      }}
    </Page>
  )
}

const Print = () => <button type="button" className="att-btn att-btn-light att-btn-sm" onClick={() => window.print()}><i className="fas fa-print" /> Print</button>

// ---------- Daily view and edit ----------
function Daily({ tabs, data }) {
  const { subjects, sessions } = data
  const [chosen, setPick] = useState({ semester: '', date: today() })
  const shown = fitClass(data, chosen, true)
  const { pick } = shown
  const [dates, setDates] = useState([])
  const [day, setDay] = useState(null) // { pick, students }
  const [draft, setDraft] = useState(null) // marks while editing
  const [message, setMessage] = useState('')
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)

  const readDates = useCallback(async (subject, session) => {
    const list = await getHeldDates(subject, session)
    setDates(list)
    return list
  }, [])
  useEffect(() => { readDates(pick.subject, pick.session).catch(() => setDates([])) }, [pick.subject, pick.session, readDates])

  const clear = () => { setDay(null); setDraft(null); setMessage(''); setSaved('') }
  const choose = (key, value) => { clear(); setPick(fitClass(data, { ...pick, [key]: value }, true).pick) }

  async function show(date) {
    const next = { ...pick, date }
    clear()
    setPick(next)
    if (!next.session) { setMessage(noStudents(shown.subject)); return }
    if (!date) { setMessage('Please pick a date.'); return }
    setBusy(true)
    try {
      const list = await readDates(next.subject, next.session)
      if (list.includes(date)) {
        const found = await getClassDay(next.subject, next.session, date)
        found.students.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
        setDay({ pick: next, students: found.students })
      } else setMessage(`No attendance was taken on ${showDay(date)}.`)
    } catch (e) {
      setMessage(e.message)
    }
    setBusy(false)
  }

  const markOf = (s) => (draft && s.mark !== 'L' ? draft[s.id] ?? (s.mark === '-' ? 'P' : s.mark) : s.mark)
  async function save() {
    setBusy(true)
    setMessage('')
    try {
      const marks = day.students.filter((s) => s.mark !== 'L').map((s) => ({ student_id: s.id, present: markOf(s) === 'P' }))
      if (marks.length) await saveClassDay(day.pick.subject, day.pick.session, day.pick.date, marks)
      setDay({ ...day, students: day.students.map((s) => ({ ...s, mark: markOf(s) })) })
      setDraft(null)
      setSaved(`Changes saved for ${showDay(day.pick.date)}.`)
    } catch (e) {
      setMessage(e.message)
    }
    setBusy(false)
  }

  async function remove() {
    if (!window.confirm(`Delete the attendance of ${showDay(day.pick.date)} for ${subject.name}? The marks of all students on this day are deleted. This cannot be undone.`)) return
    setBusy(true)
    setMessage('')
    try {
      await deleteClassDay(day.pick.subject, day.pick.session, day.pick.date)
      const text = `Attendance of ${showDay(day.pick.date)} was deleted.`
      clear()
      await readDates(day.pick.subject, day.pick.session)
      setSaved(text)
    } catch (e) {
      setMessage(e.message)
    }
    setBusy(false)
  }

  const inMonth = dates.filter((d) => d.startsWith((pick.date || today()).slice(0, 7)))
  const subject = subjects.find((s) => s.id === pick.subject)
  const count = (m) => day.students.filter((s) => markOf(s) === m).length

  return (
    <>
      <div className="att-card att-filters">
        {tabs}
        <form className="row" onSubmit={(e) => { e.preventDefault(); show(pick.date) }}>
          <ClassFields p="d_" css={FIELDS} semesters={data.semesters} shown={shown} choose={choose} />
          <div className="col-lg-2 col-md-6 att-field form-group"><label htmlFor="d_date">Date</label><input type="date" id="d_date" className="form-control" value={pick.date} onChange={(e) => choose('date', e.target.value)} /></div>
          <div className="col-lg-2 col-md-6 att-field form-group" style={{ alignSelf: 'flex-end' }}><button type="submit" className="att-btn att-btn-primary btn-block" disabled={busy}>Show</button></div>
        </form>
        <div className="att-chips">
          <span className="att-chips-label">Taken this month:</span>
          {inMonth.map((d) => <button key={d} type="button" className={`att-chip ${day && d === pick.date ? 'on' : ''}`} aria-pressed={!!day && d === pick.date} onClick={() => show(d)}>{showShort(d)}</button>)}
          {inMonth.length === 0 && <span className="att-chip-none">None</span>}
        </div>
        {message && <div className="alert alert-warning" role="alert" style={{ margin: '16px 0 0' }}>{message}</div>}
      </div>
      {saved && <div className="alert alert-success" role="status">{saved}</div>}
      {day && (
        <div className="att-card flush">
          <div className="att-head">
            <div>
              <div className="att-head-title">{subject.name} {subject.semester && <span className="att-pill blue">{subject.semester}</span>}</div>
              <div className="att-head-meta">{showDay(day.pick.date)} · Session {sessions.find((s) => s.id === day.pick.session).long}</div>
            </div>
            <div className="att-head-tools">
              {['P', 'A', 'L', '-'].filter((m) => m !== '-' || count('-') > 0).map((m) => <span key={m} className={`att-pill ${PILL[m][0]}`}>{PILL[m][1]} {count(m)}</span>)}
              {!draft && <button type="button" className="att-btn att-btn-primary att-btn-sm" onClick={() => { setDraft({}); setSaved('') }}>Edit Attendance</button>}
              {!draft && <button type="button" className="att-btn att-btn-red att-btn-sm" disabled={busy} onClick={remove}><i className="fas fa-trash" /> Delete Day</button>}
              <Print />
            </div>
          </div>
          <div className="scroll-x">
            <table className="att-table">
              <thead><tr><th style={{ width: 40 }}>#</th><th>Student</th><th style={{ width: 90 }}>ID</th><th className="att-right" style={{ width: 240 }}>Status</th></tr></thead>
              <tbody>
                {day.students.map((s, i) => {
                  const m = markOf(s)
                  return (
                    <tr key={s.id}>
                      <td className="att-muted">{i + 1}</td><td className="att-name">{s.name}</td><td className="att-muted">{s.no}</td>
                      <td className="att-right">{draft && m !== 'L' ? <Seg name={s.name} value={m} onChange={(v) => setDraft({ ...draft, [s.id]: v })} /> : <span className={`att-pill ${PILL[m][0]}`}>{PILL[m][1]}</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {draft && (
            <div className="att-foot">
              <button type="button" className="att-btn att-btn-light" onClick={() => setDraft(null)}>Cancel</button>
              <button type="button" className="att-btn att-btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving...' : 'Save Changes'}</button>
            </div>
          )}
        </div>
      )}
    </>
  )
}

// ---------- Monthly view ----------
function Monthly({ tabs, data }) {
  const { subjects, sessions } = data
  const [chosen, setPick] = useState({ semester: '', month: today().slice(0, 7) })
  const shown = fitClass(data, chosen, true)
  const { pick } = shown
  const [result, setResult] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const choose = (key, value) => setPick(fitClass(data, { ...pick, [key]: value }, true).pick)

  async function view(e) {
    e.preventDefault()
    setResult(null)
    setMessage('')
    if (!pick.session) { setMessage(noStudents(shown.subject)); return }
    if (!pick.month) { setMessage('Please pick a month.'); return }
    setBusy(true)
    try {
      const month = await getMonth(pick.subject, pick.session, pick.month)
      if (month.held) setResult({ ...month, pick })
      else setMessage(`No classes were held for this subject in ${showMonth(pick.month)}.`)
    } catch (problem) {
      setMessage(problem.message)
    }
    setBusy(false)
  }
  const subject = subjects.find((s) => s.id === result?.pick.subject)

  return (
    <>
      <div className="att-card att-filters">
        {tabs}
        <form className="row" onSubmit={view}>
          <ClassFields p="m_" css={FIELDS} semesters={data.semesters} shown={shown} choose={choose} />
          <div className="col-lg-2 col-md-6 att-field form-group"><label htmlFor="m_month">Month</label><input type="month" id="m_month" className="form-control" value={pick.month} onChange={(e) => choose('month', e.target.value)} /></div>
          <div className="col-lg-2 col-md-6 att-field form-group" style={{ alignSelf: 'flex-end' }}><button type="submit" className="att-btn att-btn-primary btn-block" disabled={busy}>{busy ? 'Loading...' : 'View'}</button></div>
        </form>
        {message && <div className="alert alert-warning" role="alert" style={{ marginBottom: 0 }}>{message}</div>}
      </div>
      {result && (
        <>
          <div className="att-stats">
            <div className="att-stat"><div className="att-stat-label">Total Students</div><div className="att-stat-value">{result.students.length}</div></div>
            <div className="att-stat"><div className="att-stat-label">Classes Held</div><div className="att-stat-value">{result.held}</div></div>
            <div className="att-stat"><div className="att-stat-label">Class Average</div><div className="att-stat-value" style={{ color: '#B45309' }}>{result.average}%</div></div>
            <div className="att-stat danger"><div className="att-stat-label">Below 75% (Shortage)</div><div className="att-stat-value" style={{ color: '#DC2626' }}>{result.below}</div></div>
          </div>
          <div className="att-card flush">
            <div className="att-head">
              <div>
                <div className="att-head-title">{subject.name} {subject.semester && <span className="att-pill blue">{subject.semester}</span>}</div>
                <div className="att-head-meta">{showMonth(result.pick.month)} · Session {sessions.find((s) => s.id === result.pick.session).long}</div>
              </div>
              <div className="att-head-tools"><Print /></div>
            </div>
            <div className="scroll-x">
              <table className="att-table" style={{ minWidth: 720 }}>
                <thead><tr><th>Student</th><th style={{ width: 80 }}>Present</th><th style={{ width: 80 }}>Absent</th><th style={{ width: 80 }}>Leave</th><th style={{ width: 220 }}>Attendance %</th><th style={{ width: 110 }}>Status</th></tr></thead>
                <tbody>
                  {result.students.map((s) => (
                    <tr key={s.id}><td className="att-name">{s.name}</td><td>{s.present}</td><td>{s.absent}</td><td>{s.leave}</td><td><Bar value={s.percent} /></td><td><span className={`att-pill ${level(s.percent).kind}`}>{level(s.percent).label}</span></td></tr>
                  ))}
                  {result.students.length === 0 && <tr><td colSpan="6" className="att-muted">No students found for this subject&apos;s course, semester and session year.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          <div className="att-card flush">
            <div className="att-head">
              <div className="att-head-title">Register — {showMonth(result.pick.month)}</div>
              <div className="att-legend">{['P', 'A', 'L', '-'].map((m) => <span key={m}><Cell m={m} />{['Present', 'Absent', 'Leave', 'Not marked']['PAL-'.indexOf(m)]}</span>)}</div>
            </div>
            <div className="scroll-x" style={{ padding: '8px 0' }}>
              <table className="att-reg">
                <thead><tr><th>Student</th>{result.dates.map((d) => <th key={d}>{d}</th>)}</tr></thead>
                <tbody>{result.students.map((s) => <tr key={s.id}><td>{s.name}</td>{s.cells.map((m, i) => <td key={result.dates[i]}><Cell m={m} /></td>)}</tr>)}</tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  )
}
const Cell = ({ m }) => <span className="att-cell" style={{ background: CELL[m][0], color: CELL[m][1] }}>{m}</span>

// ---------- Student report ----------
function Report({ tabs, students, semesters }) {
  const [semester, setSemester] = useState('')
  const [student, setStudent] = useState(null)
  const [data, setData] = useState(null)
  const [picked, setPicked] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function view(e) {
    e.preventDefault()
    setData(null)
    setMessage('')
    if (!student) { setMessage('Please pick a student from the list as you type.'); return }
    setBusy(true)
    try {
      const report = await getStudentReport(student.id, semester)
      setData(report)
      setPicked((report.subjects.find((s) => s.percent < 75) ?? report.subjects[0]).id)
    } catch (problem) {
      setMessage(problem.message)
    }
    setBusy(false)
  }
  const subject = data?.subjects.find((s) => s.id === picked)
  const low = data?.subjects.filter((s) => s.percent < 75).length

  return (
    <>
      <div className="att-card att-filters">
        {tabs}
        <form className="row" onSubmit={view}>
          <div className="col-lg-2 col-md-3 att-field form-group">
            <label htmlFor="r_semester">Semester</label>
            <select id="r_semester" className="form-control" value={semester} onChange={(e) => setSemester(e.target.value)}><option value="">All Semesters</option>{semesters.map((s) => <option key={s}>{s}</option>)}</select>
          </div>
          <div className="col-lg-8 col-md-6 att-field form-group"><StudentPicker students={students} onPick={setStudent} showNo placeholder="Type a name, username or ID" /></div>
          <div className="col-lg-2 col-md-3 att-field form-group" style={{ alignSelf: 'flex-end' }}><button type="submit" className="att-btn att-btn-primary btn-block" disabled={busy}>{busy ? 'Loading...' : 'View'}</button></div>
        </form>
        {message && <div className="alert alert-warning" role="alert" style={{ marginBottom: 0 }}>{message}</div>}
      </div>
      {data && (
        <>
          <div className="att-card">
            <div className="att-profile">
              <Ring value={data.overall} color={data.level.color} />
              <div style={{ flex: '1 1 280px', minWidth: 0 }}>
                <div style={{ fontSize: 20, fontWeight: 800 }}>{data.student.name}</div>
                <div className="att-head-meta">{[`ID ${data.student.user_no}`, data.student.semester, data.student.course, `Session ${data.student.session}`].filter(Boolean).join(' · ')}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
                  {low > 0 && <span className="att-pill red big">Below 75% in {plural(low, 'subject')}</span>}
                  <span className="att-pill indigo">{data.totals.held} classes held · {data.totals.present} present</span>
                </div>
              </div>
              <div className="att-head-tools" style={{ alignSelf: 'flex-start' }}><Print /></div>
            </div>
          </div>
          <div className="att-card flush">
            <div className="att-head"><div className="att-head-title">Your Subjects</div></div>
            <div className="scroll-x">
              <table className="att-table" style={{ minWidth: 720 }}>
                <thead><tr><th>Subject</th><th style={{ width: 70 }}>Held</th><th style={{ width: 80 }}>Present</th><th style={{ width: 80 }}>Absent</th><th style={{ width: 70 }}>Leave</th><th style={{ width: 200 }}>Attendance %</th><th style={{ width: 110 }}>Status</th></tr></thead>
                <tbody>
                  {data.subjects.map((s) => (
                    <tr key={s.id} className={`clickable ${s.id === picked ? 'selected' : ''}`} tabIndex={0} onClick={() => setPicked(s.id)} onKeyDown={(e) => e.key === 'Enter' && setPicked(s.id)}>
                      <td className="att-name">{s.name}{s.semester && ` — ${s.semester}`}</td><td>{s.held}</td><td>{s.present}</td><td>{s.absent}</td><td>{s.leave}</td><td><Bar value={s.percent} /></td><td><span className={`att-pill ${s.level.kind}`}>{s.level.label}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="att-card flush">
            <div className="att-head"><div className="att-head-title">Day-by-Day — {subject.name}</div><div className="att-head-meta" style={{ margin: 0 }}>Last 10 sessions</div></div>
            <div className="att-days">
              {subject.days.slice(-10).map((d) => <div key={d.date} className="att-day"><div className="att-day-date">{d.short}</div><div className="att-day-box" style={{ background: CELL[d.mark][0], color: CELL[d.mark][1] }}>{d.mark}</div></div>)}
              {subject.days.length === 0 && <div className="att-muted">No classes held yet for this subject.</div>}
            </div>
          </div>
        </>
      )}
    </>
  )
}
