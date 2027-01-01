import Page from '../../components/Page.jsx'
import { Stat } from '../../components/Ui.jsx'
import { getMyFees } from '../../lib/data.js'
import { showDate, showMonth } from '../../lib/format.js'
import { feeStatus } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

const TONE = { Paid: 'green', Partial: 'amber', Unpaid: 'red' }
const rs = (n) => `Rs. ${n.toFixed(2)}`

export default function Fees() {
  const load = useLoad('my-fees', getMyFees)
  const fees = load.data ?? []
  const total = fees.reduce((n, f) => n + f.total_fee, 0)
  const paid = fees.reduce((n, f) => n + f.paid_fee, 0)
  return (
    <Page title="Fee History" load={load}>
      <div className="ui">
        <div className="ui-stats">
          <Stat tone="blue" icon="fas fa-file-invoice" label="Total Billed" value={rs(total)} />
          <Stat tone="green" icon="fas fa-check-circle" label="Total Paid" color="#15803D" value={rs(paid)} />
          <Stat tone="amber" icon="fas fa-hourglass-half" label="Remaining" color="#B45309" value={rs(total - paid)} />
        </div>
        <div className="ui-card flush">
          <div className="ui-head">
            <h3 className="ui-head-title">My Fee History</h3>
            <button type="button" className="ui-btn ui-btn-light" onClick={() => window.print()}><i className="fas fa-print" /> Print</button>
          </div>
          <div className="scroll-x">
            <table className="ui-table" style={{ minWidth: 900 }}>
              <thead><tr><th>Fee Month</th><th>Semester</th><th>Due Date</th><th>Total</th><th>Paid</th><th>Remaining</th><th>Paid Date</th><th>Status</th></tr></thead>
              <tbody>
                {fees.map((f) => (
                  <tr key={f.id}>
                    <td className="ui-strong ui-nowrap">{showMonth(f.fee_period)}</td>
                    <td>{f.semester ? <span className="ui-pill blue">{f.semester}</span> : <span className="ui-muted">-</span>}</td>
                    <td className="ui-muted ui-nowrap">{showDate(f.due_date, '-')}</td>
                    <td className="ui-nowrap">{rs(f.total_fee)}</td>
                    <td className="ui-green ui-nowrap">{rs(f.paid_fee)}</td>
                    <td className="ui-amber ui-nowrap">{rs(f.total_fee - f.paid_fee)}</td>
                    <td className="ui-muted ui-nowrap">{showDate(f.paid_date, '-')}</td>
                    <td><span className={`ui-pill ${TONE[feeStatus(f)]}`}>{feeStatus(f)}</span></td>
                  </tr>
                ))}
                {fees.length === 0 && <tr><td colSpan="8"><div className="ui-empty"><i className="fas fa-wallet" />No fee records found.</div></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Page>
  )
}
