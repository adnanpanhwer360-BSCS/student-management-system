import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Page from '../../components/Page.jsx'
import { getBulkFee, saveBulkFee } from '../../lib/data.js'
import { flashNext, useFlash, useForm } from '../../lib/forms.jsx'
import { initials, plural } from '../../lib/format.js'
import { FEE_TYPES, bySemester } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

export default function FeeMany() {
  const load = useLoad('!fee-many', getBulkFee)
  return <Page title="Add Semester Fee" load={load}>{() => <Form {...load.data} />}</Page>
}

function Form({ students, fees, courses, sessions }) {
  const flash = useFlash()
  const navigate = useNavigate()
  const form = useForm({ course: '', session: '', semester: '', fee_type: 'Semester', total_fee: '', due_date: '' })
  const [off, setOff] = useState(() => new Set())
  const v = form.values

  // The boxes show only what has students
  const shownCourses = courses.filter((c) => students.some((s) => s.course_id === c.id))
  const course = (shownCourses.find((c) => c.id === Number(v.course)) ?? shownCourses[0])?.id
  const inCourse = students.filter((s) => s.course_id === course)
  const semesters = [...new Set(inCourse.map((s) => s.semester))].sort(bySemester)
  const semester = semesters.includes(v.semester) ? v.semester : semesters[0]
  const inSemester = inCourse.filter((s) => s.semester === semester)
  const shownSessions = sessions.filter((x) => inSemester.some((s) => s.session_id === x.id))
  const session = shownSessions.find((x) => x.id === Number(v.session))?.id ?? ''
  const list = inSemester.filter((s) => !session || s.session_id === session)
  const has = new Set(fees.filter((f) => f.fee_type === v.fee_type && f.semester === semester).map((f) => f.student_id))
  const open = list.filter((s) => !has.has(s.id))
  const chosen = open.filter((s) => !off.has(s.id))
  const toggle = (id) => setOff((old) => { const set = new Set(old); if (!set.delete(id)) set.add(id); return set })

  async function submit(e) {
    e.preventDefault()
    if (!(await flash.run(() => saveBulkFee({ ...v, semester }, chosen.map((s) => s.id))))) return
    flashNext(`Fee added for ${plural(chosen.length, 'student')}.`)
    navigate('/hod/fees')
  }
  const box = (key, label, value, options) => (
    <div className="col-lg-4 col-md-4 att-field form-group">
      <label htmlFor={key}>{label}</label>
      <select id={key} className="form-control" value={value} onChange={(e) => { setOff(new Set()); form.set(key, e.target.value) }}>{options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>
    </div>
  )

  return (
    <form className="att-ui pg-take pg-promote" onSubmit={submit}>
      {flash.view}
      {students.length === 0 ? <div className="att-card"><div className="att-empty">No students have been added yet.</div></div> : (
        <>
          <div className="att-card">
            <div className="row">
              {box('course', 'Course', course, shownCourses.map((c) => [c.id, c.name]))}
              {box('semester', 'Semester', semester, semesters.map((s) => [s, s]))}
              {box('session', 'Session Year', session, [['', 'All Sessions'], ...shownSessions.map((s) => [s.id, s.long])])}
              {box('fee_type', 'Fee Type', v.fee_type, FEE_TYPES)}
              <div className="col-lg-4 col-md-4 att-field form-group"><label htmlFor="total_fee">Total Fee (each student)</label><input type="number" min="1" step="0.01" className="form-control" required {...form.bind('total_fee')} /></div>
              <div className="col-lg-4 col-md-4 att-field form-group"><label htmlFor="due_date">Due Date</label><input type="date" className="form-control" {...form.bind('due_date')} /></div>
            </div>
          </div>
          <div className="att-card flush">
            <div className="att-list-head"><div className="att-list-title">Students <span style={{ color: '#64748B', fontWeight: 600 }}>({chosen.length} of {list.length} selected)</span></div></div>
            <div className="scroll-x">
              <table className="att-table">
                <thead>
                  <tr>
                    <th style={{ width: 56 }}><input type="checkbox" className="pr-tick" aria-label="Select all students" disabled={open.length === 0} checked={open.length > 0 && chosen.length === open.length} ref={(el) => { if (el) el.indeterminate = chosen.length > 0 && chosen.length < open.length }} onChange={() => setOff(chosen.length === open.length ? new Set(open.map((s) => s.id)) : new Set())} /></th>
                    <th>Student</th><th style={{ width: 90 }}>ID</th><th style={{ width: 160 }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.id}>
                      <td><input type="checkbox" className="pr-tick" id={`f${s.id}`} disabled={has.has(s.id)} checked={!has.has(s.id) && !off.has(s.id)} onChange={() => toggle(s.id)} /></td>
                      <td><label className="att-student pr-name" htmlFor={`f${s.id}`}><span className="att-avatar">{initials(s)}</span><span>{s.name}</span></label></td>
                      <td className="att-id">{s.user_no}</td>
                      <td>{has.has(s.id) ? <span className="att-pill grey">Already added</span> : off.has(s.id) ? <span className="att-pill grey">Not selected</span> : <span className="att-pill green">New fee</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="att-footer">
              <Link className="att-btn att-btn-light" to="/hod/fees">Cancel</Link>
              <button type="submit" className="att-btn att-btn-primary" disabled={flash.busy || chosen.length === 0}>{flash.busy ? 'Saving...' : `Add Fee for ${plural(chosen.length, 'Student')}`}</button>
            </div>
          </div>
        </>
      )}
    </form>
  )
}
