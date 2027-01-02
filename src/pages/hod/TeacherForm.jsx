import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import LiveCheck from '../../components/LiveCheck.jsx'
import Page from '../../components/Page.jsx'
import { getTeacher, saveTeacher } from '../../lib/data.js'
import { PhotoField, useFlash, useForm } from '../../lib/forms.jsx'
import { useLoad } from '../../lib/useLoad.js'

export default function TeacherForm() {
  const { id } = useParams()
  const load = useLoad(`!teacher-${id}`, async () => (id ? (await getTeacher(id)) ?? {} : {}))
  const t = load.data
  return (
    <Page title={!id ? 'Add Teacher' : t ? `Edit Teacher | Username: ${t.username} | #ID : ${t.user_no}` : 'Edit Teacher'} load={load}>
      {() => <Form key={id} id={id} teacher={t} onSaved={load.reload} />}
    </Page>
  )
}

function Form({ id, teacher, onSaved }) {
  const { username = '', email = '', first_name = '', last_name = '', address = '' } = teacher
  const form = useForm({ username, email, first_name, last_name, address, password: '', photo: null, removePhoto: false })
  const flash = useFlash()
  const [round, setRound] = useState(0) // empties the file box after saving
  async function submit(e) {
    e.preventDefault()
    const ok = await flash.run(() => saveTeacher(id, form.values), id ? 'Teacher Updated Successfully.' : 'Teacher Added Successfully!')
    if (!ok) return
    setRound(round + 1)
    window.scrollTo({ top: 0 })
    if (id) { for (const [k, v] of [['password', ''], ['photo', null], ['removePhoto', false]]) form.set(k, v); onSaved() } else form.reset()
  }
  return (
    <div className="sf-wrap">
      {flash.view}
      <form className="sf-card" onSubmit={submit}>
        <div className="sf-head">
          <h3 className="sf-title">{id ? 'Edit Teacher' : 'Add Teacher'}</h3>
          {id && <span className="sf-pill">ID {teacher.user_no}</span>}
        </div>
        <div className="sf-sec">Account</div>
        <div className="sf-two">
          <div>
            <label className="sf-label" htmlFor="username">Username</label>
            <input type="text" className="sf-in" placeholder="Username" maxLength={150} autoComplete="off" autoCapitalize="none" spellCheck={false} required {...form.bind('username')} />
            {!id && <LiveCheck field="username" label="Username" value={form.values.username} />}
          </div>
          <div>
            <label className="sf-label" htmlFor="email">Email address</label>
            <input type="email" className="sf-in" placeholder="Enter email" maxLength={150} autoComplete="off" required {...form.bind('email')} />
            {!id && <LiveCheck field="email" label="Email" value={form.values.email} />}
          </div>
          <div className={id ? 'sf-full' : undefined}>
            <label className="sf-label" htmlFor="password">{id ? 'New Password' : 'Password'}</label>
            <input type="password" className="sf-in" placeholder={id ? 'Fill only if you want to change the password' : 'Password'} autoComplete="new-password" minLength={8} required={!id} {...form.bind('password')} />
          </div>
        </div>
        <div className="sf-sec">Personal</div>
        <div className="sf-two">
          <div>
            <label className="sf-label" htmlFor="first_name">First Name</label>
            <input type="text" className="sf-in" placeholder="First Name" maxLength={150} required {...form.bind('first_name')} />
          </div>
          <div>
            <label className="sf-label" htmlFor="last_name">Last Name</label>
            <input type="text" className="sf-in" placeholder="Last Name" maxLength={150} required {...form.bind('last_name')} />
          </div>
          <div className="sf-full">
            <label className="sf-label" htmlFor="address">Address</label>
            <textarea className="sf-in" placeholder="Address" required {...form.bind('address')} />
          </div>
          <div className="sf-full">
            <label className="sf-label" htmlFor="profile_pic">Profile Photo (optional)</label>
            <PhotoField key={round} form={form} css="sf-in" />
            {teacher.photo_url && (
              <label style={{ display: 'block', fontSize: 13, margin: '6px 0 0' }}>
                <input type="checkbox" checked={form.values.removePhoto} onChange={(e) => form.set('removePhoto', e.target.checked)} /> Remove current photo
              </label>
            )}
          </div>
        </div>
        <div className="sf-actions">
          <button type="submit" className="sf-primary" disabled={flash.busy}>{id ? 'Update Teacher' : 'Add Teacher'}</button>
          <Link className="sf-ghost" to="/hod/teachers">Back</Link>
        </div>
      </form>
    </div>
  )
}
