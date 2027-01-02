import { Link, useParams } from 'react-router-dom'
import Page from '../../components/Page.jsx'
import { getSubjectForm, saveSubject } from '../../lib/data.js'
import { SemesterField, useFlash, useForm } from '../../lib/forms.jsx'
import { useLoad } from '../../lib/useLoad.js'

export default function SubjectForm() {
  const id = Number(useParams().id) || null
  const load = useLoad(`!subject-${id}`, () => getSubjectForm(id))
  return (
    <Page title={id ? `Edit Subject | #ID : ${id}` : 'Add Subject'} load={load}>
      {() => <Form key={id} id={id} {...load.data} onSaved={load.reload} />}
    </Page>
  )
}

function Form({ id, subject, courses, teachers, semesters, onSaved }) {
  const form = useForm({
    name: subject?.name ?? '', semester: subject?.semester ?? '', semester_other: '', credit_hours: subject?.credit_hours ?? 3,
    course_id: subject?.course_id ?? courses[0]?.id ?? '', teacher_id: subject?.teacher_id ?? teachers[0]?.id ?? '',
  })
  const flash = useFlash()
  async function submit(e) {
    e.preventDefault()
    const ok = await flash.run(() => saveSubject(id, form.values), id ? 'Subject Updated Successfully.' : 'Subject Added Successfully!')
    if (ok) onSaved()
    if (ok && !id) form.reset()
  }
  return (
    <div className="cf-wrap">
      {flash.view}
      <form className="cf-card" onSubmit={submit}>
        <div className="cf-head">
          <h3 className="cf-title">{id ? 'Edit Subject' : 'Add Subject'}</h3>
          {id && <span className="cf-pill">ID {id}</span>}
        </div>
        <div className="cf-two">
          <div>
            <label className="cf-label" htmlFor="name">Subject Name</label>
            <input type="text" className="cf-input" placeholder="Enter subject" maxLength={255} required {...form.bind('name')} />
          </div>
          <div>
            <label className="cf-label" htmlFor="semester">Semester</label>
            <SemesterField form={form} options={semesters} css="cf-input" required />
          </div>
          <div>
            <label className="cf-label" htmlFor="course_id">Course</label>
            <select className="cf-input" required {...form.bind('course_id')}>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="cf-label" htmlFor="teacher_id">Teacher</label>
            <select className="cf-input" required {...form.bind('teacher_id')}>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className="cf-label" htmlFor="credit_hours">Credit Hours</label>
            <input type="number" className="cf-input" min={1} max={6} step={1} required {...form.bind('credit_hours')} />
          </div>
        </div>
        <div className="cf-actions">
          <button type="submit" className="cf-primary" disabled={flash.busy}>{id ? 'Update Subject' : 'Add Subject'}</button>
          <Link className="cf-ghost" to="/hod/subjects">Back</Link>
        </div>
      </form>
    </div>
  )
}
