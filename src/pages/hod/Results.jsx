import { useState } from 'react'
import { StudentPicker } from '../../components/Attendance.jsx'
import ClassFields, { noStudents } from '../../components/ClassFields.jsx'
import Page from '../../components/Page.jsx'
import ResultsView from '../../components/ResultsView.jsx'
import StudentResults from '../../components/StudentResults.jsx'
import { fitClass, getClassChoices, getMyResults, getReportStudents, getResults } from '../../lib/data.js'
import { useLoad } from '../../lib/useLoad.js'

const TABS = [['class', 'Class Results'], ['student', 'Student Result']]
const choices = async () => ({ ...(await getClassChoices()), students: await getReportStudents() })

export default function Results() {
  const load = useLoad('hod-results', choices)
  return <Page title="View Results" load={load}>{() => <Main choices={load.data} />}</Page>
}

function Main({ choices: all }) {
  const [tab, setTab] = useState('class')
  const [chosen, setPick] = useState({ semester: '' })
  const [student, setStudent] = useState(null)
  const [data, setData] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const shown = fitClass(all, chosen, true)
  const { pick, subject } = shown
  const clear = () => { setData(null); setMessage('') }

  async function view(e) {
    e.preventDefault()
    clear()
    if (tab === 'class' && !pick.session) { setMessage(subject ? noStudents(subject) : 'No subjects have been added yet.'); return }
    if (tab === 'student' && !student) { setMessage('Please pick a student from the list as you type.'); return }
    setBusy(true)
    try {
      setData(tab === 'class' ? await getResults(pick.subject, pick.session) : await getMyResults(student.id))
    } catch (problem) {
      setMessage(problem.message)
    }
    setBusy(false)
  }

  return (
    <div className="ui">
      <div className="ui-card rs-card-filters">
        <div className="rs-tabs" role="tablist">
          {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={`rs-tab ${tab === id ? 'active' : ''}`} onClick={() => { clear(); setStudent(null); setTab(id) }}>{label}</button>)}
        </div>
        <form className="rs-filters" onSubmit={view}>
          {tab === 'class'
            ? <ClassFields css={['ui-field rs-mid', 'ui-field rs-grow', 'ui-field rs-mid']} semesters={all.semesters} shown={shown} choose={(key, value) => { clear(); setPick({ ...pick, [key]: value }) }} />
            : <div className="ui-field rs-grow"><StudentPicker students={all.students} onPick={setStudent} showNo placeholder="Type a name, username or ID" /></div>}
          <button type="submit" className="ui-btn ui-btn-primary" disabled={busy}>{busy ? 'Loading...' : 'View'}</button>
        </form>
        {message && <div className="alert alert-warning" role="alert" style={{ margin: '16px 0 0' }}>{message}</div>}
      </div>
      {data && tab === 'class' && <ResultsView data={data} />}
      {data && tab === 'student' && <StudentResults {...data} title={`${data.student.name} · ${[data.student.semester, data.student.course].filter(Boolean).join(' · ')}`} />}
    </div>
  )
}
