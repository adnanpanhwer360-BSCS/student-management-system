import { Link } from 'react-router-dom'
import Page from '../../components/Page.jsx'
import { Avatar, Stat } from '../../components/Ui.jsx'
import { useAuth } from '../../lib/auth.jsx'
import { getTeacherHome } from '../../lib/data.js'
import { percent } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'
import './Home.css'

const s = (n) => (n === 1 ? '' : 's')
const tone = (p) => (p < 50 ? '#DC2626' : p < 75 ? '#B45309' : '#15803D')

export default function TeacherHome() {
  const { user } = useAuth()
  const { data, error } = useLoad('teacher-home', getTeacherHome)
  if (!data) return <Page title="Teacher Home">{error}</Page>

  const most = Math.max(1, ...data.subjects.map((x) => x.days))

  return (
    <Page title="Teacher Home">
      <div className="ui">
        <div className="ui-card ui-welcome">
          <div className="ui-person">
            <Avatar person={user} />
            <div>
              <div className="ui-big-name">Welcome, {user.first_name} {user.last_name}</div>
              <div className="ui-meta">Teacher · {data.subjects.length} subject{s(data.subjects.length)}</div>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <Link className="ui-btn ui-btn-primary" to="/teacher/take-attendance"><i className="fas fa-plus" /> Take Attendance</Link>
            <Link className="ui-btn ui-btn-light" style={{ height: 44 }} to="/teacher/results">Add Result</Link>
          </div>
        </div>

        <div className="ui-stats">
          <Stat tone="blue" icon="fas fa-users" label="Students" value={data.students.length} />
          <Stat to="/teacher/attendance" tone="green" icon="fas fa-calendar-check" label="Attendance Taken" color="#15803D" value={data.subjects.reduce((n, x) => n + x.days, 0)} />
          <Stat tone="indigo" icon="fas fa-book" label="Subjects" value={data.subjects.length} />
        </div>

        <div className="ui-row">
          <div className="ui-col-1" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="ui-card flush" style={{ marginBottom: 0 }}>
              <div className="ui-head"><h3 className="ui-head-title">Attendance Taken by Subject</h3></div>
              <div className="ui-body">
                {data.subjects.map((x) => (
                  <div key={x.id} className="ui-subject">
                    <div className="ui-subject-top">
                      <span className="ui-strong">{x.name}{x.semester && <span className="ui-muted" style={{ fontWeight: 500 }}> · {x.semester}</span>}</span>
                      <span className="ui-muted">{x.days} day{s(x.days)} taken</span>
                    </div>
                    <div className="ui-split"><div style={{ width: `${(x.days * 100) / most}%`, background: '#2563EB' }} /></div>
                  </div>
                ))}
                {data.subjects.length === 0 && <div className="ui-empty">No subjects assigned yet.</div>}
              </div>
            </div>

            <div className="ui-card flush" style={{ marginBottom: 0 }}>
              <div className="ui-head" style={{ borderBottom: 'none' }}>
                <h3 className="ui-head-title">Top 3 Students</h3>
                <span className="ui-muted" style={{ fontSize: 12, fontWeight: 600 }}>Total marks</span>
              </div>
              {data.top.map((t, i) => (
                <div key={t.id} className="ui-top">
                  <span className={`ui-rank r${i + 1}`}>{i + 1}</span>
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                    <span className="ui-strong">{t.name}</span>
                    <span className="ui-muted" style={{ fontSize: 12 }}>Assignment + Exam</span>
                  </span>
                  <span className="ui-top-total">{t.total}</span>
                </div>
              ))}
              {data.top.length === 0 && <div className="ui-empty" style={{ borderTop: '1px solid #EEF0F4' }}>No results added yet.</div>}
            </div>
          </div>

          <div className="ui-card flush ui-col-2">
            <div className="ui-head">
              <h3 className="ui-head-title">Student Attendance</h3>
              <Link to="/teacher/attendance" style={{ fontSize: 13, fontWeight: 600 }}>View all</Link>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="ui-table" style={{ minWidth: 520 }}>
                <thead>
                  <tr><th>Student</th><th style={{ width: 80 }}>Present</th><th style={{ width: 80 }}>Absent</th><th style={{ width: 220 }}>Attendance %</th></tr>
                </thead>
                <tbody>
                  {data.students.map((x) => {
                    const p = percent(x.present, x.present + x.absent)
                    return (
                      <tr key={x.id}>
                        <td className="ui-strong">{x.name}</td>
                        <td>{x.present}</td>
                        <td>{x.absent}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ flex: 1, height: 8, background: 'var(--ring, #EEF0F4)', borderRadius: 4, overflow: 'hidden' }}>
                              <div style={{ height: '100%', width: `${p}%`, background: tone(p) }} />
                            </div>
                            <span style={{ width: 40, fontSize: 13, fontWeight: 700, color: tone(p) }}>{p}%</span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {data.students.length === 0 && <tr><td colSpan="4"><div className="ui-empty">No students yet.</div></td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </Page>
  )
}
