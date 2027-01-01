import Page from '../../components/Page.jsx'
import { Stat } from '../../components/Ui.jsx'
import { applyLeave, cancelLeave, getMyLeaves } from '../../lib/data.js'
import { useFlash, useForm } from '../../lib/forms.jsx'
import { useLoad } from '../../lib/useLoad.js'

const STATUS = [['amber', 'Pending'], ['green', 'Approved'], ['red', 'Rejected']]

export default function Leave() {
  const load = useLoad('my-leaves', getMyLeaves)
  const form = useForm({ start_date: '', end_date: '', reason: '' })
  const flash = useFlash()
  const count = (s) => load.data?.filter((l) => l.status === s).length

  async function apply(e) {
    e.preventDefault()
    if (await flash.run(() => applyLeave(form.values), 'Applied for Leave.')) form.reset()
    load.reload()
  }
  async function cancel(l) {
    if (!window.confirm('Cancel this leave request? This cannot be undone.')) return
    await flash.run(() => cancelLeave(l.id), 'Leave Request Cancelled.')
    load.reload()
  }

  return (
    <Page title="Apply Leave" load={load}>
      <div className="ui">
        {flash.view}
        <div className="ui-row">
          <div className="ui-card flush ui-col-1">
            <div className="ui-head"><h3 className="ui-head-title">Apply for Leave</h3></div>
            <form onSubmit={apply}>
              <div className="ui-body">
                <div className="ui-field"><label htmlFor="start_date">Start Date</label><input type="date" className="form-control" required {...form.bind('start_date')} /></div>
                <div className="ui-field"><label htmlFor="end_date">Up To Date (optional)</label><input type="date" className="form-control" {...form.bind('end_date')} /></div>
                <div className="ui-field" style={{ marginBottom: 0 }}><label htmlFor="reason">Reason</label><textarea className="form-control" rows="4" placeholder="Leave reason" {...form.bind('reason')} /></div>
              </div>
              <div className="ui-foot"><button type="submit" className="ui-btn ui-btn-primary" disabled={flash.busy}><i className="fas fa-paper-plane" /> Apply for Leave</button></div>
            </form>
          </div>
          <div className="ui-col-2">
            <div className="ui-stats">
              <Stat tone="green" icon="fas fa-check-circle" label="Approved" color="#15803D" value={count(1)} />
              <Stat tone="amber" icon="fas fa-hourglass-half" label="Pending" color="#B45309" value={count(0)} />
              <Stat tone="red" icon="fas fa-times-circle" label="Rejected" color="#B91C1C" value={count(2)} />
            </div>
            <div className="ui-card flush" style={{ marginBottom: 0 }}>
              <div className="ui-head"><h3 className="ui-head-title">Leave History</h3></div>
              <div className="scroll-x">
                <table className="ui-table" style={{ minWidth: 560 }}>
                  <thead><tr><th style={{ width: 40 }}>#</th><th>Leave Date</th><th>Reason</th><th>Status</th><th aria-label="Action" /></tr></thead>
                  <tbody>
                    {load.data?.map((l, i) => (
                      <tr key={l.id}>
                        <td className="ui-muted">{i + 1}</td>
                        <td className="ui-strong ui-nowrap">{l.start_date}{l.end_date && ` to ${l.end_date}`}</td>
                        <td>{l.reason}</td>
                        <td><span className={`ui-pill ${STATUS[l.status][0]}`}>{STATUS[l.status][1]}</span></td>
                        <td className="ui-nowrap">{l.status === 0 && <button type="button" className="ui-btn ui-btn-light" disabled={flash.busy} onClick={() => cancel(l)}><i className="fas fa-times" /> Cancel</button>}</td>
                      </tr>
                    ))}
                    {load.data?.length === 0 && <tr><td colSpan="5"><div className="ui-empty"><i className="far fa-envelope" />No leave requests yet.</div></td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Page>
  )
}
