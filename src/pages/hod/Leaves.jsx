import { useMemo, useState } from 'react'
import { Face, useSearch } from '../../components/Lists.jsx'
import Page from '../../components/Page.jsx'
import { decideLeave, getLeaves } from '../../lib/data.js'
import { useFlash } from '../../lib/forms.jsx'
import { plural, showTime } from '../../lib/format.js'
import { isLocked, leaveDays } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

const NONE = []
const STATUS = [['Pending', 'pending', 'amber'], ['Approved', 'approved', 'green'], ['Rejected', 'rejected', 'red']]
const dates = (l) => `${l.start_date}${l.end_date ? ` → ${l.end_date}` : ''}`
const text = (l) => [l.student?.name, showTime(l.created_at), dates(l), l.reason, STATUS[l.status][0]]

export default function Leaves() {
  const load = useLoad('leaves', getLeaves)
  const flash = useFlash()
  const [tab, setTab] = useState(-1) // -1 = all
  const all = load.data ?? NONE
  const inTab = useMemo(() => (tab < 0 ? all : all.filter((l) => l.status === tab)), [all, tab])
  const [shown, search, setSearch] = useSearch(inTab, text)

  async function decide(l, status) {
    if (status === 0 && !window.confirm('Move this leave back to Pending so you can decide again? This changes how the days count in attendance.')) return
    await flash.run(() => decideLeave(l.id, status), status === 0 ? 'Leave moved back to Pending.' : '')
    load.reload()
  }

  return (
    <Page title="Student Leave" load={load}>
      {flash.view}
      <div className="lv-top">
        <div className="lv-tabs">
          {[-1, 0, 1, 2].map((s) => (
            <button key={s} type="button" className={`lv-tab ${tab === s ? 'on' : ''}`} aria-pressed={tab === s} onClick={() => setTab(s)}>
              {s < 0 ? 'All' : STATUS[s][0]} <span>{s < 0 ? all.length : all.filter((l) => l.status === s).length}</span>
            </button>
          ))}
        </div>
        <div className="lv-search">
          <i className="fas fa-search" />
          <input type="text" placeholder="Search leave requests" aria-label="Search leave requests" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>
      <div className="lv-list">
        {shown.map((l) => {
          const [label, css, tone] = STATUS[l.status]
          return (
            <div key={l.id} className={`lv-item s-${css}`}>
              <div className="lv-who">
                <Face person={l.student} css="lv-av" />
                <div><div className="lv-nm">{l.student?.name}</div><div className="lv-sub">Applied {showTime(l.created_at)}</div></div>
              </div>
              <div>
                <div className="lv-dates"><span className="lv-date">{dates(l)}</span><span className="lv-days">{plural(leaveDays(l), 'day')}</span></div>
                <div className="lv-reason">{l.reason}</div>
              </div>
              <div className="lv-right">
                <span className={`lv-pill lv-${tone}`}>{label}</span>
                {isLocked(l) ? <span className="lv-lock" title="The dates of this leave have passed, so the decision is final"><i className="fas fa-lock" /> Final</span>
                  : l.status === 0 ? (
                    <>
                      <button type="button" className="lv-btn lv-ok" disabled={flash.busy} onClick={() => decide(l, 1)}>Approve</button>
                      <button type="button" className="lv-btn lv-no" disabled={flash.busy} onClick={() => decide(l, 2)}>Reject</button>
                    </>
                  ) : <button type="button" className="lv-btn lv-chg" disabled={flash.busy} onClick={() => decide(l, 0)}>Change</button>}
              </div>
            </div>
          )
        })}
      </div>
      {all.length === 0 && <div className="lv-empty">No leave requests yet.</div>}
      <div className="lv-foot">{plural(all.length, 'request')}</div>
    </Page>
  )
}
