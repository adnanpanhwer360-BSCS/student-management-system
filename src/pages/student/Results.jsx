import Page from '../../components/Page.jsx'
import StudentResults from '../../components/StudentResults.jsx'
import { getMyResults } from '../../lib/data.js'
import { useLoad } from '../../lib/useLoad.js'

export default function Results() {
  const load = useLoad('my-results', () => getMyResults())
  return <Page title="My Results" load={load}>{() => <div className="ui"><StudentResults {...load.data} /></div>}</Page>
}
