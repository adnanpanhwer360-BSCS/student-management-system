import { Link } from 'react-router-dom'
import { Face, ListHead, useSearch } from '../../components/Lists.jsx'
import Page from '../../components/Page.jsx'
import { deleteAccount, getTeachers } from '../../lib/data.js'
import { useFlash } from '../../lib/forms.jsx'
import { showMomentDay } from '../../lib/format.js'
import { useLoad } from '../../lib/useLoad.js'

const NONE = []
const login = (t) => (t.last_login ? `Last login ${showMomentDay(t.last_login)}` : 'Never logged in')
const text = (t) => [t.name, `@${t.username}`, t.email, t.address, login(t), `Joined ${showMomentDay(t.created_at)}`]

export default function Teachers() {
  const load = useLoad('teachers', getTeachers)
  const flash = useFlash()
  const [shown, search, setSearch] = useSearch(load.data ?? NONE, text)

  async function remove(t) {
    if (!window.confirm('Delete this teacher? This cannot be undone.')) return
    await flash.run(() => deleteAccount(t.id), 'Teacher Deleted Successfully.')
    load.reload()
  }

  return (
    <Page title="Manage Teacher" load={load}>
      {flash.view}
      <ListHead p="mt" title="Manage Teacher" placeholder="Search teachers" search={search} onSearch={setSearch} addTo="/hod/teachers/add" addText="+ Add Teacher" />
      <div className="mt-grid">
        {shown.map((t) => (
          <div key={t.id} className="mt-card">
            <Face person={t} css="mt-avatar" />
            <p className="mt-name">{t.name}</p>
            <p className="mt-user">@{t.username}</p>
            <p className="mt-email">{t.email}</p>
            <p className="mt-addr">{t.address}</p>
            <span className={`mt-pill ${t.last_login ? 'mt-pill-ok' : 'mt-pill-never'}`}>{login(t)}</span>
            <p className="mt-joined">Joined {showMomentDay(t.created_at)}</p>
            <div className="mt-actions">
              <Link className="mt-btn mt-edit" to={`/hod/teachers/${t.id}`}>Edit</Link>
              <button type="button" className="mt-btn mt-del" onClick={() => remove(t)}>Delete</button>
            </div>
          </div>
        ))}
        {load.data?.length === 0 && <div className="mt-empty">No teachers yet. Use &quot;Add Teacher&quot; to create the first one.</div>}
      </div>
    </Page>
  )
}
