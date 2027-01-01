import { useState } from 'react'
import Page from '../../components/Page.jsx'
import { deleteAnnouncement, getAnnouncements, saveAnnouncement } from '../../lib/data.js'
import { useFlash, useForm } from '../../lib/forms.jsx'
import { showTime } from '../../lib/format.js'
import { useLoad } from '../../lib/useLoad.js'

export default function Announcements() {
  const load = useLoad('hod-announcements', getAnnouncements)
  const flash = useFlash()
  const form = useForm({ title: '', message: '' })
  const [editing, setEditing] = useState(null)

  async function post(e) {
    e.preventDefault()
    if (await flash.run(() => saveAnnouncement(null, form.values), 'Announcement Posted Successfully!')) form.reset()
    load.reload()
  }
  async function change(id, values) {
    if (await flash.run(() => saveAnnouncement(id, values), 'Announcement Updated Successfully!')) setEditing(null)
    load.reload()
  }
  async function remove(a) {
    if (!window.confirm('Delete this announcement? Teachers and students will no longer see it. This cannot be undone.')) return
    await flash.run(() => deleteAnnouncement(a.id), 'Announcement Deleted.')
    load.reload()
  }

  return (
    <Page title="Announcements" load={load}>
      {flash.view}
      <div className="an-head">
        <div>
          <h3 className="an-title">Announcements</h3>
          <p className="an-sub">Write a message once. Every teacher and student sees it on their dashboard.</p>
        </div>
        <span className="an-count">{load.data?.length} posted</span>
      </div>
      <div className="row">
        <div className="col-lg-5 mb-3">
          <form className="an-card" onSubmit={post}>
            <h4>New Announcement</h4>
            <Fields form={form} />
            <button type="submit" className="an-primary btn-block" disabled={flash.busy}>Post Announcement</button>
          </form>
        </div>
        <div className="col-lg-7">
          {load.data?.map((a) => (
            <div key={a.id} className="an-item">
              <div className="an-item-top">
                <div><h5 className="an-item-title">{a.title}</h5><div className="an-date">{showTime(a.created_at)}</div></div>
                <div className="an-acts">
                  <button type="button" className="an-ib an-ib-e" title="Edit this announcement" aria-label="Edit this announcement" onClick={() => setEditing(a.id)}><i className="fas fa-pen" /></button>
                  <button type="button" className="an-ib an-ib-d" title="Delete this announcement" aria-label="Delete this announcement" onClick={() => remove(a)}><i className="fas fa-trash" /></button>
                </div>
              </div>
              {editing === a.id
                ? <Edit a={a} busy={flash.busy} onSave={change} onCancel={() => setEditing(null)} />
                : <div className="an-msg" style={{ whiteSpace: 'pre-line' }}>{a.message}</div>}
            </div>
          ))}
          {load.data?.length === 0 && (
            <div className="an-empty"><i className="fas fa-bullhorn" /><h5>No announcements yet</h5><p>Your posted announcements will appear here.</p></div>
          )}
        </div>
      </div>
    </Page>
  )
}

function Fields({ form, edit }) {
  const own = (name) => ({ ...form.bind(name), id: edit ? `edit-${name}` : name })
  return (
    <>
      <div className="form-group">
        <label className="an-label" htmlFor={own('title').id}>Title</label>
        <input type="text" className="form-control" maxLength={255} placeholder={edit ? undefined : 'For example: Exam schedule'} required {...own('title')} />
      </div>
      <div className="form-group">
        <label className="an-label" htmlFor={own('message').id}>Message</label>
        <textarea className="form-control" rows={edit ? 6 : 7} maxLength={2000} placeholder={edit ? undefined : 'Write your announcement here...'} required {...own('message')} />
        {!edit && <div className="an-chars">{form.values.message.length} / 2000</div>}
      </div>
    </>
  )
}

function Edit({ a, busy, onSave, onCancel }) {
  const form = useForm({ title: a.title, message: a.message })
  return (
    <form className="an-edit" style={{ display: 'block' }} onSubmit={(e) => { e.preventDefault(); onSave(a.id, form.values) }}>
      <Fields form={form} edit />
      <button type="submit" className="an-primary" style={{ height: 36 }} disabled={busy}>Save Changes</button>{' '}
      <button type="button" className="an-ghost" onClick={onCancel}>Cancel</button>
    </form>
  )
}
