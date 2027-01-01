import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Page from '../../components/Page.jsx'
import { Face } from '../../components/Lists.jsx'
import { useAuth } from '../../lib/auth.jsx'
import { getChat, getPeople, sendMessage } from '../../lib/data.js'
import { showTime } from '../../lib/format.js'
import { ROLE_NAMES } from '../../lib/menus.js'
import { ATTACH, checkAttachment, isImage } from '../../lib/rules.js'
import { useLoad } from '../../lib/useLoad.js'

const preview = (p) => {
  if (!p.last) return ''
  const text = `${p.last.sender_id === p.id ? '' : 'You: '}${p.last.body || `Attachment: ${p.last.attachment_name}`}`
  return text.length > 45 ? `${text.slice(0, 45)}...` : text
}

export default function Messages() {
  const { user } = useAuth()
  const { id } = useParams()
  const load = useLoad('people', getPeople)
  const [search, setSearch] = useState('')
  const { reload } = load
  useEffect(() => {
    window.addEventListener('sms-changed', reload)
    return () => window.removeEventListener('sms-changed', reload)
  }, [reload])

  const q = search.trim().toLowerCase()
  const people = load.data ?? []
  const shown = people.filter((p) => p.name.toLowerCase().includes(q))
  const active = people.find((p) => p.id === id)
  const base = `/${user.role}/messages`

  return (
    <Page title="Messages" load={load}>
      {id && !active && <div className="alert alert-danger">That person was not found.</div>}
      <div className={`ch-wrap ${active ? 'open' : ''}`}>
        <div className="ch-list">
          <div className="ch-search"><input type="text" placeholder="Search people" aria-label="Search people" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <div className="ch-people">
            {shown.map((p) => (
              <Link key={p.id} className={`ch-person ${p.id === id ? 'active' : ''}`} to={`${base}/${p.id}`}>
                <Face person={p} css="ch-av" />
                <div className="ch-info">
                  <div className="ch-row"><span className="ch-name">{p.name}</span><span className="ch-when">{p.last && showTime(p.last.created_at, false).split(',')[0]}</span></div>
                  <div className="ch-row">
                    <span className="ch-prev"><span className="ch-role">{ROLE_NAMES[p.role]}</span>{preview(p)}</span>
                    {p.unread > 0 && p.id !== id && <span className="ch-badge">{p.unread}</span>}
                  </div>
                </div>
              </Link>
            ))}
            {people.length === 0 && <div className="ch-none">No other users yet.</div>}
            {people.length > 0 && shown.length === 0 && <div className="ch-none">No one found.</div>}
          </div>
        </div>
        <div className="ch-pane">
          {active ? <Chat key={active.id} person={active} back={base} /> : <div className="ch-empty">Choose a person to start chatting</div>}
        </div>
      </div>
    </Page>
  )
}

function Chat({ person, back }) {
  const load = useLoad(`chat-${person.id}`, () => getChat(person.id))
  const { reload } = load
  const [text, setText] = useState('')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef(null), picker = useRef(null), field = useRef(null), atEnd = useRef(true)

  // New messages appear by themselves. Nothing is asked while the page is hidden.
  useEffect(() => {
    const look = () => { if (!document.hidden) reload() }
    const timer = setInterval(look, 4000)
    window.addEventListener('sms-changed', look)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearInterval(timer)
      window.removeEventListener('sms-changed', look)
      document.removeEventListener('visibilitychange', look)
    }
  }, [reload])

  const last = load.data?.at(-1)?.id
  useLayoutEffect(() => { if (atEnd.current && box.current) box.current.scrollTop = box.current.scrollHeight }, [last])
  const toEnd = () => { if (atEnd.current) box.current.scrollTop = box.current.scrollHeight }

  function pick(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      checkAttachment(f)
      setFile(f)
      setError('')
    } catch (problem) {
      setFile(null)
      setError(problem.message)
    }
  }
  async function send(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      atEnd.current = true
      await sendMessage(person.id, text, file)
      setText('')
      setFile(null)
      await reload()
    } catch (problem) {
      setError(problem.message)
    }
    setBusy(false)
    field.current?.focus()
  }

  return (
    <>
      <div className="ch-head">
        <Link className="ch-back" to={back} aria-label="Back to the list">&larr;</Link>
        <Face person={person} css="ch-av" />
        <div><div className="ch-name">{person.name}</div><span className="ch-role">{ROLE_NAMES[person.role]}</span></div>
      </div>
      <div className="ch-msgs" ref={box} onScroll={(e) => { const b = e.currentTarget; atEnd.current = b.scrollHeight - b.scrollTop - b.clientHeight < 80 }}>
        {load.data?.map((m) => (
          <div key={m.id} className={`ch-m ${m.mine ? 'mine' : 'theirs'}`}>
            {m.body && <span className="ch-text">{m.body}</span>}
            {m.attachment_url && isImage(m.attachment_name) && <a href={m.attachment_url} target="_blank" rel="noreferrer"><img src={m.attachment_url} alt={m.attachment_name} onLoad={toEnd} /></a>}
            {m.attachment_url && <a className="ch-att" href={m.attachment_url} target="_blank" rel="noreferrer" download={m.attachment_name}>📎 {m.attachment_name}</a>}
            <small>{showTime(m.created_at, false)}</small>
          </div>
        ))}
      </div>
      <div className="ch-err" role="alert">{error || load.error}</div>
      {file && <div className="ch-file" style={{ display: 'flex' }}><span>📎 {file.name}</span><button type="button" onClick={() => setFile(null)}>Remove</button></div>}
      <form className="ch-form" onSubmit={send}>
        <input type="file" ref={picker} hidden accept={ATTACH.join(',')} onChange={pick} />
        <button type="button" className="ch-clip" title="Attach a file" aria-label="Attach a file" onClick={() => picker.current.click()}>📎</button>
        <textarea
          ref={field} rows="1" maxLength={1000} placeholder="Write a message" aria-label="Write a message" value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form.requestSubmit() } }}
        />
        <button type="submit" disabled={busy}>Send</button>
      </form>
    </>
  )
}
