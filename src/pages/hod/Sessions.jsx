import { Link } from 'react-router-dom'
import { ListHead, useSearch } from '../../components/Lists.jsx'
import Page from '../../components/Page.jsx'
import { deleteSession, getSessions } from '../../lib/data.js'
import { useFlash } from '../../lib/forms.jsx'
import { plural, showDate } from '../../lib/format.js'
import { useLoad } from '../../lib/useLoad.js'

const NONE = []
const text = (s) => [s.id, s.name, showDate(s.start_date), showDate(s.end_date)]

export default function Sessions() {
  const load = useLoad('sessions', getSessions)
  const flash = useFlash()
  const [shown, search, setSearch] = useSearch(load.data ?? NONE, text)

  async function remove(s) {
    if (!window.confirm('Delete this session? This cannot be undone.')) return
    await flash.run(() => deleteSession(s.id), 'Session Deleted Successfully.')
    load.reload()
  }

  return (
    <Page title="Manage Session" load={load}>
      {flash.view}
      <ListHead p="ss" title="Manage Session" placeholder="Search sessions" search={search} onSearch={setSearch} addTo="/hod/sessions/add" addText="+ Add Session" />
      <div className="ss-card">
        <table className="ss-table">
          <thead><tr><th style={{ width: 70 }}>ID</th><th>Session</th><th>Starts</th><th>Ends</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.id}>
                <td>{s.id}</td>
                <td><div className="ss-name"><span className="ss-mini"><i className="fas fa-calendar-alt" /></span>{s.name}</div></td>
                <td><span className="ss-pill">{showDate(s.start_date)}</span></td>
                <td>{showDate(s.end_date)}</td>
                <td>
                  <div className="ss-acts">
                    <Link className="ss-ib ss-ib-e" to={`/hod/sessions/${s.id}`} title="Edit session" aria-label="Edit session"><i className="fas fa-pen" /></Link>
                    <button type="button" className="ss-ib ss-ib-d" title="Delete session" aria-label="Delete session" onClick={() => remove(s)}><i className="fas fa-trash" /></button>
                  </div>
                </td>
              </tr>
            ))}
            {load.data?.length === 0 && <tr><td colSpan="5"><div className="ss-empty">No sessions yet. Use &quot;Add Session&quot; to create the first one.</div></td></tr>}
          </tbody>
        </table>
        <div className="ss-foot">{plural(load.data?.length ?? 0, 'session')}</div>
      </div>
    </Page>
  )
}
