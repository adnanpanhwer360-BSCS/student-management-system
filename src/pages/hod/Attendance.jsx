import { useState } from 'react'
import { Bar, CELL, Ring, StudentPicker } from '../../components/Attendance.jsx'
import ClassFields, { noStudents } from '../../components/ClassFields.jsx'
import Page from '../../components/Page.jsx'
import { fitClass, getClassChoices, getClassDay, getMonth, getReportStudents, getStudentReport } from '../../lib/data.js'
import { showDate } from '../../lib/format.js'
import { useLoad } from '../../lib/useLoad.js'

const TABS = [['daily', 'Daily View'], ['monthly', 'Monthly View'], ['report', 'Student Report']]
const choices = async () => ({ ...(await getClassChoices()), students: await getReportStudents() })
const FIELDS = ['col-md-2 att-form-group form-group', 'col-md-3 att-form-group form-group', 'col-md-3 att-form-group form-group']
const TEXT = { P: 'Present', A: 'Absent', L: 'On Leave' }
const level = (p) => (p < 50 ? ['#dc2626', 'Shortage', 'A'] : p < 75 ? ['#d97706', 'Watch', 'L'] : ['#16a34a', 'Good', 'P'])
const Tag = ({ m, big, children }) => <span className={`soft-tag ${big ? 'big' : ''}`} style={{ background: CELL[m][0], color: CELL[m][1] }}>{children}</span>
const Status = ({ value }) => <Tag m={level(value)[2]}><b>{level(value)[1]}</b></Tag>
const Print = () => <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => window.print()}><i className="fas fa-print" /> Print</button>
const title = { fontSize: 16, fontWeight: 700, color: '#1e2433' }
const between = { display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }

