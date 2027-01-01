import { Link } from 'react-router-dom'
import Page from '../../components/Page.jsx'
import { getHodHome } from '../../lib/data.js'
import { shorten, showDate } from '../../lib/format.js'
import { useLoad } from '../../lib/useLoad.js'
import './Home.css'

const STATUS = [
  ['Pending', { background: '#FEF3C7', color: '#92400E' }],
  ['Approved', { background: '#DCFCE7', color: '#166534' }],
  ['Rejected', { background: '#FEE2E2', color: '#991B1B' }],
]

export default function HodHome() {
  const { data, error } = useLoad('hod-home', getHodHome)
  if (!data) return <Page edge>{error && <div className="hd">{error}</div>}</Page>

  const biggest = Math.max(1, ...data.byCourse.map((c) => c.count))
  const stats = [
    ['St', 'Students', data.students, '/hod/students', '#DBEAFE', '#1D4ED8'],
    ['Tc', 'Teacher', data.teachers, '/hod/teachers', '#FCE7F3', '#BE185D'],
    ['Co', 'Courses', data.courses, '/hod/courses', '#FEF3C7', '#B45309'],
    ['Su', 'Subjects', data.subjects, '/hod/subjects', '#DCFCE7', '#15803D'],
  ]

  return (
    <Page edge>
      <div className="hd">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
          <div><h1>Dashboard</h1><div className="hd-sub" style={{ marginTop: 4 }}>A quick look at your department today.</div></div>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link className="hd-btn" to="/hod/announcements">Post announcement</Link>
            <Link className="hd-btn pri" to="/hod/students/add">+ Add Student</Link>
          </div>
        </div>

        <section className="hd-grid hd-stats">
          {stats.map(([chip, label, n, to, background, color]) => (
            <Link key={label} to={to} className="hd-card hd-stat" style={{ color: 'inherit' }}>
              <div className="hd-chip" style={{ background, color }} aria-hidden="true">{chip}</div>
              <div><div className="hd-num">{n}</div><div className="hd-sub">{label}</div></div>
            </Link>
          ))}
        </section>

        <section className="hd-grid hd-two">
          <div className="hd-card">
            <h2>Students by course</h2>
            {data.byCourse.map((c) => (
              <div key={c.id} className="hd-bar">
                <span>{c.name}</span>
                <div className="hd-trk"><div className="hd-fil" style={{ width: `${Math.floor((c.count * 100) / biggest)}%` }} /></div>
                <b>{c.count}</b>
              </div>
            ))}
            {data.byCourse.length === 0 && <div className="hd-sub">No courses yet.</div>}
          </div>
          <div className="hd-card">
            <h2>Announcements</h2>
            {data.announcements.map((a) => (
              <div key={a.id} className="hd-ann">
                <div style={{ fontSize: 14, fontWeight: 600 }}>{a.title}</div>
                <div className="hd-sub">{shorten(a.message, 60)}</div>
              </div>
            ))}
            {data.announcements.length === 0 && <div className="hd-sub">No announcements yet.</div>}
          </div>
        </section>

        <section className="hd-grid hd-two">
          <div className="hd-card" style={{ overflowX: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2>Student leave requests</h2>
              <Link to="/hod/leave" className="hd-sub">View all ({data.pendingLeaves} pending)</Link>
            </div>
            <table>
              <thead><tr><th>Student</th><th>Leave dates</th><th>Reason</th><th>Status</th></tr></thead>
              <tbody>
                {data.leaves.map((l) => (
                  <tr key={l.id}>
                    <td>{l.name}</td>
                    <td>{showDate(l.start_date)}{l.end_date && ` to ${showDate(l.end_date)}`}</td>
                    <td>{shorten(l.reason, 30)}</td>
                    <td><span className="hd-pill" style={STATUS[l.status][1]}>{STATUS[l.status][0]}</span></td>
                  </tr>
                ))}
                {data.leaves.length === 0 && <tr><td colSpan="4" className="hd-sub">No leave requests yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="hd-card">
            <h2>Quick actions</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Link className="hd-qa" to="/hod/teachers/add">+ Add Staff</Link>
              <Link className="hd-qa" to="/hod/courses/add">+ Add Course</Link>
              <Link className="hd-qa" to="/hod/fees">Fees</Link>
              <Link className="hd-qa" to="/hod/attendance">Attendance</Link>
            </div>
          </div>
        </section>
      </div>
    </Page>
  )
}
