import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import LiveCheck from '../../components/LiveCheck.jsx'
import Page from '../../components/Page.jsx'
import { getStudentForm, saveStudent } from '../../lib/data.js'
import { PhotoField, SemesterField, flashNext, useFlash, useForm } from '../../lib/forms.jsx'
import { useLoad } from '../../lib/useLoad.js'

export default function StudentForm() {
  const { id } = useParams()
  const load = useLoad(`!student-${id}`, () => getStudentForm(id))
  const s = load.data?.student
  return (
    <Page title={!id ? 'Add Student' : s ? `Edit Student | Username: ${s.username} | #ID : ${s.user_no}` : 'Edit Student'} load={load}>
      {() => (id && !s ? <div className="alert alert-danger">Student not found.</div> : <Form key={id} id={id} {...load.data} onSaved={load.reload} />)}
    </Page>
  )
}

function Form({ id, student = {}, courses, sessions, semesters, onSaved }) {
  const { username = '', email = '', first_name = '', last_name = '', gender = 'Male', address = '', semester = '' } = student
  const form = useForm({ username, email, first_name, last_name, gender, address, semester, semester_other: '', course_id: student.course_id ?? '', session_id: student.session_id ?? '', password: '', photo: null })
  const flash = useFlash()
  const navigate = useNavigate()
  const [round, setRound] = useState(0)

  async function submit(e) {
    e.preventDefault()
    const ok = await flash.run(() => saveStudent(id, form.values), 'Student Added Successfully.')
    if (!ok) return
    if (id) { flashNext('Student Updated Successfully.'); navigate('/hod/students'); return }
    setRound(round + 1)
    window.scrollTo({ top: 0 })
    form.reset()
    onSaved()
  }
  const text = (name, label, extra) => (
    <div>
      <label className="sf-label" htmlFor={name}>{label}</label>
      <input type="text" className="form-control" maxLength={50} required {...form.bind(name)} {...extra} />
      {!id && (name === 'username' || name === 'email') && <LiveCheck field={name} label={label} value={form.values[name]} />}
    </div>
  )

  return (
    <div className="sf-wrap">
      {flash.view}
      <form className="sf-card" onSubmit={submit}>
        <div className="sf-head">
          <h3 className="sf-title">{id ? 'Edit Student' : 'Add Student'}</h3>
          {id && <span className="sf-pill">ID {student.user_no}</span>}
        </div>
        <div className="sf-sec">Account</div>
        <div className="sf-two">
          {text('username', 'Username', { autoComplete: 'off', autoCapitalize: 'none', spellCheck: false })}
          {text('email', 'Email', { type: 'email', autoComplete: 'off' })}
          <div className={id ? 'sf-full' : undefined}>
            <label className="sf-label" htmlFor="password">{id ? 'New Password' : 'Password'}</label>
            <input type="password" className="form-control" placeholder={id ? 'Fill only if you want to change the password' : undefined} autoComplete="new-password" minLength={8} maxLength={50} required={!id} {...form.bind('password')} />
          </div>
        </div>
        <div className="sf-sec">Personal</div>
        <div className="sf-two">
          {text('first_name', 'First Name')}
          {text('last_name', 'Last Name')}
          <div>
            <label className="sf-label" htmlFor="gender">Gender</label>
            <select className="form-control" {...form.bind('gender')}><option>Male</option><option>Female</option></select>
          </div>
          {text('address', 'Address')}
        </div>
        <div className="sf-sec">Academic</div>
        <div className="sf-two">
          <div>
            <label className="sf-label" htmlFor="course_id">Course</label>
            <select className="form-control" required {...form.bind('course_id')}>
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="sf-label" htmlFor="semester">Semester</label>
            <SemesterField form={form} options={semesters} css="form-control" required />
          </div>
          <div>
            <label className="sf-label" htmlFor="session_id">Session Year</label>
            <select className="form-control" required {...form.bind('session_id')}>
              <option value="">Select Session Year</option>
              {sessions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="sf-label" htmlFor="profile_pic">Profile Photo (optional)</label>
            <PhotoField key={round} form={form} css="form-control" />
          </div>
        </div>
        <div className="sf-actions">
          <button type="submit" className="sf-primary" disabled={flash.busy}>{id ? 'Update Student' : 'Add Student'}</button>
          <Link className="sf-ghost" to="/hod/students">Back</Link>
        </div>
      </form>
    </div>
  )
}