export default function Attendance() {
  const load = useLoad('hod-attendance', choices)
  const [tab, setTab] = useState('daily')
  return (
    <Page title="View Attendance" load={load}>
      {() => {
        const tabs = <div className="att-tabs-wrap" role="tablist">{TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={`att-tab-btn ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>{label}</button>)}</div>
        const View = { daily: Daily, monthly: Monthly, report: Report }[tab]
        return <div className="att-ui pg-hod-att"><View tabs={tabs} choices={load.data} /></div>
      }}
    </Page>
  )
}

// Runs the View button: one request at a time, with the message below the filters
function useView() {
  const [state, setState] = useState({ data: null, message: '', busy: false })
  async function view(read) {
    setState({ data: null, message: '', busy: true })
    try {
      setState({ data: await read(), message: '', busy: false })
    } catch (e) {
      setState({ data: null, message: e.message, busy: false })
    }
  }
  return [state, view]
}
const stop = (message) => { throw new Error(message) }

const Message = ({ children }) => children && <div className="alert alert-warning" role="alert" style={{ marginBottom: 0 }}>{children}</div>
const View = ({ busy, width, label = 'View' }) => <div className={`${width} att-form-group form-group`} style={{ alignSelf: 'flex-end' }}><button type="submit" className="btn att-btn-primary btn-block" disabled={busy}>{busy ? 'Loading...' : label}</button></div>

function Daily({ tabs, choices: all }) {
  const [chosen, setPick] = useState({ semester: '', date: '' })
  const shown = fitClass(all, chosen, true)
  const { pick, subject } = shown
  const [{ data, message, busy }, view] = useView()
  const submit = (e) => {
    e.preventDefault()
    view(async () => {
      if (!pick.subject || !all.sessions.length) stop('Please add a subject and a session first.')
      if (!pick.session) stop(noStudents(subject))
      if (!pick.date) stop('Please pick a date from the calendar.')
      const day = await getClassDay(pick.subject, pick.session, pick.date)
      if (!day.taken) stop(`No attendance was taken for this subject on ${showDate(pick.date)}.`)
      return { date: pick.date, subject: subject.name, semester: subject.semester, students: day.students.filter((s) => s.mark !== '-').sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase())) }
    })
  }
  return (
    <>
      <div className="att-card">
        {tabs}
        <form className="row" onSubmit={submit}>
          <ClassFields css={FIELDS} semesters={all.semesters} shown={shown} choose={(key, value) => setPick({ ...pick, [key]: value })} />
          <div className="col-md-2 att-form-group form-group"><label htmlFor="date">Date</label><input type="date" id="date" className="form-control" value={pick.date} onChange={(e) => setPick({ ...pick, date: e.target.value })} /></div>
          <View busy={busy} width="col-md-2" label="View Attendance" />
        </form>
        <Message>{message}</Message>
      </div>
      {data && (
        <div className="att-card bordered">
          <div className="att-card-head" style={between}>
            <div><div style={title}>{data.subject}{data.semester && ` — ${data.semester}`}</div><div style={{ fontSize: 13, marginTop: 2, color: '#6c757d' }}>{showDate(data.date)}</div></div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>{['P', 'A', 'L'].map((m) => <Tag key={m} m={m}>{TEXT[m]} {data.students.filter((s) => s.mark === m).length}</Tag>)}<Print /></div>
          </div>
          <div className="att-card-body scroll-x">
            <table className="att-table">
              <thead><tr><th style={{ width: 70 }}>#</th><th>Student</th><th style={{ width: 200 }}>Status</th></tr></thead>
              <tbody>{data.students.map((s, i) => <tr key={s.id}><td>{i + 1}</td><td style={{ fontWeight: 600 }}>{s.name}</td><td><Tag m={s.mark}>{TEXT[s.mark]}</Tag></td></tr>)}</tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}

function Monthly({ tabs, choices: all }) {
  const [chosen, setPick] = useState({ semester: '', month: '' })
  const shown = fitClass(all, chosen, true)
  const { pick, subject } = shown
  const [{ data, message, busy }, view] = useView()
  const submit = (e) => {
    e.preventDefault()
    view(async () => {
      if (!pick.subject || !all.sessions.length) stop('Please add a subject and a session first.')
      if (!pick.session) stop(noStudents(subject))
      if (!pick.month) stop('Please pick a month.')
      const month = await getMonth(pick.subject, pick.session, pick.month)
      if (!month.held) stop('No classes were held for this subject in the chosen month.')
      return { ...month, subject: subject.name, semester: subject.semester }
    })
  }
  return (
    <>
      <div className="att-card">
        {tabs}
        <form className="row" onSubmit={submit}>
          <ClassFields css={FIELDS} semesters={all.semesters} shown={shown} choose={(key, value) => setPick({ ...pick, [key]: value })} />
          <div className="col-md-2 att-form-group form-group"><label htmlFor="month">Month</label><input type="month" id="month" className="form-control" value={pick.month} onChange={(e) => setPick({ ...pick, month: e.target.value })} /></div>
          <View busy={busy} width="col-md-2" />
        </form>
        <Message>{message}</Message>
      </div>
      {data && (
        <>
          <div className="row" style={{ marginBottom: 4 }}>
            {[['Total Students', data.students.length], ['Classes Held', data.held], ['Class Average', `${data.average}%`, '#d97706'], ['Below 75% (Shortage)', data.below]].map(([label, n, color], i) => (
              <div key={label} className="col-md-3 col-6 mb-3"><div className={`att-stat-card ${i === 3 ? 'danger' : ''}`}><div className="att-stat-label">{label}</div><div className="att-stat-value" style={{ color }}>{n}</div></div></div>
            ))}
          </div>
          <div className="att-card bordered">
            <div className="att-card-head" style={between}><div style={title}>{data.subject}{data.semester && ` — ${data.semester}`}</div><Print /></div>
            <div className="att-card-body scroll-x">
              <table className="att-table">
                <thead><tr><th>Student</th><th style={{ width: 90 }}>Present</th><th style={{ width: 90 }}>Absent</th><th style={{ width: 90 }}>Leave</th><th style={{ width: 220 }}>Attendance %</th><th style={{ width: 120 }}>Status</th></tr></thead>
                <tbody>
                  {data.students.map((s) => <tr key={s.id}><td style={{ fontWeight: 600 }}>{s.name}</td><td>{s.present}</td><td>{s.absent}</td><td>{s.leave}</td><td><Bar value={s.percent} color={level(s.percent)[0]} /></td><td><Status value={s.percent} /></td></tr>)}
                  {data.students.length === 0 && <tr><td colSpan="6">No students found for this subject&apos;s course, semester and session year.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  )
}

function Report({ tabs, choices: { students, semesters } }) {
  const [semester, setSemester] = useState('')
  const [student, setStudent] = useState(null)
  const [picked, setPicked] = useState(null)
  const [{ data, message, busy }, view] = useView()
  const submit = (e) => {
    e.preventDefault()
    setPicked(null)
    view(() => (student ? getStudentReport(student.id, semester) : stop('Please pick a student from the suggestions as you type.')))
  }
  const low = data?.subjects.filter((s) => s.percent < 75) ?? []
  const subject = data && (data.subjects.find((s) => s.id === picked) ?? low[0] ?? data.subjects[0])
  return (
    <>
      <div className="att-card">
        {tabs}
        <form className="row" onSubmit={submit}>
          <div className="col-md-2 att-form-group form-group">
            <label htmlFor="r_semester">Semester</label>
            <select id="r_semester" className="form-control" value={semester} onChange={(e) => setSemester(e.target.value)}><option value="">All Semesters</option>{semesters.map((s) => <option key={s}>{s}</option>)}</select>
          </div>
          <div className="col-md-8 att-form-group form-group"><StudentPicker students={students} onPick={setStudent} placeholder="Type a name, username or ID..." /></div>
          <View busy={busy} width="col-md-2" />
        </form>
        <Message>{message}</Message>
      </div>
      {data && (
        <>
          <div className="att-card" id="student_report_card">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 32 }}>
              <Ring value={data.overall} color={level(data.overall)[0]} />
              <div style={{ flex: 1, minWidth: 260 }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#1e2433' }}>{data.student.name}</div>
                <div style={{ fontSize: 13, color: '#8a94a6', marginTop: 2 }}>{data.student.username} - {data.student.semester || 'No semester'} - {data.student.course}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
                  {low.length > 0 && <Tag m="A" big>Below minimum (75%) in {low.length} subject{low.length > 1 ? 's' : ''}</Tag>}
                  <span className="soft-tag big" style={{ background: '#EEF2FF', color: '#3730A3' }}>{data.totals.held} classes held - {data.totals.present} present</span>
                </div>
              </div>
              <div style={{ alignSelf: 'flex-start' }}><Print /></div>
            </div>
          </div>
          <div className="att-card bordered">
            <div className="att-card-head"><div style={title}>Subject-wise Breakdown</div></div>
            <div className="att-card-body scroll-x">
              <table className="att-table">
                <thead><tr><th>Subject</th><th style={{ width: 90 }}>Held</th><th style={{ width: 90 }}>Present</th><th style={{ width: 90 }}>Absent</th><th style={{ width: 90 }}>Leave</th><th style={{ width: 220 }}>Attendance %</th><th style={{ width: 120 }}>Status</th></tr></thead>
                <tbody>
                  {data.subjects.map((s) => (
                    <tr key={s.id} className="clickable" tabIndex={0} onClick={() => setPicked(s.id)} onKeyDown={(e) => e.key === 'Enter' && setPicked(s.id)}>
                      <td style={{ fontWeight: 600 }}>{s.name}{s.semester && ` — ${s.semester}`}</td><td>{s.held}</td><td>{s.present}</td><td>{s.absent}</td><td>{s.leave}</td><td><Bar value={s.percent} color={level(s.percent)[0]} /></td><td><Status value={s.percent} /></td>
                    </tr>
                  ))}
                  {data.subjects.length === 0 && <tr><td colSpan="7">No subjects found for this student&apos;s course and semester.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          {subject && (
            <div className="att-card bordered">
              <div className="att-card-head" style={between}><div style={title}>Day-by-Day - {subject.name}</div><div style={{ fontSize: 13, color: '#6c757d' }}>Last 10 sessions</div></div>
              <div className="att-card-body" style={{ padding: '18px 22px', display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {subject.days.slice(-10).map((d) => (
                  <div key={d.date} style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 11, color: '#8a94a6', marginBottom: 6 }}>{d.short}</div>
                    <div style={{ width: 40, height: 32, borderRadius: 8, background: CELL[d.mark][0], color: CELL[d.mark][1], fontSize: 11, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{d.mark}</div>
                  </div>
                ))}
                {subject.days.length === 0 && <div style={{ color: '#8a94a6' }}>No classes held yet for this subject.</div>}
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}
