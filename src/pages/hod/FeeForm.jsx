import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Page from '../../components/Page.jsx'
import { getFeeForm, saveFee } from '../../lib/data.js'
import { SemesterField, flashNext, useFlash, useForm } from '../../lib/forms.jsx'
import { FEE_TYPES } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

export default function FeeForm() {
  const { id, studentId } = useParams()
  const ids = { feeId: Number(id) || null, studentId: Number(studentId) || null }
  const load = useLoad(`!fee-${id}-${studentId}`, () => getFeeForm(ids))
  const missing = load.data && (!load.data.student || (ids.feeId && !load.data.fee))
  return (
    <Page title={ids.feeId ? 'Edit Fee' : 'Add New Fee'} load={load}>
      {() => (missing ? <div className="alert alert-danger">That fee record no longer exists.</div> : <Form {...load.data} />)}
    </Page>
  )
}

function Form({ fee, student, semesters }) {
  const form = useForm({
    semester: fee ? fee.semester : student.semester, semester_other: '', fee_type: fee?.fee_type ?? 'Monthly', fee_period: fee?.fee_period ?? '', due_date: fee?.due_date ?? '',
    total_fee: fee?.total_fee ?? '', paid_fee: fee?.paid_fee ?? 0, paid_date: fee?.paid_date ?? '',
  })
  const flash = useFlash()
  const navigate = useNavigate()
  const [query] = useSearchParams()

  async function submit(e) {
    e.preventDefault()
    if (!(await flash.run(() => saveFee(fee?.id ?? null, student.id, form.values)))) return
    flashNext(fee ? 'Fee Updated Successfully!' : 'New Fee Added Successfully!')
    navigate(query.get('next') === 'history' ? `/hod/fees/history/${student.id}` : '/hod/fees')
  }
  const field = (name, label, extra) => (
    <div>
      <label className="sf-label" htmlFor={name}>{label}</label>
      <input className="sf-in" {...form.bind(name)} {...extra} />
    </div>
  )
  const money = { type: 'number', min: 0, step: '0.01', required: true }

  return (
    <div className="sf-wrap">
      {flash.view}
      <form className="sf-card" onSubmit={submit}>
        <div className="sf-head">
          <h3 className="sf-title">{fee ? 'Edit Fee' : 'Add New Fee'}</h3>
          {fee && <span className="sf-pill">ID {fee.id}</span>}
        </div>
        <div className="sf-two" style={{ marginTop: 14 }}>
          <div className="sf-full">
            <label className="sf-label" htmlFor="student">Student</label>
            <input type="text" id="student" className="sf-in" value={student.name} readOnly />
          </div>
          <div>
            <label className="sf-label" htmlFor="semester">Semester</label>
            <SemesterField form={form} options={semesters} css="sf-in" />
          </div>
          <div>
            <label className="sf-label" htmlFor="fee_type">Fee Type</label>
            <select className="sf-in" required {...form.bind('fee_type')}>
              {FEE_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          {field('fee_period', 'Fee Period', { type: 'date', required: true })}
          {field('due_date', 'Due Date', { type: 'date' })}
          {field('total_fee', 'Total Fee', money)}
          {field('paid_fee', 'Paid Fee', money)}
          {field('paid_date', 'Paid Date', { type: 'date' })}
        </div>
        <div className="sf-actions">
          <button type="submit" className="sf-primary" disabled={flash.busy}>Save Fee</button>
          <Link className="sf-ghost" to="/hod/fees">Cancel</Link>
        </div>
      </form>
    </div>
  )
}
