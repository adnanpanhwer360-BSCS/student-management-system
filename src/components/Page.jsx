import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import { HOME } from '../lib/menus.js'

// Page title on the left and the "Home" link on the right, then the page itself.
// `load` is the result of useLoad: nothing is drawn until the data is there.
export default function Page({ title, edge, load, children }) {
  const { user } = useAuth()
  const waiting = load && !load.data
  return (
    <>
      <div className="content-header">
        {title && <h1>{title}</h1>}
        <Link to={HOME[user.role]}>Home</Link>
      </div>
      <section className={edge ? 'content edge' : 'content'}>
        {waiting ? load.error && <div className="alert alert-danger" role="alert">{load.error}</div> : typeof children === 'function' ? children() : children}
      </section>
    </>
  )
}
