import { Link } from 'react-router-dom'
import { ListHead, useSearch } from '../../components/Lists.jsx'
import Page from '../../components/Page.jsx'
import { deleteCourse, getCourses } from '../../lib/data.js'
import { useFlash } from '../../lib/forms.jsx'
import { useLoad } from '../../lib/useLoad.js'

const NONE = []
const text = (c) => [c.name, `Course ID ${c.id}`]

export default function Courses() {
  const load = useLoad('courses', getCourses)
  const flash = useFlash()
  const [shown, search, setSearch] = useSearch(load.data ?? NONE, text)

  async function remove(c) {
    if (!window.confirm('Delete this course? This cannot be undone.')) return
    await flash.run(() => deleteCourse(c.id), 'Course Deleted Successfully.')
    load.reload()
  }

  return (
    <Page title="Manage Course" load={load}>
      {flash.view}
      <ListHead p="cr" title="Manage Course" placeholder="Search courses" search={search} onSearch={setSearch} addTo="/hod/courses/add" addText="+ Add Course" />
      <div className="cr-grid">
        {shown.map((c) => (
          <div key={c.id} className="cr-card">
            <div className="cr-icon"><i className="fas fa-book" /></div>
            <p className="cr-name">{c.name}</p>
            <p className="cr-id">Course ID {c.id}</p>
            <div className="cr-actions">
              <Link className="cr-btn cr-edit" to={`/hod/courses/${c.id}`}>Edit</Link>
              <button type="button" className="cr-btn cr-del" onClick={() => remove(c)}>Delete</button>
            </div>
          </div>
        ))}
        {load.data?.length === 0 && <div className="cr-empty">No courses yet. Use &quot;Add Course&quot; to create the first one.</div>}
      </div>
    </Page>
  )
}
