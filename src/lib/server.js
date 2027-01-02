// Talks to the online database. Without internet it works on a copy kept on this computer,
// and sends the changes by itself when the internet is back.
import { ROLE_NAMES } from './menus.js'
import { Problem } from './rules.js'

// This address is public. Every request is checked by the server and by the database.
const SERVER = import.meta.env.VITE_SERVER || 'https://br-round-union-bseecmq8-sms.compute.c-7.ap-southeast-1.aws.neon.tech/'

const NO_INTERNET = 'No internet connection.'
class Offline extends Problem { constructor() { super(NO_INTERNET) } }

// ---------- the signed-in person of this browser tab ----------
const KEY = 'sms-user'
// The phone app stays signed in after it is closed. A browser tab forgets the person, like before.
const place = window.AndroidApp ? localStorage : sessionStorage
let me = null // { id, token, key }
try { me = JSON.parse(place.getItem(KEY)) } catch { /* sign in again */ }
function setMe(next) {
  me = next
  try {
    if (next) place.setItem(KEY, JSON.stringify(next))
    else place.removeItem(KEY)
  } catch { /* the user signs in again after a refresh */ }
}
export const remembered = () => me?.id ?? null

// After a sign in without internet, the server still has to check the password. This happens by itself
// when the internet is back. Kept only in memory, until the page is closed.
let again = null
let checking = null
function signInAgain() {
  if (checking) return checking
  if (!again) return false
  const { id, login: who } = again
  again = null
  checking = ask('login', who).catch((e) => {
    if (e instanceof Offline || e.status >= 500) throw e
    return null // the password was changed
  }).then((found) => {
    if (found?.id !== id || me?.id !== id) return false
    setMe({ ...me, token: found.token })
    return true
  }).catch((e) => { again = { id, login: who }; throw e }).finally(() => { checking = null })
  return checking
}

// ---------- asking the server ----------
// limit: how long to wait for an answer. When the internet is already known to be off, it gives up sooner.
async function ask(action, body = {}, file = null, limit = file ? 120000 : state.offline ? 8000 : 25000) {
  if (navigator.onLine === false) throw new Offline()
  const token = me?.token
  const text = JSON.stringify({ do: action, token, ...body })
  let data = text
  if (file) {
    data = new FormData()
    data.append('body', text)
    data.append('file', file, file.name)
  }
  let res, answer
  try {
    res = await fetch(SERVER, { method: 'POST', body: data, signal: AbortSignal.timeout(limit) })
    answer = await res.json()
  } catch { throw new Offline() }
  if (res.ok) return answer.data
  if (res.status === 401 && me) {
    if (me.token !== token || await signInAgain()) return ask(action, body, file, limit)
    setMe(null)
    window.dispatchEvent(new Event('sms-signed-out'))
  }
  const problem = new Problem(answer.error ?? 'Something went wrong. Please try again.')
  problem.status = res.status
  throw problem
}

// ---------- the copy on this computer, locked with the person's password ----------
const wait = (request) => new Promise((ok, fail) => { request.onsuccess = () => ok(request.result); request.onerror = () => fail(request.error) })
let opened = null
function store(mode) {
  if (!opened) {
    const request = indexedDB.open('sms', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('kv')
    opened = wait(request)
    opened.catch(() => { opened = null })
  }
  return opened.then((d) => d.transaction('kv', mode).objectStore('kv'))
}
const raw = { get: async (k) => wait((await store('readonly')).get(k)), set: async (k, v) => wait((await store('readwrite')).put(v, k)) }

const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
const base64 = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer)))
const aes = (key) => crypto.subtle.importKey('raw', bytes(key), 'AES-GCM', false, ['encrypt', 'decrypt'])
async function keyFrom(password, salt) {
  const secret = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  return base64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 250000 }, secret, 256))
}
async function lock(key, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  return { iv, box: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(key), new TextEncoder().encode(JSON.stringify(value))) }
}
const unlock = async (key, { iv, box }) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await aes(key), box)))

