import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSearch, useSort } from '../../components/Lists.jsx'
import Page from '../../components/Page.jsx'
import { getFees } from '../../lib/data.js'
import { useFlash } from '../../lib/forms.jsx'
import { rs, showMonthShort } from '../../lib/format.js'
import { feeStatus, feeTypeName } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

const NONE = []
const left = (f) => f.total_fee - f.paid_fee
const text = (f) => [f.student.user_no, f.student.name, f.student.username, f.student.course, f.semester, feeTypeName(f.fee_type), showMonthShort(f.fee_period), rs(f.total_fee), rs(f.paid_fee), rs(left(f)), feeStatus(f)]
const COLUMNS = [
  ['ID', (f) => f.student.user_no], ['Student', (f) => f.student.name], ['Course', (f) => f.student.course || '-'], ['Semester', (f) => f.semester || '-'],
  ['Type', (f) => feeTypeName(f.fee_type)], ['Fee Period', (f) => f.fee_period], ['Total', (f) => f.total_fee], ['Paid', (f) => f.paid_fee],
  ['Remaining', left], ['Status', feeStatus], ['Action', null],
]

export default function Fees() {
  const load = useLoad('fees', getFees)
  const flash = useFlash()
  const [semester, setSemester] = useState('')
  const [course, setCourse] = useState('')
  const all = load.data?.fees ?? NONE
  const filtered = useMemo(() => all.filter((f) => (!semester || f.semester === semester) && (!course || f.student.course === course)), [all, semester, course])
  const [found, search, setSearch] = useSearch(filtered, text)
  const [shown, head] = useSort(found, COLUMNS)

  return (
    <Page title="Fee Management" load={load}>
      {flash.view}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Student Fee Details</h3>
          <div className="card-tools">
            <button type="button" className="btn btn-default btn-sm" onClick={() => window.print()}><i className="fas fa-print" /> Print</button>
            <select className="form-control form-control-sm" style={{ width: 140 }} aria-label="Semester" value={semester} onChange={(e) => setSemester(e.target.value)}>
              <option value="">All Semesters</option>
              {load.data?.semesters.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select className="form-control form-control-sm" style={{ width: 180 }} aria-label="Course" value={course} onChange={(e) => setCourse(e.target.value)}>
              <option value="">All Courses</option>
              {load.data?.courses.map((c) => <option key={c.id}>{c.name}</option>)}
            </select>
            <div className="search-group">
              <input type="text" className="form-control form-control-sm" placeholder="Search" aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
              <span className="btn btn-default btn-sm"><i className="fas fa-search" /></span>
            </div>
          </div>
        </div>
        <div className="scroll-x">
          <table className="table fee-table">
            <thead><tr>{head}</tr></thead>
            <tbody>
              {shown.map((f) => (
                <tr key={f.id}>
                  <td>{f.student.user_no}</td>
                  <td><div className="fee-name">{f.student.name}</div><div className="fee-username">{f.student.username}</div></td>
                  <td>{f.student.course || '-'}</td>
                  <td>{f.semester ? <span className="class-badge">{f.semester}</span> : <span className="class-none">-</span>}</td>
                  <td><span className="type-badge">{feeTypeName(f.fee_type)}</span></td>
                  <td>{showMonthShort(f.fee_period)}</td>
                  <td>{rs(f.total_fee)}</td>
                  <td>{rs(f.paid_fee)}</td>
                  <td><span className={left(f) > 0 ? 'fee-remaining' : 'fee-clear'}>{rs(left(f))}</span></td>
                  <td><span className={`tag ${feeStatus(f).toLowerCase()}`}>{feeStatus(f)}</span></td>
                  <td>
                    <Link className="btn btn-success btn-sm" to={`/hod/fees/${f.id}`} title="Edit Fee" aria-label="Edit Fee"><i className="fas fa-edit" /></Link>{' '}
                    <Link className="btn btn-info btn-sm" to={`/hod/fees/history/${f.student.id}`} title="Fee History" aria-label="Fee History"><i className="fas fa-history" /></Link>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan="11" style={{ textAlign: 'center' }}>No Fee Records Found</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </Page>
  )
}
