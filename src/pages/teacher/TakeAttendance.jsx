import { useRef, useState } from 'react'
import { Seg } from '../../components/Attendance.jsx'
import ClassFields, { noStudents } from '../../components/ClassFields.jsx'
import Page from '../../components/Page.jsx'
import { FUTURE, fitClass, getClassChoices, getClassDay, saveClassDay } from '../../lib/data.js'
import { showDay } from '../../lib/format.js'
import { today } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

const short = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
const FIELDS = ['col-lg-2 col-md-6 att-field form-group', 'col-lg-3 col-md-6 att-field form-group', 'col-lg-3 col-md-6 att-field form-group']
const STATUS = { taken: ['amber', 'Already taken — saving will update it'], saved: ['green', 'Saved'], new: ['grey', 'Not taken yet for this date'] }

export default function TakeAttendance() {
  const load = useLoad('class-choices', getClassChoices)
  return <Page title="Take Attendance" load={load}>{() => <Take data={load.data} />}</Page>
}

function Take({ data }) {
  const { subjects, sessions } = data
  const [chosen, setPick] = useState({ semester: '', date: today() })
  const shown = fitClass(data, chosen)
  const { pick } = shown
  const [list, setList] = useState(null) // { students, status, pick }
  const [message, setMessage] = useState('')
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState('')
  const [search, setSearch] = useState('')
  const turn = useRef(0)

  async function open(next) {
    setSaved('')
    if (!next.session) { setList(null); setMessage(noStudents(subjects.find((s) => s.id === next.subject))); return }
    if (!next.date) { setMessage('Please pick a date first.'); return }
    if (next.date > today()) { setList(null); setMessage(FUTURE); return }
    setMessage('')
    const mine = (turn.current += 1)
    setBusy('load')
    try {
      const day = await getClassDay(next.subject, next.session, next.date)
      if (mine !== turn.current) return
      // Everyone starts as Present
      setList({ pick: next, status: day.taken ? 'taken' : 'new', students: day.students.map((s) => ({ ...s, mark: s.mark === '-' ? 'P' : s.mark })) })
      setSearch('')
    } catch (e) {
      if (mine === turn.current) setMessage(e.message)
    }
    if (mine === turn.current) setBusy('')
  }
  // Another semester, subject, session or date loads the list again when it is already open
  function choose(key, value) {
    const next = fitClass(data, { ...pick, [key]: value }).pick
    setPick(next)
    if (list) open(next)
    else setMessage('')
  }
  function setMarks(test, value) {
    setSaved('')
    setList((l) => ({ ...l, students: l.students.map((s) => (s.mark !== 'L' && test(s) ? { ...s, mark: value } : s)) }))
  }
  const count = (m) => list.students.filter((s) => s.mark === m).length

  async function save() {
    setBusy('save')
    setMessage('')
    try {
      const marks = list.students.filter((s) => s.mark !== 'L').map((s) => ({ student_id: s.id, present: s.mark === 'P' }))
      await saveClassDay(list.pick.subject, list.pick.session, list.pick.date, marks)
      setSaved(`Attendance saved for ${showDay(list.pick.date)} — ${count('P')} present, ${count('A')} absent, ${count('L')} on leave.`)
      setList((l) => ({ ...l, status: 'saved' }))
    } catch (e) {
      setMessage(e.message)
    }
    setBusy('')
  }

  const q = search.trim().toLowerCase()
  const visible = list?.students.map((s, i) => ({ ...s, i })).filter((s) => !q || s.name.toLowerCase().includes(q) || String(s.no) === q)
  const subject = subjects.find((s) => s.id === list?.pick.subject)
  const session = sessions.find((s) => s.id === list?.pick.session)

  return (
    <div className="att-ui pg-take">
      <div className="att-card">
        {subjects.length === 0 || sessions.length === 0 ? (
          <div className="att-empty" style={{ padding: '8px 0' }}>{subjects.length ? 'No session year has been added yet.' : 'No subjects are assigned to you yet. Ask the HOD to assign a subject first.'}</div>
        ) : (
          <form className="row" onSubmit={(e) => { e.preventDefault(); open(pick) }}>
            <ClassFields css={FIELDS} semesters={data.semesters} shown={shown} choose={choose} />
            <div className="col-lg-2 col-md-6 att-field form-group">
              <label htmlFor="date">Date</label>
              <input type="date" id="date" className="form-control" max={today()} value={pick.date} onChange={(e) => choose('date', e.target.value)} />
            </div>
            <div className="col-lg-2 col-md-6 att-field form-group" style={{ alignSelf: 'flex-end' }}>
              <button type="submit" className="att-btn att-btn-primary btn-block" disabled={busy === 'load'}>{busy === 'load' ? 'Loading...' : 'Load Students'}</button>
            </div>
          </form>
        )}
        {message && <div className="alert alert-warning" role="alert" style={{ margin: '12px 0 0' }}>{message}</div>}
      </div>

      {list && (
        <>
          <div className="att-context">
            <div className="att-context-left">
              <span className="att-pill blue">{subject?.semester || 'No semester set'}</span>
              <span className="att-context-subject">{subject?.name}</span>
              <span className="att-context-meta">· Session {session?.long} · {showDay(list.pick.date)}</span>
            </div>
            <span className={`att-pill ${STATUS[list.status][0]}`}>{STATUS[list.status][1]}</span>
          </div>
          <div className="att-stats">
            {[['Total', list.students.length], ['Present', count('P'), '#15803D'], ['Absent', count('A'), '#B91C1C'], ['On Leave', count('L'), '#B45309']].map(([label, n, color]) => (
              <div key={label} className="att-stat"><div className="att-stat-label">{label}</div><div className="att-stat-value" style={{ color }}>{n}</div></div>
            ))}
          </div>
          {saved && <div className="alert alert-success" role="status">{saved}</div>}
          <div className="att-card flush">
            <div className="att-list-head">
              <div className="att-list-title">Students <span style={{ color: '#64748B', fontWeight: 600 }}>({list.students.length})</span></div>
              <div className="att-list-tools">
                <div className="att-search"><i className="fas fa-search" /><input type="text" placeholder="Search name or ID" aria-label="Search student" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
                <button type="button" className="att-btn att-btn-green" onClick={() => setMarks(() => true, 'P')}>All Present</button>
                <button type="button" className="att-btn att-btn-red" onClick={() => setMarks(() => true, 'A')}>All Absent</button>
              </div>
            </div>
            <div className="scroll-x">
              <table className="att-table">
                <thead><tr><th>#</th><th>Student</th><th>ID</th><th>Status</th></tr></thead>
                <tbody>
                  {visible.map((s) => (
                    <tr key={s.id} className={s.mark === 'L' ? 'is-leave' : s.mark === 'A' ? 'is-absent' : ''}>
                      <td className="att-num">{s.i + 1}</td>
                      <td><div className="att-student"><span className="att-avatar">{short(s.name)}</span><span>{s.name}</span></div></td>
                      <td className="att-id">{s.no}</td>
                      <td>{s.mark === 'L'
                        ? <span className="att-leave-tag"><i className="fas fa-lock" /> On approved leave</span>
                        : <Seg name={s.name} value={s.mark} onChange={(v) => setMarks((x) => x.id === s.id, v)} />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {visible.length === 0 && <div className="att-empty">{list.students.length ? 'No student matches your search.' : "No students found for this subject's course, semester and session year."}</div>}
            <div className="att-footer"><button type="button" className="att-btn att-btn-primary" disabled={busy !== '' || list.students.length === 0} onClick={save}>{busy === 'save' ? 'Saving...' : 'Save Attendance'}</button></div>
          </div>
        </>
      )}
    </div>
  )
}
