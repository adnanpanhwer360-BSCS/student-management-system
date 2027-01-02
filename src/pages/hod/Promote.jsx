import { useState } from 'react'
import { Modal } from '../../components/Lists.jsx'
import Page from '../../components/Page.jsx'
import { getPromote, promoteStudents } from '../../lib/data.js'
import { useFlash } from '../../lib/forms.jsx'
import { initials, plural } from '../../lib/format.js'
import { GRADUATED, bySemester, nextSemester } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

export default function Promote() {
  const load = useLoad('promote', getPromote)
  return <Page title="Promote Students" load={load}>{() => <Form {...load.data} reload={load.reload} />}</Page>
}

function Form({ students, courses, sessions, reload }) {
  const flash = useFlash()
  const [chosen, setChosen] = useState({})
  const [off, setOff] = useState(() => new Set()) // students who should not move
  const [asking, setAsking] = useState(false)

  // Each box shows only what has students, so the three boxes always fit together
  const shownCourses = courses.filter((c) => students.some((s) => s.course_id === c.id))
  const course = (shownCourses.find((c) => c.id === chosen.course) ?? shownCourses[0])?.id
  const inCourse = students.filter((s) => s.course_id === course)
  const shownSessions = sessions.filter((x) => inCourse.some((s) => s.session_id === x.id))
  const session = (shownSessions.find((x) => x.id === chosen.session) ?? shownSessions[0])?.id
  const inSession = inCourse.filter((s) => s.session_id === session)
  const semesters = [...new Set(inSession.map((s) => s.semester))].sort(bySemester)
  const semester = semesters.includes(chosen.semester) ? chosen.semester : semesters[0]
  const list = inSession.filter((s) => s.semester === semester)
  const moving = list.filter((s) => !off.has(s.id))
  const next = nextSemester(semester)

  const choose = (key, value) => { flash.setFlash(null); setOff(new Set()); setChosen({ course, session, semester, [key]: value }) }
  const toggle = (id) => setOff((old) => { const set = new Set(old); if (!set.delete(id)) set.add(id); return set })

  async function promote() {
    setAsking(false)
    const text = next === GRADUATED ? `${plural(moving.length, 'student')} marked as Graduated.` : `${plural(moving.length, 'student')} moved to ${next}.`
    if (!(await flash.run(() => promoteStudents({ course, session, semester }, moving.map((s) => s.id)), text))) { reload(); return }
    setOff(new Set())
    window.scrollTo({ top: 0 })
    reload()
  }
  const box = (key, label, value, options) => (
    <div className="col-lg-4 col-md-4 att-field form-group">
      <label htmlFor={key}>{label}</label>
      <select id={key} className="form-control" value={value} onChange={(e) => choose(key, key === 'semester' ? e.target.value : Number(e.target.value))}>{options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>
    </div>
  )

  return (
    <div className="att-ui pg-take pg-promote">
      {flash.view}
      {students.length === 0 ? <div className="att-card"><div className="att-empty">No students to promote.</div></div> : (
        <>
          <div className="att-card">
            <div className="row">
              {box('course', 'Course', course, shownCourses.map((c) => [c.id, c.name]))}
              {box('session', 'Session Year', session, shownSessions.map((s) => [s.id, s.long]))}
              {box('semester', 'Current Semester', semester, semesters.map((s) => [s, s]))}
            </div>
          </div>
          <div className="att-card flush">
            <div className="att-list-head">
              <div className="att-list-title">Students <span style={{ color: '#64748B', fontWeight: 600 }}>({moving.length} of {list.length} selected)</span></div>
              <div className="att-list-tools">
                <span className="att-pill blue">{semester}</span><i className="fas fa-arrow-right" aria-label="to" style={{ color: '#64748B' }} /><span className="att-pill green">{next}</span>
              </div>
            </div>
            <div className="scroll-x">
              <table className="att-table">
                <thead>
                  <tr>
                    <th style={{ width: 56 }}><input type="checkbox" className="pr-tick" aria-label="Select all students" checked={moving.length === list.length} ref={(el) => { if (el) el.indeterminate = moving.length > 0 && moving.length < list.length }} onChange={() => setOff(moving.length === list.length ? new Set(list.map((s) => s.id)) : new Set())} /></th>
                    <th>Student</th><th style={{ width: 90 }}>ID</th><th style={{ width: 160 }}>Moves to</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.id}>
                      <td><input type="checkbox" className="pr-tick" id={`p${s.id}`} checked={!off.has(s.id)} onChange={() => toggle(s.id)} /></td>
                      <td><label className="att-student pr-name" htmlFor={`p${s.id}`}><span className="att-avatar">{initials(s)}</span><span>{s.name}</span></label></td>
                      <td className="att-id">{s.user_no}</td>
                      <td>{off.has(s.id) ? <span className="att-pill grey">Stays</span> : <span className="att-pill green">{next}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="att-footer"><button type="button" className="att-btn att-btn-primary" disabled={flash.busy || moving.length === 0} onClick={() => setAsking(true)}>{flash.busy ? 'Moving...' : `Promote ${plural(moving.length, 'Student')}`}</button></div>
          </div>
        </>
      )}
      {asking && (
        <Modal
          id="promoteModal" title="Promote Students" onClose={() => setAsking(false)}
          footer={<><button type="button" className="btn btn-secondary btn-sm" onClick={() => setAsking(false)}>Cancel</button>{' '}<button type="button" className="btn btn-primary btn-sm" onClick={promote}>Yes, Promote</button></>}
        >
          <p style={{ margin: '0 0 10px' }}><b>{plural(moving.length, 'student')}</b> will move from <b>{semester}</b> to <b>{next}</b>.{list.length > moving.length && ` ${plural(list.length - moving.length, 'student')} will stay in ${semester}.`}</p>
          <p style={{ margin: 0 }}>Old attendance, marks and fees stay under {semester}. New marks for {semester} cannot be added for these students after this, so save all marks first.</p>
        </Modal>
      )}
    </div>
  )
}
