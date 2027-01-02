import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ListHead, useSearch } from '../../components/Lists.jsx'
import Page from '../../components/Page.jsx'
import { deleteSubject, getSubjects } from '../../lib/data.js'
import { useFlash } from '../../lib/forms.jsx'
import { plural } from '../../lib/format.js'
import { bySemester } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

const NONE = []
const text = (s) => [s.id, s.name, s.course, s.teacher, s.semester]

export default function Subjects() {
  const load = useLoad('subjects', getSubjects)
  const flash = useFlash()
  const [semester, setSemester] = useState('')
  const all = load.data ?? NONE
  const semesters = useMemo(() => [...new Set(all.map((s) => s.semester).filter(Boolean))].sort(bySemester), [all])
  const filtered = useMemo(() => (semester ? all.filter((s) => s.semester === semester) : all), [all, semester])
  const [shown, search, setSearch] = useSearch(filtered, text)

  async function remove(s) {
    if (!window.confirm('Delete this subject? This cannot be undone.')) return
    await flash.run(() => deleteSubject(s.id), 'Subject Deleted Successfully.')
    load.reload()
  }

  return (
    <Page title="Manage Subjects" load={load}>
      {flash.view}
      <ListHead p="ss" title="Manage Subjects" placeholder="Search subjects" search={search} onSearch={setSearch} addTo="/hod/subjects/add" addText="+ Add Subject">
        <select className="st-sel" aria-label="Semester" value={semester} onChange={(e) => setSemester(e.target.value)}>
          <option value="">All Semesters</option>
          {semesters.map((s) => <option key={s}>{s}</option>)}
        </select>
      </ListHead>
      <div className="ss-card">
        <div className="scroll-x">
          <table className="ss-table">
            <thead><tr><th style={{ width: 70 }}>ID</th><th>Subject</th><th>Course</th><th>Teacher</th><th>Semester</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td><div className="ss-name"><span className="ss-mini"><i className="fas fa-book-open" /></span>{s.name}</div></td>
                  <td>{s.course}</td>
                  <td>{s.teacher}</td>
                  <td>{s.semester ? <span className="ss-pill">{s.semester}</span> : '-'}</td>
                  <td>
                    <div className="ss-acts">
                      <Link className="ss-ib ss-ib-e" to={`/hod/subjects/${s.id}`} title="Edit subject" aria-label="Edit subject"><i className="fas fa-pen" /></Link>
                      <button type="button" className="ss-ib ss-ib-d" title="Delete subject" aria-label="Delete subject" onClick={() => remove(s)}><i className="fas fa-trash" /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {load.data?.length === 0 && <tr><td colSpan="6"><div className="ss-empty">No subjects yet. Use &quot;Add Subject&quot; to create the first one.</div></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="ss-foot">{plural(filtered.length, 'subject')}</div>
      </div>
    </Page>
  )
}
