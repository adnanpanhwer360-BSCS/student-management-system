import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createFirstAdmin } from '../lib/data.js'
import './Login.css'

const FIELDS = [
  ['first_name', 'First name', 'text', 'given-name'], ['last_name', 'Last name', 'text', 'family-name'], ['username', 'Username', 'text', 'off'],
  ['email', 'Email address', 'email', 'username'], ['password', 'Password', 'password', 'new-password'], ['again', 'Password again', 'password', 'new-password'],
]

// Makes the first HOD account. The server accepts this only while there is no account at all.
export default function Setup() {
  const navigate = useNavigate()
  const [v, setV] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await createFirstAdmin(v)
      navigate('/login/hod', { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <main className="lg-scene">
      <div className="lg-card" style={{ margin: 'auto' }}>
        <div className="lg-brand">
          <div className="lg-logo"><i className="fas fa-graduation-cap" /></div>
          <h1>BIG DREAM</h1>
          <p><i>Create the HOD account</i></p>
        </div>
        {error && <div className="lg-error" role="alert"><i className="fas fa-exclamation-circle" style={{ marginTop: 2 }} /><span>{error}</span></div>}
        <form onSubmit={submit}>
          {FIELDS.map(([name, label, type, auto]) => (
            <div key={name}>
              <label className="lg-label" htmlFor={name}>{label}</label>
              <div className="lg-field"><input type={type} id={name} autoComplete={auto} required value={v[name] ?? ''} onChange={(e) => setV({ ...v, [name]: e.target.value })} /></div>
            </div>
          ))}
          <button type="submit" className="lg-btn" disabled={busy}>{busy ? 'Saving...' : 'Create'}</button>
        </form>
      </div>
    </main>
  )
}