async function load(name, empty) {
  try {
    const saved = await raw.get(`${me.id}:${name}`)
    return saved ? await unlock(me.key, saved) : empty
  } catch { return empty }
}
const keepCopy = async (name, value) => { const { id, key } = me; await raw.set(`${id}:${name}`, await lock(key, value)) }

// ---------- reading ----------
let tables = new Map() // table -> { h: fingerprint, rows, at }
let asked = null // the tables wanted right now go together in one request
const channel = new BroadcastChannel('sms')
const clear = () => { tables = new Map(); waiting = null }

function fetchTables(name) {
  if (!asked) {
    const now = { names: new Set() }
    asked = now
    now.answer = Promise.resolve().then(async () => {
      asked = null
      const who = me?.id
      const wanted = {}
      for (const t of now.names) {
        if (!tables.has(t)) { const copy = await load(`t:${t}`, null); if (copy) tables.set(t, copy) }
        wanted[t] = tables.get(t)?.h ?? ''
      }
      const d = await ask('read', { tables: wanted })
      if (me?.id !== who) throw new Offline()
      for (const [t, { h, d: rows }] of Object.entries(d)) {
        const fresh = { h, rows: rows ?? tables.get(t).rows, at: Date.now() }
        tables.set(t, fresh)
        if (rows) keepCopy(`t:${t}`, { h, rows }).catch(() => {})
      }
    })
  }
  asked.names.add(name)
  return asked.answer
}

export async function rows(table) {
  const has = tables.get(table)
  // Two readings right after each other give the same answer
  if (!(has && Date.now() - has.at < 1500)) {
    try {
      if ((await waitingList()).length) await send()
      await fetchTables(table)
      setOffline(false)
    } catch (e) {
      if (!(e instanceof Offline)) throw e
      setOffline(true)
      if (!tables.has(table)) {
        const copy = await load(`t:${table}`, null)
        if (!copy) throw e
        tables.set(table, { ...copy, at: 0 })
      }
    }
  }
  return tables.get(table).rows.map((r) => ({ ...r }))
}

// Everything this person can see, fetched quietly after sign in, so every page also opens without internet
const PEOPLE = ['profiles', 'students', 'courses', 'session_years', 'subjects', 'attendance', 'attendance_reports', 'student_leaves', 'student_results', 'result_rules', 'messages', 'announcements']
const ALL = {
  hod: [...PEOPLE, 'teachers', 'semester_changes', 'student_fees', 'student_feedback', 'teacher_feedback'],
  teacher: [...PEOPLE, 'teachers', 'teacher_feedback', 'announcement_reads'],
  student: [...PEOPLE, 'student_fees', 'student_feedback', 'announcement_reads'],
}
export const fetchAll = (role) => Promise.all(ALL[role].map(rows))

// ---------- changes waiting for the internet ----------
let waiting = null
const waitingList = async () => (waiting ??= await load('waiting', []))
async function keepWaiting(list) {
  waiting = list
  await keepCopy('waiting', list)
  channel.postMessage('changed')
  tell()
}

export const state = { offline: false, waiting: 0, refused: [] }
function tell() {
  state.waiting = waiting?.length ?? 0
  window.dispatchEvent(new Event('sms-state'))
}
function setOffline(value) {
  if (state.offline === value) return
  state.offline = value
  tell()
}
export function clearRefused() { state.refused = []; tell() }

// A record made without internet has a number below 0 until the server gives the real one
const isId = (k) => k === 'id' || k.endsWith('_id')
const withReal = (row, real) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, isId(k) && real.has(v) ? real.get(v) : v]))

