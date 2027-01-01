import { useCallback, useEffect, useRef, useState } from 'react'

// Pages that were already opened show their last data at once, then refresh quietly
const loaded = new Map()
export const clearLoaded = () => loaded.clear()

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// key: a name for this data (start it with "!" to never show old data). load: the function that reads it.
export function useLoad(key, load) {
  const [state, setState] = useState({ key, data: loaded.get(key) ?? null, error: '' })
  const latest = useRef(load)
  useEffect(() => { latest.current = load })
  const turn = useRef(0)

  const reload = useCallback(async () => {
    const mine = (turn.current += 1)
    try {
      const data = await latest.current()
      if (!key.startsWith('!')) loaded.set(key, data)
      // The same data again changes nothing on the page
      if (mine === turn.current) setState((old) => (old.key === key && !old.error && same(old.data, data) ? old : { key, data, error: '' }))
    } catch (e) {
      if (mine === turn.current) setState((old) => ({ key, data: old.key === key ? old.data : null, error: e.message }))
    }
  }, [key])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    reload()
    return () => { turn.current += 1 }
  }, [reload])

  // Shows what other people changed: once a minute, when you come back to the page, and when the internet is back.
  // Forms ("!") are left alone, so nothing that is being typed is lost.
  useEffect(() => {
    if (key.startsWith('!')) return
    let last = Date.now()
    const look = () => {
      if (document.hidden || Date.now() - last < 5000) return
      last = Date.now()
      reload()
    }
    const timer = setInterval(look, 60000)
    document.addEventListener('visibilitychange', look)
    window.addEventListener('focus', look)
    window.addEventListener('sms-refresh', reload)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
      window.removeEventListener('focus', look)
      window.removeEventListener('sms-refresh', reload)
    }
  }, [key, reload])

  const current = state.key === key ? state : { data: loaded.get(key) ?? null, error: '' }
  return { data: current.data, error: current.error, reload }
}
