import { useEffect, useState } from 'react'
import { isTaken } from '../lib/data.js'

// Shows "Email available." or "Email not available." while typing
export default function LiveCheck({ field, label, value }) {
  const [state, setState] = useState({ value: '', taken: false })
  const text = value.trim()
  useEffect(() => {
    if (!text) return
    const timer = setTimeout(() => {
      isTaken(field, text).then((taken) => setState({ value: text, taken }), () => {})
    }, 250)
    return () => clearTimeout(timer)
  }, [field, text])
  if (!text || state.value !== text) return null
  return <span className="field-note" style={{ color: state.taken ? '#DC2626' : '#16A34A' }}>{label} {state.taken ? 'not available.' : 'available.'}</span>
}
