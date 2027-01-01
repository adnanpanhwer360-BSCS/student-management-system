import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Face, ListHead, Modal, useSearch, useSort } from '../../components/Lists.jsx'
import Page from '../../components/Page.jsx'
import { deleteAccount, getStudents } from '../../lib/data.js'
import { useFlash } from '../../lib/forms.jsx'
import { plural, showMomentDay, showTime } from '../../lib/format.js'
import { useLoad } from '../../lib/useLoad.js'

const NONE = []
const text = (s) => [s.user_no, s.name, `@${s.username}`, s.course, s.semester, s.session]
const COLUMNS = [
  ['ID', (s) => s.user_no, { width: 70 }],
  ['Student', (s) => s.name],
  ['Course', (s) => s.course || '-'],
  ['Semester', (s) => s.semester || '-'],
  ['Session', (s) => s.session || '-'],
  ['Actions', null, { textAlign: 'right' }],
]

export default function Students() {
  const load = useLoad('students', getStudents)
  const flash = useFlash()
  const [semester, setSemester] = useState('')
  const [course, setCourse] = useState('')
  const [viewed, setViewed] = useState(null)
  const all = load.data?.students ?? NONE
  const inSemester = useMemo(() => (semester ? all.filter((s) => s.semester === semester) : all), [all, semester])
  const filtered = useMemo(() => (course ? inSemester.filter((s) => s.course === course) : inSemester), [inSemester, course])
  const [found, search, setSearch] = useSearch(filtered, text)
  const [shown, head] = useSort(found, COLUMNS)

  async function remove(s) {
    if (!window.confirm('Delete this student? This cannot be undone.')) return
    await flash.run(() => deleteAccount(s.profile_id), 'Student Deleted Successfully.')
    load.reload()
  }

  return (
    <Page title="Manage Student" load={load}>
      {flash.view}
      <ListHead p="st" title="Manage Student" placeholder="Search students" search={search} onSearch={setSearch} addTo="/hod/students/add" addText="+ Add Student">
        <select className="st-sel" aria-label="Semester" value={semester} onChange={(e) => setSemester(e.target.value)}>
          <option value="">All Semesters</option>
          {load.data?.semesters.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className="st-sel" aria-label="Course" value={course} onChange={(e) => setCourse(e.target.value)}>
          <option value="">All Courses</option>
          {load.data?.courses.map((c) => <option key={c.id}>{c.name}</option>)}
        </select>
      </ListHead>
      <div className="st-card">
        <div className="st-wrap">
          <table className="st-table">
            <thead><tr>{head}</tr></thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id}>
                  <td>{s.user_no}</td>
                  <td>
                    <div className="st-who">
                      <Face person={s} css="st-av" />
                      <div><div className="st-nm">{s.name}</div><div className="st-un">@{s.username}</div></div>
                    </div>
                  </td>
                  <td>{s.course || '-'}</td>
                  <td>{s.semester ? <span className="st-pill">{s.semester}</span> : '-'}</td>
                  <td>{s.session || '-'}</td>
                  <td>
                    <div className="st-acts">
                      <button type="button" className="st-ib st-ib-v" title="View full details" aria-label="View full details" onClick={() => setViewed(s)}><i className="fas fa-eye" /></button>
                      <Link className="st-ib st-ib-e" to={`/hod/students/${s.profile_id}`} title="Edit" aria-label="Edit"><i className="fas fa-pen" /></Link>
                      <button type="button" className="st-ib st-ib-d" title="Delete" aria-label="Delete" onClick={() => remove(s)}><i className="fas fa-trash" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {inSemester.length === 0 && <div className="st-empty">No students found.</div>}
        <div className="st-foot">{plural(inSemester.length, 'student')}</div>
      </div>
      {viewed && <Details s={viewed} onClose={() => setViewed(null)} />}
    </Page>
  )
}

function Details({ s, onClose }) {
  const rows = [
    ['Username', s.username], ['Email', s.email], ['Address', s.address], ['Gender', s.gender], ['Course', s.course || '-'],
    ['Semester', s.semester || '-'], ['Session', s.session || '-'],
    ['Last Login', s.last_login ? showTime(s.last_login) : 'Never'], ['Date Joined', showMomentDay(s.created_at)],
  ]
  return (
    <Modal id="studentModal" title="Student Details" onClose={onClose} footer={<button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Close</button>}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 16 }}>
        {s.photo_url
          ? <img className="detail-pic" src={s.photo_url} alt="" />
          : <span className="detail-pic st-av" style={{ fontSize: 28 }}>{(s.first_name[0] + s.last_name[0]).toUpperCase()}</span>}
        <h5 style={{ margin: '8px 0 0', fontSize: 20, fontWeight: 500 }}>{s.name}</h5>
      </div>
      {rows.map(([label, value]) => <div key={label} className="detail-row"><div className="detail-label">{label}</div><div className="detail-value">{value}</div></div>)}
    </Modal>
  )
}
