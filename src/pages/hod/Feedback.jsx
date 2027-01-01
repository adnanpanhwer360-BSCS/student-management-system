import { useState } from 'react'
import { Face, ListHead, Modal, useSearch } from '../../components/Lists.jsx'
import Page from '../../components/Page.jsx'
import { getFeedback, replyFeedback } from '../../lib/data.js'
import { plural, showTime } from '../../lib/format.js'
import { useLoad } from '../../lib/useLoad.js'

const NONE = []
const text = (f) => [f.id, f.person?.name, f.sub, f.feedback, showTime(f.created_at), f.reply || 'Pending']

// from: 'student' or 'teacher'
export default function Feedback({ from }) {
  const title = from === 'student' ? 'Student Feedback' : 'Teacher Feedback'
  const load = useLoad(`feedback-${from}`, () => getFeedback(from))
  const [shown, search, setSearch] = useSearch(load.data ?? NONE, text)
  const [asked, setAsked] = useState(null)

  return (
    <Page title={title} load={load}>
      <ListHead p="ls" title={title} placeholder="Search feedback" search={search} onSearch={setSearch} />
      <div className="ls-card">
        <div className="ls-wrap">
          <table className="ls-table">
            <thead><tr><th style={{ width: 60 }}>ID</th><th>From</th><th>Message</th><th>Sent On</th><th>Reply</th></tr></thead>
            <tbody>
              {shown.map((f) => (
                <tr key={f.id}>
                  <td>{f.id}</td>
                  <td><div className="ls-who"><Face person={f.person} css="ls-av" /><div><div className="ls-nm">{f.person?.name}</div><div className="ls-sub">{f.sub}</div></div></div></td>
                  <td className="ls-msg">{f.feedback}</td>
                  <td className="ls-nowrap">{showTime(f.created_at)}</td>
                  <td>
                    {f.reply ? <><span className="ls-pill ls-green">Replied</span><div className="ls-reply">{f.reply}</div></> : (
                      <><span className="ls-pill ls-amber">Pending</span><button type="button" className="ls-btn ls-b-pr" style={{ marginLeft: 8 }} onClick={() => setAsked(f)}>Reply</button></>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {load.data?.length === 0 && <div className="ls-empty">No feedback yet.</div>}
        <div className="ls-foot">{plural(load.data?.length ?? 0, 'message')}</div>
      </div>
      {asked && <Reply from={from} f={asked} onClose={() => setAsked(null)} onSent={() => { setAsked(null); load.reload() }} />}
    </Page>
  )
}

function Reply({ from, f, onClose, onSent }) {
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function send() {
    setBusy(true)
    try {
      await replyFeedback(from, f.id, reply)
      onSent()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Modal id="replyModal" title="Reply Feedback" onClose={onClose} footer={<button type="button" className="ls-btn ls-b-pr btn-block" disabled={busy} onClick={send}>{busy ? 'Sending Reply...' : 'Send Reply'}</button>}>
      <p style={{ marginBottom: 16 }}>Reply to: <b>{f.person?.name}</b></p>
      <div className="ls-quote">{f.feedback}</div>
      <textarea className="form-control" rows="5" maxLength={2000} placeholder="Write your reply" aria-label="Your reply" value={reply} onChange={(e) => setReply(e.target.value)} />
      {error && <div className="ls-err" role="alert">{error}</div>}
    </Modal>
  )
}
