import { useState } from 'react'
import Page from '../../components/Page.jsx'
import { Avatar } from '../../components/Ui.jsx'
import { useAuth } from '../../lib/auth.jsx'
import { getMyProfile, saveMyProfile } from '../../lib/data.js'
import { PhotoField, useFlash, useForm } from '../../lib/forms.jsx'
import { useLoad } from '../../lib/useLoad.js'

export default function Profile() {
  const load = useLoad('!profile', getMyProfile)
  return <Page title="My Profile" load={load}>{() => <Form me={load.data} onSaved={load.reload} />}</Page>
}

function Form({ me, onSaved }) {
  const { user, refresh } = useAuth()
  const form = useForm({ first_name: me.first_name, last_name: me.last_name, address: me.address, password: '', photo: null, removePhoto: false })
  const flash = useFlash()
  const [round, setRound] = useState(0)

  async function submit(e) {
    e.preventDefault()
    if (!(await flash.run(() => saveMyProfile(form.values), 'Profile Updated Successfully'))) return
    for (const [k, v] of [['password', ''], ['photo', null], ['removePhoto', false]]) form.set(k, v)
    setRound(round + 1)
    window.scrollTo({ top: 0 })
    onSaved()
    refresh()
  }

  return (
    <div className="ui">
      {flash.view}
      <div className="ui-row">
        <div className="ui-card ui-profile ui-col-1">
          <Avatar person={me} big />
          <div className="ui-big-name" style={{ marginTop: 8 }}>{me.first_name} {me.last_name}</div>
          <div className="ui-meta">{me.username}</div>
          <div className="ui-tags">
            {user.role === 'teacher' ? <span className="ui-pill blue">Teacher</span> : (
              <>
                {me.semester && <span className="ui-pill blue">{me.semester}</span>}
                {me.course && <span className="ui-pill grey">{me.course}</span>}
                {me.session && <span className="ui-pill grey">{me.session}</span>}
              </>
            )}
          </div>
        </div>
        <div className="ui-card flush ui-col-2">
          <div className="ui-head"><h3 className="ui-head-title">Update Profile</h3></div>
          <form onSubmit={submit}>
            <div className="ui-body">
              <div className="row">
                <div className="col-md-6 ui-field"><label htmlFor="username">Username</label><input type="text" id="username" className="form-control" value={me.username} disabled /></div>
                <div className="col-md-6 ui-field"><label htmlFor="email">Email</label><input type="text" id="email" className="form-control" value={me.email} disabled /></div>
                <div className="col-md-6 ui-field"><label htmlFor="first_name">First Name</label><input type="text" className="form-control" maxLength={150} {...form.bind('first_name')} /></div>
                <div className="col-md-6 ui-field"><label htmlFor="last_name">Last Name</label><input type="text" className="form-control" maxLength={150} {...form.bind('last_name')} /></div>
                <div className="ui-field"><label htmlFor="address">Address</label><textarea className="form-control" rows="3" {...form.bind('address')} /></div>
                <div className="col-md-6 ui-field">
                  <label htmlFor="profile_pic">Profile Photo</label>
                  <PhotoField key={round} form={form} css="form-control" />
                  {me.photo_url && (
                    <label style={{ fontWeight: 400, marginTop: 6 }}>
                      <input type="checkbox" checked={form.values.removePhoto} onChange={(e) => form.set('removePhoto', e.target.checked)} /> Remove my current photo
                    </label>
                  )}
                </div>
                <div className="col-md-6 ui-field" style={{ marginBottom: 0 }}>
                  <label htmlFor="password">New Password</label>
                  <input type="password" className="form-control" autoComplete="new-password" placeholder="Leave blank to keep current password" {...form.bind('password')} />
                </div>
              </div>
            </div>
            <div className="ui-foot"><button type="submit" className="ui-btn ui-btn-primary" disabled={flash.busy}><i className="fas fa-save" /> Update Profile</button></div>
          </form>
        </div>
      </div>
    </div>
  )
}
