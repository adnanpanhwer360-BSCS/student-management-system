import { Fragment, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import { HOME, ROLE_NAMES } from '../lib/menus.js'
import { wakeUp } from '../lib/server.js'
import './Login.css'

const ROLES = ['hod', 'teacher', 'student']

export default function Login() {
  const { role: wanted } = useParams()
  const navigate = useNavigate()
  const { user, signIn } = useAuth()
  const role = ROLES.includes(wanted) ? wanted : 'student'

  const fields = useRef(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [caps, setCaps] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { if (!user) wakeUp() }, [user])

  if (user) return <Navigate to={HOME[user.role]} replace />

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await signIn(role, email, password)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  function choose(next) {
    setError('')
    const from = ROLES.indexOf(next) > ROLES.indexOf(role) ? 18 : -18
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      fields.current.animate(
        [{ opacity: 0.4, transform: `translateX(${from}px)` }, { opacity: 1, transform: 'none' }],
        { duration: 350, easing: 'ease' },
      )
    }
    navigate(`/login/${next}`, { replace: true })
  }

  return (
    <main className="lg-scene">
      <div className="lg-card">
        <div className="lg-brand">
          <div className="lg-logo"><i className="fas fa-graduation-cap" /></div>
          <h1>BIG DREAM</h1>
          <p><i>SMS System</i></p>
        </div>

        {error && (
          <div className="lg-error" role="alert">
            <i className="fas fa-exclamation-circle" style={{ marginTop: 2 }} /><span>{error}</span>
          </div>
        )}

        <form onSubmit={submit} autoComplete="on">
          <div className="lg-tabs" role="radiogroup" aria-label="Sign in as">
            {ROLES.map((r) => (
              <Fragment key={r}>
                <input type="radio" name="login_role" id={`role_${r}`} checked={r === role} onChange={() => choose(r)} />
                <label htmlFor={`role_${r}`}>{ROLE_NAMES[r]}</label>
              </Fragment>
            ))}
            <span className="lg-pill" style={{ transform: `translateX(${ROLES.indexOf(role) * 100}%)` }} />
          </div>

          <div ref={fields}>
            <label className="lg-label" htmlFor="loginEmail">Username or email</label>
            <div className="lg-field">
              <input
                type="text" id="loginEmail" placeholder="Username or email" autoComplete="username" required
                autoCapitalize="none" autoCorrect="off" spellCheck={false}
                value={email} onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <label className="lg-label" htmlFor="loginPassword">Password</label>
            <div className="lg-field">
              <input
                type={show ? 'text' : 'password'} id="loginPassword" placeholder="Enter your password"
                autoComplete="current-password" required autoCapitalize="none" autoCorrect="off" spellCheck={false}
                value={password} onChange={(e) => setPassword(e.target.value)}
                onKeyUp={(e) => setCaps(e.getModifierState('CapsLock'))} onBlur={() => setCaps(false)}
              />
              <button type="button" className="lg-toggle" title="Show or hide password" aria-label="Show or hide password" onClick={() => setShow(!show)}>
                <i className={show ? 'fas fa-eye-slash' : 'fas fa-eye'} />
              </button>
            </div>

            {caps && <div className="lg-caps" style={{ display: 'block' }}><i className="fas fa-exclamation-triangle" /> Caps Lock is on</div>}

            <button type="submit" className="lg-btn" disabled={busy}>{busy ? 'Signing in...' : 'Sign In'}</button>
          </div>
        </form>
      </div>
    </main>
  )
}
