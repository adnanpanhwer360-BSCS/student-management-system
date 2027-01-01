/* eslint-disable react-refresh/only-export-components */
import { useCallback, useEffect, useState } from 'react'
import { OTHER } from './rules.js'

// Values of a form. bind('name') connects one field.
export function useForm(start) {
  const [values, setValues] = useState(start)
  const set = (name, value) => setValues((v) => ({ ...v, [name]: value }))
  const bind = (name) => ({ id: name, name, value: values[name] ?? '', onChange: (e) => set(name, e.target.value) })
  return { values, set, bind, reset: () => setValues(start) }
}

// The green or red message on top of a page. `flashNext` shows it on the next page.
let waiting = null
export const flashNext = (text) => { waiting = { ok: true, text } }
export function useFlash() {
  const [flash, setFlash] = useState(waiting)
  useEffect(() => { waiting = null }, [])
  // Runs an action once, shows its problem, and the message when it worked
  const [busy, setBusy] = useState(false)
  const run = useCallback(async (action, text) => {
    setBusy(true)
    try {
      await action()
      setFlash(text ? { ok: true, text } : null)
      return true
    } catch (e) {
      setFlash({ ok: false, text: e.message })
      window.scrollTo({ top: 0 })
      return false
    } finally {
      setBusy(false)
    }
  }, [])
  return { busy, run, setFlash, view: flash && <Flash {...flash} onClose={() => setFlash(null)} /> }
}
function Flash({ ok, text, onClose }) {
  return (
    <div className={`alert alert-${ok ? 'success' : 'danger'}`} role={ok ? 'status' : 'alert'}>
      <span>{text}</span>
      <button type="button" aria-label="Close" onClick={onClose}>&times;</button>
    </div>
  )
}

// Semester list with "+ Add other semester", which opens a text box
export function SemesterField({ form, options, css, required }) {
  const { values, bind } = form
  return (
    <>
      <select className={css} {...bind('semester')} required={required}>
        <option value="">Select Semester</option>
        {options.map((s) => <option key={s}>{s}</option>)}
        <option value={OTHER}>+ Add other semester</option>
      </select>
      {values.semester === OTHER && (
        <input
          type="text" className={css} {...bind('semester_other')} maxLength={30} required autoFocus autoComplete="off"
          placeholder="Semester name or number" aria-label="Semester name or number" style={{ marginTop: 8 }}
        />
      )}
    </>
  )
}

export function PhotoField({ form, css, id = 'profile_pic' }) {
  return <input type="file" id={id} className={css} accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => form.set('photo', e.target.files[0] ?? null)} />
}
