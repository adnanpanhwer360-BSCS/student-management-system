import { useState } from 'react'
import Page from '../../components/Page.jsx'
import { getMyFeedback, sendFeedback } from '../../lib/data.js'
import { useFlash } from '../../lib/forms.jsx'
import { useLoad } from '../../lib/useLoad.js'

export default function Feedback() {
  const load = useLoad('my-feedback', getMyFeedback)
  const flash = useFlash()
  const [text, setText] = useState('')

  async function send(e) {
    e.preventDefault()
    if (await flash.run(() => sendFeedback(text), 'Feedback Sent.')) setText('')
    load.reload()
  }

  return (
    <Page title="Feedback" load={load}>
      <div className="ui">
        {flash.view}
        <div className="ui-row">
          <div className="ui-card flush ui-col-1">
            <div className="ui-head"><h3 className="ui-head-title">Send Feedback</h3></div>
            <form onSubmit={send}>
              <div className="ui-body">
                <div className="ui-field" style={{ marginBottom: 0 }}>
                  <label htmlFor="feedback">Message</label>
                  <textarea id="feedback" className="form-control" rows="6" maxLength={2000} placeholder="Feedback message" value={text} onChange={(e) => setText(e.target.value)} />
                </div>
              </div>
              <div className="ui-foot"><button type="submit" className="ui-btn ui-btn-primary" disabled={flash.busy}><i className="fas fa-paper-plane" /> Send Feedback</button></div>
            </form>
          </div>
          <div className="ui-card flush ui-col-2">
            <div className="ui-head"><h3 className="ui-head-title">Feedback History</h3></div>
            {load.data?.map((f) => (
              <div key={f.id} className="ui-chat">
                <div className="ui-bubble-me">{f.feedback}</div>
                {f.reply
                  ? <div className="ui-bubble-them"><span className="who">HOD</span><div className="msg">{f.reply}</div></div>
                  : <div style={{ alignSelf: 'flex-start' }}><span className="ui-pill amber">Awaiting reply</span></div>}
              </div>
            ))}
            {load.data?.length === 0 && <div className="ui-empty"><i className="far fa-comment" />No feedback sent yet.</div>}
          </div>
        </div>
      </div>
    </Page>
  )
}
