import Page from '../../components/Page.jsx'
import { openAnnouncements } from '../../lib/data.js'
import { showTime } from '../../lib/format.js'
import { useLoad } from '../../lib/useLoad.js'

export default function Announcements() {
  const load = useLoad('!announcements', openAnnouncements)
  return (
    <Page title="Announcements" load={load}>
      <div className="ui">
        <div className="ui-card flush">
          <div className="ui-head"><h3 className="ui-head-title">Announcements</h3></div>
          {load.data?.map((a) => (
            <div key={a.id} className={`ui-ann ${a.isNew ? 'is-new' : ''}`}>
              <span className="ui-ann-icon"><i className="fas fa-bell" /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <h4 className="ui-ann-title">{a.title}</h4>
                  {a.isNew && <span className="ui-pill blue">New</span>}
                </div>
                <div className="ui-ann-date">{showTime(a.created_at)}</div>
                <div className="ui-ann-text" style={{ whiteSpace: 'pre-line' }}>{a.message}</div>
              </div>
            </div>
          ))}
          {load.data?.length === 0 && <div className="ui-empty"><i className="fas fa-bell-slash" />No announcements yet.</div>}
        </div>
      </div>
    </Page>
  )
}
