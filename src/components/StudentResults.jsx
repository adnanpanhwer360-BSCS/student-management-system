import { Stat } from './Ui.jsx'
import { mark } from '../lib/format.js'

// Numbers, the GPA of every semester and the table of results of one student
export default function StudentResults({ title = 'Results', rows, semesters, cgpa }) {
  const passed = rows.filter((r) => r.passed).length
  return (
    <>
      <div className="ui-stats">
        <Stat tone="blue" icon="fas fa-book" label="Subjects" value={rows.length} />
        <Stat tone="green" icon="fas fa-check-circle" label="Passed" color="#15803D" value={passed} />
        <Stat tone="red" icon="fas fa-times-circle" label="Failed" color="#B91C1C" value={rows.length - passed} />
        <Stat tone="indigo" icon="fas fa-graduation-cap" label="CGPA" color="#1D4ED8" value={cgpa ?? '–'} />
      </div>
      {semesters.length > 0 && (
        <div className="ui-card flush">
          <div className="ui-head"><h3 className="ui-head-title">GPA by Semester</h3></div>
          <div className="scroll-x">
            <table className="ui-table">
              <thead><tr><th>Semester</th><th>Marks in</th><th>GPA</th><th>Status</th></tr></thead>
              <tbody>
                {semesters.map((s) => (
                  <tr key={s.name}>
                    <td className="ui-strong ui-nowrap">{s.name || '-'}</td><td className="ui-nowrap">{s.done} of {s.all} subjects</td><td className="ui-strong">{s.gpa}</td>
                    <td><span className={`ui-pill ${s.done < s.all ? 'amber' : 'green'}`}>{s.done < s.all ? 'Not final' : 'Final'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="ui-card flush">
        <div className="ui-head">
          <h3 className="ui-head-title">{title}</h3>
          <button type="button" className="ui-btn ui-btn-light" onClick={() => window.print()}><i className="fas fa-print" /> Print</button>
        </div>
        <div className="scroll-x">
          <table className="ui-table" style={{ minWidth: 860 }}>
            <thead><tr><th style={{ width: 40 }}>#</th><th>Subject</th><th>Semester</th><th>Assignment</th><th>Exam</th><th>Total</th><th style={{ width: 150 }}>Percentage</th><th>Grade</th><th>Points</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td className="ui-muted">{i + 1}</td>
                  <td className="ui-strong">{r.subject}</td>
                  <td className="ui-nowrap">{r.semester || '-'}</td>
                  <td>{mark(r.assignment_marks)} <span className="ui-muted">/ {mark(r.rules.max_assignment)}</span></td>
                  <td>{mark(r.exam_marks)} <span className="ui-muted">/ {mark(r.rules.max_exam)}</span></td>
                  <td className="ui-strong">{mark(r.total)} <span className="ui-muted" style={{ fontWeight: 400 }}>/ {mark(r.max_total)}</span></td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ flex: 1, height: 8, background: 'var(--ring, #EEF0F4)', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${Math.min(100, r.percent)}%`, background: r.passed ? '#2563EB' : '#DC2626' }} />
                      </div>
                      <span style={{ width: 38, fontSize: 13, fontWeight: 700 }}>{r.percent}%</span>
                    </div>
                  </td>
                  <td><span className={`ui-pill ${r.passed ? 'blue' : 'red'}`}>{r.grade}</span></td>
                  <td className="ui-nowrap">{r.points.toFixed(2)} <span className="ui-muted">× {r.credit_hours}</span></td>
                  <td><span className={`ui-pill ${r.passed ? 'green' : 'red'}`}>{r.passed ? 'Pass' : 'Fail'}</span></td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan="10"><div className="ui-empty"><i className="fas fa-clipboard-list" />No results yet.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
