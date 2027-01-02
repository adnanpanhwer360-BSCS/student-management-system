// The Semester, Subject and Session Year boxes of the attendance and results pages.
// `shown` comes from fitClass(): it has only the subjects and sessions that fit together.
export default function ClassFields({ p = '', css, semesters, shown, choose }) {
  const { pick, subjects, sessions } = shown
  const box = (i, name, label, children) => (
    <div className={css[i]}>
      <label htmlFor={`${p}${name}`}>{label}</label>
      <select id={`${p}${name}`} className="form-control" value={pick[name] ?? ''} onChange={(e) => choose(name, name === 'semester' ? e.target.value : Number(e.target.value))}>{children}</select>
    </div>
  )
  return (
    <>
      {box(0, 'semester', 'Semester', <><option value="">All Semesters</option>{semesters.map((s) => <option key={s}>{s}</option>)}</>)}
      {box(1, 'subject', 'Subject', subjects.map((s) => <option key={s.id} value={s.id}>{s.name}{s.semester && ` — ${s.semester}`}</option>))}
      {box(2, 'session', 'Session Year', <>{sessions.length === 0 && <option value="">No students</option>}{sessions.map((s) => <option key={s.id} value={s.id}>{s.long}</option>)}</>)}
    </>
  )
}
export const noStudents = (subject) => (subject?.semester ? `No students are in ${subject.semester} of this course now.` : 'This subject has no semester yet. Ask the HOD to set it.')