let sending = null
function send() {
  sending ??= navigator.locks.request('sms-send', async () => {
    waiting = null
    let list = await waitingList()
    if (!list.length) return
    const real = new Map()
    while (list.length) {
      const { action, temp, ...body } = list[0]
      if (body.row) body.row = withReal(body.row, real)
      if (body.list) body.list = body.list.map((r) => withReal(r, real))
      if (real.has(body.id)) body.id = real.get(body.id)
      let done = null
      try {
        done = await ask(action, body)
      } catch (e) {
        if (e instanceof Offline || e.status === 401 || e.status >= 500) throw e
        state.refused.push(e.message)
      }
      if (temp && done) real.set(temp, done.id)
      // The next changes get the real number too, in case the internet stops again here
      list = list.slice(1).map((c) => ({ ...c, ...(c.row && { row: withReal(c.row, real) }), ...(c.list && { list: c.list.map((r) => withReal(r, real)) }), ...(real.has(c.id) && { id: real.get(c.id) }) }))
      await keepWaiting(list)
    }
    tables = new Map([...tables].map(([t, v]) => [t, { ...v, h: '', at: 0 }]))
    channel.postMessage('changed')
    window.dispatchEvent(new Event('sms-refresh'))
    window.dispatchEvent(new Event('sms-changed'))
  }).finally(() => { sending = null })
  return sending
}
async function trySend() {
  if (!me || !(await waitingList()).length) return
  try { await send(); setOffline(false) } catch { /* later */ }
}
window.addEventListener('online', async () => {
  await trySend()
  window.dispatchEvent(new Event('sms-refresh'))
})
window.addEventListener('offline', () => setOffline(true))
setInterval(trySend, 15000)
channel.onmessage = () => {
  clear()
  if (me) waitingList().then(tell)
  window.dispatchEvent(new Event('sms-changed'))
}

// Does the same change on the copy of this computer
async function applyHere({ action, temp, table, row, id, patch, list, keys, from }) {
  const t = table ?? 'messages'
  const copy = tables.get(t) ?? await load(`t:${t}`, null)
  if (!copy) return
  let { rows: r } = copy
  const next = (x) => x.id ?? Math.min(0, ...r.map((y) => y.id ?? 0)) - 1
  if (action === 'insert') r = [...r, { ...row, id: temp }]
  if (action === 'update') r = r.map((x) => (x.id === id ? { ...x, ...patch } : x))
  if (action === 'remove') r = r.filter((x) => x.id !== id)
  if (action === 'seen') r = r.map((x) => (x.sender_id === from && x.receiver_id === me.id ? { ...x, is_read: true } : x))
  if (action === 'save') {
    for (const item of list) {
      const i = r.findIndex((x) => keys.every((k) => x[k] === item[k]))
      r = i >= 0 ? r.map((x, k) => (k === i ? { ...x, ...item } : x)) : [...r, keys.length > 1 && !item.user_id ? { id: next({}), ...item } : item]
    }
  }
  const changed = { h: '', rows: r }
  tables.set(t, { ...changed, at: 0 })
  await keepCopy(`t:${t}`, changed)
}

async function change(action, body, here = body, file = null) {
  const op = crypto.randomUUID()
  try {
    if ((await waitingList()).length) await send()
    const done = await ask(action, { op, ...body }, file)
    for (const v of tables.values()) v.at = 0
    setOffline(false)
    channel.postMessage('changed')
    return done
  } catch (e) {
    if (!(e instanceof Offline)) throw e
    setOffline(true)
    if (file) throw new Problem('No internet connection. Files can be sent only with internet.')
    const temp = action === 'insert' ? -Date.now() : undefined
    await applyHere({ action, temp, ...here })
    await keepWaiting([...(await waitingList()), { action, op, temp, ...body }])
    return { ...here.row, id: temp }
  }
}

// These are written by the database itself
const OWN = ['created_at', 'updated_at']
const without = (row, names) => Object.fromEntries(Object.entries(row).filter(([k]) => !names.includes(k)))

export const insert = (table, { file, ...row }) => change('insert', { table, row: without(row, [...OWN, 'status', 'reply', 'is_read', 'attachment_path', 'attachment_name']) }, { table, row }, file)
export const update = (table, id, patch) => change('update', { table, id, patch: without(patch, OWN) }, { table, id, patch })
export const save = (table, list, keys) => change('save', { table, list, keys })
export const remove = (table, id) => change('remove', { table, id })
export const readMessages = (from) => change('seen', { from })

