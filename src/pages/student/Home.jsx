import { Link } from 'react-router-dom'
import Page from '../../components/Page.jsx'
import { Avatar, Stat } from '../../components/Ui.jsx'
import { useAuth } from '../../lib/auth.jsx'
import { getStudentHome } from '../../lib/data.js'
import { money, showMonth } from '../../lib/format.js'
import { feeStatus, percent } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

const FEE_TONE = { Paid: 'green', Partial: 'amber', Unpaid: 'red' }

export default function StudentHome() {
  const { user } = useAuth()
  const { data, error } = useLoad('student-home', getStudentHome)
  if (!data) return <Page title="Student Home">{error}</Page>

  const { fee, subjects } = data
  const present = subjects.reduce((n, x) => n + x.present, 0)
  const absent = subjects.reduce((n, x) => n + x.absent, 0)
  const share = percent(present, present + absent)
  const status = fee && feeStatus(fee)
  const about = [data.semester, data.course, data.session && `Session ${data.session}`].filter(Boolean).join(' · ')

  return (
    <Page title="Student Home">
      <div className="ui">
        <div className="ui-card ui-welcome">
          <div className="ui-person">
            <Avatar person={user} />
            <div>
              <div className="ui-big-name">Welcome, {user.first_name} {user.last_name}</div>
              <div className="ui-meta">{about}</div>
            </div>
          </div>
          <Link className="ui-btn ui-btn-primary" to="/student/attendance">My Attendance <i className="fas fa-arrow-right" /></Link>
        </div>

        <div className="ui-section-title">Fee{fee && ` · ${showMonth(fee.fee_period)}`}</div>
        <div className="ui-stats">
          <Stat to="/student/fees" tone="blue" icon="fas fa-file-invoice" label="Total Fee" value={money(fee?.total_fee)} />
          <Stat to="/student/fees" tone="green" icon="fas fa-check-circle" label="Paid Fee" color="#15803D" value={money(fee?.paid_fee)} />
          <Stat to="/student/fees" tone="amber" icon="fas fa-hourglass-half" label="Remaining" color="#B45309" value={money(fee && fee.total_fee - fee.paid_fee)} />
          <Stat to="/student/fees" tone="indigo" icon="fas fa-wallet" label="Fee Status">
            <span className={`ui-pill ${status ? FEE_TONE[status] : 'grey'}`}>{status ?? 'No record'}</span>
          </Stat>
        </div>

        <div className="ui-section-title">Attendance</div>
        <div className="ui-stats">
          <Stat to="/student/attendance" tone="blue" icon="fas fa-calendar-check" label="Total" value={present + absent + data.leaveClasses} />
          <Stat to="/student/attendance" tone="green" icon="fas fa-user-check" label="Present" color="#15803D" value={present} />
          <Stat to="/student/attendance" tone="red" icon="fas fa-user-times" label="Absent" color="#B91C1C" value={absent} />
          <Stat to="/student/attendance" tone="indigo" icon="fas fa-book" label="Subjects" value={subjects.length} />
          <Stat to="/student/leave" tone="amber" icon="fas fa-envelope-open-text" label="Approved Leaves" color="#B45309" value={data.approvedLeaves} />
        </div>

        <div className="ui-row">
          <div className="ui-card flush ui-col-1">
            <div className="ui-head"><h3 className="ui-head-title">Present vs Absent</h3></div>
            <div className="ui-body" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 24 }}>
              <div
                className="ui-ring" role="img" aria-label={`${present} present, ${absent} absent`}
                style={{ background: present + absent ? `conic-gradient(#16A34A 0% ${share}%, #DC2626 ${share}% 100%)` : 'var(--ring, #EEF0F4)' }}
              >
                <div className="ui-ring-inner">
                  <span style={{ fontSize: 22, fontWeight: 800 }}>{share}%</span>
                  <span style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>Present</span>
                </div>
              </div>
              <div className="ui-legend">
                <span><span className="ui-dot" style={{ background: '#16A34A' }} />Present {present}</span>
                <span><span className="ui-dot" style={{ background: '#DC2626' }} />Absent {absent}</span>
              </div>
            </div>
          </div>
          <div className="ui-card flush ui-col-2">
            <div className="ui-head"><h3 className="ui-head-title">Attendance by Subject</h3></div>
            <div className="ui-body">
              {subjects.map((x) => (
                <div key={x.id} className="ui-subject">
                  <div className="ui-subject-top"><span className="ui-strong">{x.name}</span><span className="ui-muted">{x.present} present · {x.absent} absent</span></div>
                  <div className="ui-split">
                    <div style={{ width: `${percent(x.present, x.present + x.absent)}%`, background: '#2563EB' }} />
                    <div style={{ width: `${percent(x.absent, x.present + x.absent)}%`, background: '#F87171' }} />
                  </div>
                </div>
              ))}
              {subjects.length === 0 && <div className="ui-empty">No subjects yet.</div>}
            </div>
          </div>
        </div>
      </div>
    </Page>
  )
}
