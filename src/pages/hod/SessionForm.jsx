import { Link, useParams } from 'react-router-dom'
import Page from '../../components/Page.jsx'
import { getSession, saveSession } from '../../lib/data.js'
import { useFlash, useForm } from '../../lib/forms.jsx'
import { useLoad } from '../../lib/useLoad.js'

export default function SessionForm() {
  const id = Number(useParams().id) || null
  const load = useLoad(`!session-${id}`, async () => (id ? (await getSession(id)) ?? {} : {}))
  return (
    <Page title={id ? `Edit Session | #ID : ${id}` : 'Add Session'} load={load}>
      {() => <Form key={id} id={id} start={{ start_date: load.data.start_date ?? '', end_date: load.data.end_date ?? '' }} />}
    </Page>
  )
}

function Form({ id, start }) {
  const form = useForm(start)
  const flash = useFlash()
  async function submit(e) {
    e.preventDefault()
    const ok = await flash.run(() => saveSession(id, form.values), id ? 'Session Year Updated Successfully.' : 'Session Year added Successfully!')
    if (ok && !id) form.reset()
  }
  return (
    <div className="cf-wrap">
      {flash.view}
      <form className="cf-card" onSubmit={submit}>
        <div className="cf-head">
          <h3 className="cf-title">{id ? 'Edit Session' : 'Add Session'}</h3>
          {id && <span className="cf-pill">ID {id}</span>}
        </div>
        <div className="cf-two">
          <div>
            <label className="cf-label" htmlFor="start_date">Session Start Date</label>
            <input type="date" className="cf-input" required {...form.bind('start_date')} />
          </div>
          <div>
            <label className="cf-label" htmlFor="end_date">Session End Date</label>
            <input type="date" className="cf-input" required {...form.bind('end_date')} />
          </div>
        </div>
        <div className="cf-actions">
          <button type="submit" className="cf-primary" disabled={flash.busy}>{id ? 'Update Session' : 'Add Session'}</button>
          <Link className="cf-ghost" to="/hod/sessions">Back</Link>
        </div>
      </form>
    </div>
  )
}