// ---------- accounts: only with internet ----------
async function account(action, body, file, what = 'Accounts can be changed') {
  let done
  try {
    done = await ask(action, body, file)
  } catch (e) {
    throw e instanceof Offline ? new Problem(`No internet connection. ${what} only with internet.`) : e
  }
  for (const v of tables.values()) v.at = 0
  channel.postMessage('changed')
  return done
}

// A phone photo can be very big. It is shown small, so a small copy is sent.
async function smaller(photo) {
  if (!photo || photo.type === 'image/gif') return photo
  try {
    const picture = await createImageBitmap(photo)
    const scale = Math.min(1, 512 / Math.min(picture.width, picture.height))
    if (scale === 1 && photo.size < 150000) return photo
    const canvas = new OffscreenCanvas(Math.round(picture.width * scale), Math.round(picture.height * scale))
    const pen = canvas.getContext('2d')
    pen.fillStyle = '#fff'
    pen.fillRect(0, 0, canvas.width, canvas.height)
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height)
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.86 })
    return blob.size < photo.size ? new File([blob], 'photo.jpg', { type: 'image/jpeg' }) : photo
  } catch { return photo }
}

export const addAccount = async ({ password, photo, role, ...person }, details) => account('addAccount', { person, role, password, details }, await smaller(photo))
export const editAccount = async (id, { password, photo, removePhoto, ...person }, details) => account('editAccount', { id, person, password, details, removePhoto }, await smaller(photo))
export const removeAccount = (id) => account('removeAccount', { id })
export const promote = (body) => account('promote', body, null, 'Students can be promoted')
export const undoPromotion = (promotion) => account('undoPromotion', { promotion }, null, 'A promotion can be undone')
export const addFees = (list) => account('save', { op: crypto.randomUUID(), table: 'student_fees', list }, null, 'Fees can be added for many students')

// ---------- sign in ----------
// `email` is the username or the email, with exact capital and small letters.
export async function login(email, password, role) {
  const nameOf = (who, r = role) => `login:${who.trim()}:${r}`
  const get = (name) => raw.get(name).catch(() => null)
  const old = await get(nameOf(email))
  clear()
  try {
    const { username, email: mail, ...found } = await ask('login', { email, password, role }, null, old ? 10000 : 25000)
    // The same person can type the username or the email. Both open the same copy on this computer.
    const names = [mail, username].map((who) => nameOf(who))
    const saved = [old, ...await Promise.all(names.map(get))].find((x) => x?.id === found.id)
    const salt = saved?.salt ?? crypto.getRandomValues(new Uint8Array(16))
    const key = await keyFrom(password, salt)
    setMe({ ...found, key })
    const box = { id: found.id, salt, ...(await lock(key, found)) }
    for (const name of names) raw.set(name, box).catch(() => {})
    setOffline(false)
  } catch (e) {
    if (!(e instanceof Offline)) throw e
    // Without internet: the right password opens the copy on this computer
    const open = async (box) => { const key = await keyFrom(password, box.salt); return { key, found: await unlock(key, box).catch(() => null) } }
    if (!old) {
      for (const [r, label] of Object.entries(ROLE_NAMES)) {
        const other = r !== role && await get(nameOf(email, r))
        if (other && (await open(other)).found) throw new Problem(`This is a ${label} account. Please choose the ${label} tab and sign in again.`, { cause: e })
      }
      throw new Problem('No internet connection. Sign in once with internet first. Capital and small letters must match exactly.', { cause: e })
    }
    const { key, found } = await open(old)
    if (!found) return null
    setMe({ ...found, key })
    again = { id: found.id, login: { email, password, role } }
    setOffline(true)
  }
  waitingList().then(tell)
  return me.id
}
export async function logout() {
  const { token } = me ?? {}
  again = null
  setMe(null)
  clear()
  state.refused = []
  tell()
  // The copy stays on this computer, locked with the password, so this person can also sign in without internet
  await ask('logout', { token }).catch(() => {})
}
// The server sleeps when nobody uses it. The login page wakes it, so signing in is quick.
export const wakeUp = () => { ask('logout', { token: 'wake' }).catch(() => {}) }
export const firstAdmin = (person, password) => ask('setup', { person, password })
