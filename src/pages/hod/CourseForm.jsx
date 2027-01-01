import { Link, useParams } from 'react-router-dom'
import Page from '../../components/Page.jsx'
import { getCourse, saveCourse } from '../../lib/data.js'
import { useFlash, useForm } from '../../lib/forms.jsx'
import { useLoad } from '../../lib/useLoad.js'

export default function CourseForm() {
  const id = Number(useParams().id) || null
  const load = useLoad(`!course-${id}`, async () => (id ? (await getCourse(id)) ?? {} : {}))
  return (
    <Page title={id ? `Edit Course | #ID : ${id}` : 'Add Course'} load={load}>
      {() => <Form key={id} id={id} start={{ name: load.data.name ?? '' }} />}
    </Page>
  )
}

function Form({ id, start }) {
  const form = useForm(start)
  const flash = useFlash()
  async function submit(e) {
    e.preventDefault()
    const ok = await flash.run(() => saveCourse(id, form.values), id ? 'Course Updated Successfully.' : 'Course Added Successfully.')
    if (ok && !id) form.reset()
  }
  return (
    <div className="cf-wrap" style={{ maxWidth: 560 }}>
      {flash.view}
      <form className="cf-card" onSubmit={submit}>
        <div className="cf-head">
          <h3 className="cf-title">{id ? 'Edit Course' : 'Add Course'}</h3>
          {id && <span className="cf-pill">ID {id}</span>}
        </div>
        <label className="cf-label" htmlFor="name">Course Name</label>
        <input type="text" className="cf-input" placeholder="Enter course name" maxLength={255} required {...form.bind('name')} />
        <div className="cf-actions">
          <button type="submit" className="cf-primary" disabled={flash.busy}>{id ? 'Update Course' : 'Add Course'}</button>
          <Link className="cf-ghost" to="/hod/courses">Back</Link>
        </div>
      </form>
    </div>
  )
}
