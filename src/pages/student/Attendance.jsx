import { useState } from 'react'
import { Bar, Ring } from '../../components/Attendance.jsx'
import Page from '../../components/Page.jsx'
import { getMyAttendance, sumUp } from '../../lib/data.js'
import { plural, showMonth } from '../../lib/format.js'
import { bySemester, isoDay, today } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

export default function Attendance() {
  const load = useLoad('my-attendance', getMyAttendance)
  return <Page title="My Attendance" load={load}>{() => <Report {...load.data} />}</Page>
}

function Report({ student, subjects: all }) {
  // Opens with the semester of today. Older semesters stay in the list.
  const semesters = [...new Set(all.map((s) => s.semester).filter(Boolean))].sort(bySemester)
  const [semester, setSemester] = useState(() => (semesters.includes(student.semester) ? student.semester : ''))
  const { subjects, totals, overall, level } = sumUp(all.filter((s) => !semester || s.semester === semester))
  // Opens the first subject below 75%, otherwise the first subject
  const [picked, setPicked] = useState(() => (subjects.find((s) => s.need) ?? subjects[0])?.id)
  const short = subjects.filter((s) => s.held > 0 && s.percent < 75).length
  const about = [`ID ${student.user_no}`, student.semester, student.course, student.session && `Session ${student.session}`].filter(Boolean).join(' · ')
  const subject = subjects.find((s) => s.id === picked) ?? subjects[0]

  return (
    <div className="att-ui pg-my-att">
      <div className="att-card">
        <div className="att-profile">
          <Ring value={overall} color={level.color} />
          <div style={{ flex: '1 1 280px', minWidth: 0 }}>
            <div className="att-name">{student.name}</div>
            <div className="att-meta">{about}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
              {short > 0 && <span className="att-pill red">Below 75% in {plural(short, 'subject')}</span>}
              <span className="att-pill indigo">{totals.held} classes held · {totals.present} present</span>
            </div>
          </div>
          <button type="button" className="att-btn-light" style={{ alignSelf: 'flex-start' }} onClick={() => window.print()}><i className="fas fa-print" /> Print</button>
        </div>
      </div>

      <div className="att-stats">
        {[['Classes Held', totals.held], ['Present', totals.present, '#15803D'], ['Absent', totals.absent, '#B91C1C'], ['On Leave', totals.leave, '#B45309']].map(([label, n, color]) => (
          <div key={label} className="att-stat"><div className="att-stat-label">{label}</div><div className="att-stat-value" style={{ color }}>{n}</div></div>
        ))}
      </div>

      <div className="att-card flush">
        <div className="att-head"><div className="att-head-title">My Subjects</div>
          {semesters.length > 1 && (
            <select className="st-sel" aria-label="Semester" value={semester} onChange={(e) => setSemester(e.target.value)}>
              <option value="">All Semesters</option>
              {semesters.map((s) => <option key={s}>{s}</option>)}
            </select>
          )}
        </div>
        {subjects.length === 0 ? <div className="att-empty">No subjects found for your course and semester.</div> : (
          <div className="scroll-x">
            <table className="att-table">
              <thead><tr><th>Subject</th><th style={{ width: 60 }}>Held</th><th style={{ width: 70 }}>Present</th><th style={{ width: 70 }}>Absent</th><th style={{ width: 60 }}>Leave</th><th style={{ width: 190 }}>Attendance %</th><th style={{ width: 220 }}>Status</th></tr></thead>
              <tbody>
                {subjects.map((s) => (
                  <tr key={s.id} className={s.id === subject.id ? 'selected' : ''}>
                    <td>
                      <button type="button" className="att-subject-btn" onClick={() => setPicked(s.id)}>
                        <span className="att-subject-name">{s.name}</span>
                        {s.teacher && <span className="att-subject-teacher">{s.teacher}</span>}
                      </button>
                    </td>
                    <td>{s.held}</td><td>{s.present}</td><td>{s.absent}</td><td>{s.leave}</td>
                    <td>{s.held ? <Bar value={s.percent} /> : <span style={{ color: '#64748B' }}>—</span>}</td>
                    <td>
                      {s.held ? (
                        <>
                          <span className={`att-pill small ${s.level.kind}`}>{s.level.label}</span>
                          {s.need > 0 && <span className="att-need">Attend next {plural(s.need, 'class', 'classes')} to reach 75%</span>}
                        </>
                      ) : <span style={{ color: '#64748B', fontSize: 13 }}>No classes yet</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {subject && <Calendar key={subject.id} subject={subject} />}
    </div>
  )
}

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function Calendar({ subject }) {
  // Starts on the month of the latest class
  const [month, setMonth] = useState((subject.days.at(-1)?.date ?? today()).slice(0, 7))
  const [y, m] = month.split('-').map(Number)
  const move = (by) => setMonth(isoDay(new Date(y, m - 1 + by, 1)).slice(0, 7))
  const marks = new Map(subject.days.filter((d) => d.date.startsWith(month)).map((d) => [Number(d.date.slice(8)), d.mark]))
  const count = (c) => [...marks.values()].filter((x) => x === c).length
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7 // Monday first
  const total = new Date(y, m, 0).getDate()
  return (
    <div className="att-card flush">
      <div className="att-head">
        <div className="att-head-title">{subject.name}</div>
        <div className="att-month-nav">
          <button type="button" aria-label="Previous month" onClick={() => move(-1)}>&lsaquo;</button>
          <span className="att-month-label">{showMonth(month)}</span>
          <button type="button" aria-label="Next month" onClick={() => move(1)}>&rsaquo;</button>
        </div>
      </div>
      <div className="att-cal-wrap">
        <div className="att-cal">
          {WEEK.map((w) => <div key={w} className="att-cal-wd">{w}</div>)}
          {Array.from({ length: lead }, (_, i) => <div key={`e${i}`} className="att-cal-day empty" />)}
          {Array.from({ length: total }, (_, i) => {
            const c = marks.get(i + 1)
            return (
              <div key={i} className={`att-cal-day ${c === '-' ? 'U' : c ?? ''}`}>
                <span className="n">{i + 1}</span>
                {c && <span className="t">{c === '-' ? '–' : c}</span>}
              </div>
            )
          })}
        </div>
        <div className="att-month-sum">
          <div className="att-stat-label">This month</div>
          <div className="att-month-row" style={{ background: '#DCFCE7', color: '#166534' }}><span>Present</span><span>{count('P')}</span></div>
          <div className="att-month-row" style={{ background: '#FEE2E2', color: '#991B1B' }}><span>Absent</span><span>{count('A')}</span></div>
          <div className="att-month-row" style={{ background: '#FEF3C7', color: '#92400E' }}><span>On Leave</span><span>{count('L')}</span></div>
        </div>
      </div>
    </div>
  )
}
