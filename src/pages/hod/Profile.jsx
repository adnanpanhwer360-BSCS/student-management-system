import { useState } from 'react'
import { Face } from '../../components/Lists.jsx'
import Page from '../../components/Page.jsx'
import { useAuth } from '../../lib/auth.jsx'
import { saveMyProfile } from '../../lib/data.js'
import { PhotoField, useFlash, useForm } from '../../lib/forms.jsx'

export default function Profile() {
  const { user, refresh } = useAuth()
  const form = useForm({ first_name: user.first_name, last_name: user.last_name, password: '', photo: null, removePhoto: false })
  const flash = useFlash()
  const [round, setRound] = useState(0)

  async function submit(e) {
    e.preventDefault()
    if (!(await flash.run(() => saveMyProfile(form.values), 'Profile Updated Successfully'))) return
    for (const [k, v] of [['password', ''], ['photo', null], ['removePhoto', false]]) form.set(k, v)
    setRound(round + 1)
    window.scrollTo({ top: 0 })
    refresh()
  }

  return (
    <Page title="Update Profile">
      <div className="sf-wrap">
        {flash.view}
        <form className="sf-card" onSubmit={submit}>
          <div className="sf-head"><h3 className="sf-title">Update Profile</h3></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 14 }}>
            <Face person={user} css="profile-face" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <label className="sf-label" htmlFor="profile_pic">Profile Photo</label>
              <PhotoField key={round} form={form} css="sf-in" />
              {user.photo_url && (
                <label style={{ display: 'block', fontSize: 13, margin: '6px 0 0' }}>
                  <input type="checkbox" checked={form.values.removePhoto} onChange={(e) => form.set('removePhoto', e.target.checked)} /> Remove my current photo
                </label>
              )}
            </div>
          </div>
          <div className="sf-sec">Account</div>
          <div className="sf-two">
            <div><label className="sf-label" htmlFor="username">Username</label><input type="text" id="username" className="sf-in" value={user.username} readOnly /></div>
            <div><label className="sf-label" htmlFor="email">Email</label><input type="text" id="email" className="sf-in" value={user.email} readOnly /></div>
          </div>
          <div className="sf-sec">Personal</div>
          <div className="sf-two">
            <div><label className="sf-label" htmlFor="first_name">First Name</label><input type="text" className="sf-in" maxLength={150} required {...form.bind('first_name')} /></div>
            <div><label className="sf-label" htmlFor="last_name">Last Name</label><input type="text" className="sf-in" maxLength={150} required {...form.bind('last_name')} /></div>
          </div>
          <div className="sf-sec">Password</div>
          <div className="sf-two">
            <div className="sf-full">
              <label className="sf-label" htmlFor="password">New Password</label>
              <input type="password" className="sf-in" placeholder="Fill only if you want to change the password" autoComplete="new-password" minLength={8} {...form.bind('password')} />
            </div>
          </div>
          <div className="sf-actions"><button type="submit" className="sf-primary" disabled={flash.busy}>Update Profile</button></div>
        </form>
      </div>
    </Page>
  )
}
