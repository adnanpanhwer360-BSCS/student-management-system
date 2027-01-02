import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSearch } from '../../components/Lists.jsx'
import Page from '../../components/Page.jsx'
import { deleteFee, getFeeHistory } from '../../lib/data.js'
import { useFlash } from '../../lib/forms.jsx'
import { rs, showDate, showMomentDay } from '../../lib/format.js'
import { bySemester, feeStatus, feeTypeName } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

const NONE = []
const STATUS = ['All', 'Paid', 'Partial', 'Unpaid']
const text = (f) => [f.semester, feeTypeName(f.fee_type), rs(f.total_fee), rs(f.paid_fee), feeStatus(f)]
const whole = (n) => `Rs. ${Math.round(n).toLocaleString('en-US')}`

// Counts up from 0 to the value
function CountUp({ value, show }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    let frame
    const start = performance.now()
    const step = (now) => {
      const p = Math.min(1, (now - start) / 500)
      setN(value * p)
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return show(n)
}

export default function FeeHistory() {
  const studentId = Number(useParams().studentId)
  const load = useLoad(`fee-history-${studentId}`, () => getFeeHistory(studentId))
  const flash = useFlash()
  const [status, setStatus] = useState('All')
  const [type, setType] = useState('')
  const [semester, setSemester] = useState('')
  const [open, setOpen] = useState(() => new Set())
  const fees = load.data?.fees ?? NONE
  const filtered = useMemo(() => fees.filter((f) => (status === 'All' || feeStatus(f) === status) && (!type || f.fee_type === type) && (!semester || f.semester === semester)), [fees, status, type, semester])
  const [shown, search, setSearch] = useSearch(filtered, text)

  const total = fees.reduce((n, f) => n + f.total_fee, 0)
  const paid = fees.reduce((n, f) => n + f.paid_fee, 0)
  const overall = total > 0 ? Math.round((paid / total) * 100) : 0
  const allOpen = fees.length > 0 && open.size === fees.length
  const toggle = (id) => setOpen((old) => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next })

  async function remove(f) {
    if (!window.confirm('Delete this fee record? This cannot be undone.')) return
    await flash.run(() => deleteFee(f.id), 'Fee Record Deleted Successfully.')
    load.reload()
  }

  return (
    <Page title="Fee History" load={load}>
      {() => (!load.data.student ? <div className="alert alert-danger">Student not found.</div> : (
        <>
          {flash.view}
          <div className="fh-summary">
            <div className="fh-stat"><div className="fh-stat-label">Total Billed</div><div className="fh-stat-value"><CountUp value={total} show={whole} /></div></div>
            <div className="fh-stat"><div className="fh-stat-label">Total Paid</div><div className="fh-stat-value paid"><CountUp value={paid} show={whole} /></div></div>
            <div className="fh-stat"><div className="fh-stat-label">Remaining</div><div className="fh-stat-value due"><CountUp value={total - paid} show={whole} /></div></div>
            <div className="fh-stat">
              <div className="fh-stat-label">Paid Overall</div>
              <div className="fh-stat-value"><CountUp value={overall} show={(n) => `${Math.round(n)}%`} /></div>
              <div className="fh-progress"><div style={{ width: `${overall}%` }} /></div>
            </div>
          </div>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Fee History - {load.data.student.name}</h3>
              <div className="card-tools">
                <button type="button" className="btn btn-default btn-sm" onClick={() => window.print()}><i className="fas fa-print" /> Print</button>
                <Link className="btn btn-primary btn-sm" to={`/hod/fees/add/${studentId}`}><i className="fas fa-plus" /> Add New Fee</Link>
              </div>
            </div>
            <div className="fh-toolbar">
              <div className="fh-chips">
                {STATUS.map((s) => (
                  <button key={s} type="button" className={`fh-chip ${s === status ? 'active' : ''}`} aria-pressed={s === status} onClick={() => setStatus(s)}>
                    {s}<span className="cnt">{s === 'All' ? fees.length : fees.filter((f) => feeStatus(f) === s).length}</span>
                  </button>
                ))}
              </div>
              <div className="fh-tools">
                <select className="form-control form-control-sm" style={{ width: 150 }} aria-label="Semester" value={semester} onChange={(e) => setSemester(e.target.value)}>
                  <option value="">All Semesters</option>
                  {[...new Set(fees.map((f) => f.semester))].sort(bySemester).map((s) => <option key={s}>{s}</option>)}
                </select>
                <select className="form-control form-control-sm" style={{ width: 150 }} aria-label="Fee type" value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="">All Types</option>
                  {[...new Set(fees.map((f) => f.fee_type))].map((t) => <option key={t} value={t}>{feeTypeName(t)}</option>)}
                </select>
                <input type="text" className="form-control form-control-sm" style={{ width: 210 }} placeholder="Search semester or type" aria-label="Search semester or type" value={search} onChange={(e) => setSearch(e.target.value)} />
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setOpen(new Set(allOpen ? [] : fees.map((f) => f.id)))}><i className="fas fa-calendar-alt" /> {allOpen ? 'Hide dates' : 'Show dates'}</button>
              </div>
            </div>
            <div className="scroll-x">
              <table className="table fh-table">
                <thead><tr><th>Semester</th><th>Type</th><th>Total</th><th>Paid</th><th>Remaining</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {shown.map((f) => {
                    const left = f.total_fee - f.paid_fee
                    const isOpen = open.has(f.id)
                    return (
                      <Fragment key={f.id}>
                        <tr className={`fh-row ${isOpen ? 'open' : ''}`} onClick={(e) => !e.target.closest('a, button') && toggle(f.id)}>
                          <td><div className="fh-month">{f.semester}</div></td>
                          <td><span className="type-badge">{feeTypeName(f.fee_type)}</span></td>
                          <td>{rs(f.total_fee)}</td>
                          <td>{rs(f.paid_fee)}<div className="fh-mini"><div style={{ width: `${f.total_fee ? (f.paid_fee / f.total_fee) * 100 : 0}%` }} /></div></td>
                          <td><span className={left > 0 ? 'fh-due' : 'fh-clear'}>{rs(left)}</span></td>
                          <td><span className={`tag ${feeStatus(f).toLowerCase()}`}>{feeStatus(f)}</span></td>
                          <td>
                            <div className="fh-actions">
                              <button type="button" className="fh-toggle" title="Show dates" aria-label="Show dates" aria-expanded={isOpen} onClick={() => toggle(f.id)}><i className="fas fa-chevron-down" /></button>
                              <Link className="fh-edit-btn" to={`/hod/fees/${f.id}?next=history`} title="Edit Fee" aria-label="Edit Fee"><i className="fas fa-edit" /></Link>
                              <button type="button" className="fh-del-btn" title="Delete Fee" aria-label="Delete Fee" onClick={() => remove(f)}><i className="fas fa-trash" /></button>
                            </div>
                          </td>
                        </tr>
                        <tr className="fh-detail" style={isOpen ? { display: 'table-row' } : undefined}>
                          <td colSpan="7">
                            <div className="fh-detail-box">
                              <div className="fh-detail-item"><small>Due Date</small><span>{showDate(f.due_date, '-')}</span></div>
                              <div className="fh-detail-item"><small>Paid Date</small><span>{showDate(f.paid_date, '-')}</span></div>
                              <div className="fh-detail-item"><small>Last Updated</small><span>{showMomentDay(f.updated_at)}</span></div>
                            </div>
                          </td>
                        </tr>
                      </Fragment>
                    )
                  })}
                  {fees.length === 0 && <tr><td colSpan="7" style={{ textAlign: 'center' }}>No Fee History Found</td></tr>}
                </tbody>
              </table>
              {fees.length > 0 && shown.length === 0 && <div className="fh-empty" style={{ display: 'block' }}>No fees match this filter.</div>}
            </div>
            <div className="card-footer"><Link className="btn btn-secondary btn-sm" to="/hod/fees"><i className="fas fa-arrow-left" /> Back to Fee Management</Link></div>
          </div>
        </>
      ))}
    </Page>
  )
}
