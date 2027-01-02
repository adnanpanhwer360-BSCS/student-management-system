// The server of the Student Management System (a Neon Function).
// The browser sends its request here. The database rules (row level security) decide what each person may see and change.
import { createHash, createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'

const env = process.env
const HOUR = 3600
const BUCKET = 'uploads'
const TYPES = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf', txt: 'text/plain; charset=utf-8', zip: 'application/zip',
  doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}
const MESSAGES = {
  profiles_username: 'Username already exists.', profiles_email: 'Email already exists.', courses_name: 'Course already exists.',
  session_same: 'This session already exists.', session_order: 'The end date must be after the start date.',
  session_in_use: 'This session still has students, so it cannot be deleted. Move or delete those students first.',
  subjects_same: 'This subject already exists for the same course and semester.', attendance_same: 'Attendance for this day already exists.',
  fee_same: 'This fee already exists for this semester. Edit it from the fee history.', fee_semester: 'Please select a semester.', subject_credits: 'Credit hours must be 1 to 6.', fee_paid: 'Paid fee cannot be more than the total fee.',
  leave_order: 'Up To Date can not be before the Start Date.',
}

class Problem extends Error { constructor(message, status = 400) { super(message); this.status = status } }
const check = (ok, message, status) => { if (!ok) throw new Problem(message, status) }
const text = (v) => (typeof v === 'string' ? v.trim() : '')
const hex = (v) => createHash('sha256').update(v).digest('hex')

// ---------- database: runs all steps together, or none ----------
async function sql(...steps) {
  const url = env.DATABASE_URL
  const res = await fetch(env.SQL_ENDPOINT ?? `https://${new URL(url).hostname.replace(/^[^.]+\./, 'api.')}/sql`, {
    method: 'POST',
    headers: { 'Neon-Connection-String': url, 'Neon-Raw-Text-Output': 'true', 'Neon-Array-Mode': 'true' },
    body: JSON.stringify({ queries: steps.map(([query, ...params]) => ({ query, params })) }),
  })
  if (res.ok) return (await res.json()).results.at(-1).rows[0]?.[0] ?? null
  const e = res.status === 400 ? await res.json() : { message: `database ${res.status}` }
  if (e.code === '28000') throw new Problem('Please sign in again.', 401)
  if (e.code === 'P0001') throw new Problem(e.message)
  if (e.code?.startsWith('42')) { console.error(e.code, e.message); throw new Problem('You are not allowed to do this.', 403) }
  if (MESSAGES[e.constraint]) throw new Problem(MESSAGES[e.constraint])
  if (e.code?.startsWith('22') || e.code?.startsWith('23')) throw new Problem('Some of the values are not correct.')
  throw new Error(`${e.code ?? ''} ${e.message}`)
}
const as = (token, ...step) => sql(['select app.start($1)', hex(token)], ['set local role sms_user'], step)

// ---------- passwords ----------
const derive = (password, salt) => new Promise((ok, fail) => { scrypt(password.normalize('NFKC'), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 2 ** 26 }, (e, key) => (e ? fail(e) : ok(key))) })
async function hashOf(password) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`
}
async function matches(password, saved) {
  // An unknown email takes the same time as a wrong password
  const [salt, key] = (saved ?? `${'0'.repeat(32)}:${'0'.repeat(64)}`).split(':').map((v) => Buffer.from(v, 'hex'))
  return timingSafeEqual(await derive(password, salt), key) && !!saved
}
const newPassword = (v) => { check(typeof v === 'string' && v.length >= 8 && v.length <= 200, 'The password must be at least 8 characters.'); return hashOf(v) }

// ---------- files (private; opened only with a temporary link) ----------
const enc = (v) => encodeURIComponent(v).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
const mac = (key, v) => createHmac('sha256', key).update(v).digest()
function fileLink(method, key, { at = Date.now() / 1000, lasts = 300, extra = {} } = {}) {
  const url = new URL(env.AWS_ENDPOINT_URL_S3)
  const path = `${url.pathname.replace(/\/$/, '')}/${BUCKET}/${key}`
  const time = `${new Date(Math.floor(at) * 1000).toISOString().replace(/[-:]|\.\d+/g, '')}`
  const day = time.slice(0, 8), scope = `${day}/${env.AWS_REGION}/s3/aws4_request`
  const q = Object.entries({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Content-Sha256': 'UNSIGNED-PAYLOAD', 'X-Amz-Credential': `${env.AWS_ACCESS_KEY_ID}/${scope}`, 'X-Amz-Date': time, 'X-Amz-Expires': String(lasts), 'X-Amz-SignedHeaders': 'host', ...extra,
  }).map(([k, v]) => `${enc(k)}=${enc(v)}`).sort().join('&')
  const wanted = [method, path, q, `host:${url.host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n')
  const key4 = [day, env.AWS_REGION, 's3', 'aws4_request'].reduce(mac, `AWS4${env.AWS_SECRET_ACCESS_KEY}`)
  return `${url.origin}${path}?${q}&X-Amz-Signature=${mac(key4, ['AWS4-HMAC-SHA256', time, scope, hex(wanted)].join('\n')).toString('hex')}`
}
// The link stays the same for one hour, so the browser does not download the same picture again
function openLink(key, name) {
  if (!key) return ''
  const extra = name && !/^image/.test(TYPES[key.split('.').pop()]) ? { 'response-content-disposition': `attachment; filename*=UTF-8''${enc(name)}` } : {}
  return fileLink('GET', key, { at: Math.floor(Date.now() / 1000 / HOUR) * HOUR, lasts: 3 * HOUR, extra })
}
const isPicture = (b) => b.subarray(0, 3).equals(Buffer.from([255, 216, 255])) || b.subarray(1, 4).equals(Buffer.from('PNG')) || b.subarray(0, 4).equals(Buffer.from('GIF8')) || (b.subarray(0, 4).equals(Buffer.from('RIFF')) && b.subarray(8, 12).equals(Buffer.from('WEBP')))
async function keep(file, kind) {
  const type = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : ''
  const photo = kind === 'photo'
  check(TYPES[type] && (!photo || TYPES[type].startsWith('image')), photo ? 'The photo must be a JPG, PNG, WEBP or GIF image.' : 'This file type is not allowed. Allowed: PDF, Word, Excel, PowerPoint, TXT, ZIP and images.')
  check(file.size > 0, 'The file is empty.')
  check(file.size <= (photo ? 2 : 5) * 1024 * 1024, photo ? 'The photo is too large. The maximum size is 2 MB.' : 'The file is too big (maximum 5 MB).')
  const body = Buffer.from(await file.arrayBuffer())
  check(!TYPES[type].startsWith('image') || isPicture(body), 'The selected file is not an image.')
  const key = `${kind}/${randomUUID()}.${type}`
  const res = await fetch(fileLink('PUT', key), { method: 'PUT', body, headers: { 'content-type': TYPES[type] } })
  if (!res.ok) throw new Error(`storage ${res.status} ${(await res.text()).slice(0, 300)}`)
  return key
}
const forget = (keys) => Promise.all(keys.filter(Boolean).map((k) => fetch(fileLink('DELETE', k), { method: 'DELETE' }).catch(() => {})))

// Saves the file first. If the database then refuses, the file is deleted again.
async function withFile(file, kind, save) {
  const key = file ? await keep(file, kind) : null
  try { return await save(key) } catch (e) { if (key) await forget([key]); throw e }
}

const person = (p = {}) => Object.fromEntries(['username', 'email', 'first_name', 'last_name'].filter((k) => k in p).map((k) => [k, text(p[k])]))
const json = JSON.stringify
const ROLES = { hod: 'HOD', teacher: 'Teacher', student: 'Student' }

// ---------- what the site can ask for ----------
const ACTIONS = {
  async login({ email, password, role }, { ip }) {
    const mail = text(email).slice(0, 200)
    const found = JSON.parse(await sql(['select app.find_login($1, $2)', mail, ip]))
    const good = await matches(typeof password === 'string' ? password.slice(0, 200) : '', found?.hash)
    if (!good) {
      await sql(['select app.failed_login($1, $2)', mail, ip])
      throw new Problem('Login failed. Check your username or email, and your password. Capital and small letters must match exactly.')
    }
    // Told only to somebody who knows the right password
    check(found.role === role, `This is a ${ROLES[found.role]} account. Please choose the ${ROLES[found.role]} tab and sign in again.`)
    const token = randomBytes(32).toString('base64url')
    await sql(['select app.open_session($1, $2, $3, $4)', found.id, hex(token), mail, ip])
    return { id: found.id, token, username: found.username, email: found.email }
  },
  async setup({ person: p, password }) { return !!(await sql(['select app.first_admin($1, $2)', json(person(p)), await newPassword(password)])) },
  async logout(_, { token }) { await sql(['select app.close_session($1)', hex(token)]); return true },

  async read({ tables }, { token }) {
    const d = JSON.parse(await as(token, 'select app.read($1, $2)', json(tables ?? {}), HOUR))
    for (const p of d.profiles?.d ?? []) p.photo_url = openLink(p.photo_path)
    for (const m of d.messages?.d ?? []) m.attachment_url = openLink(m.attachment_path, m.attachment_name)
    return d
  },
  // op: the number of this change, so the same change is never saved twice
  insert({ op, table, row }, { token, file }) {
    return withFile(table === 'messages' && file, 'chat', async (key) => {
      const full = table === 'messages' ? { ...row, attachment_path: key ?? '', attachment_name: key ? file.name.slice(-200) : '' } : row
      return JSON.parse(await as(token, 'select app.apply($1, $2, $3, null, null)', op, table, json([full])))
    })
  },
  async update({ op, table, id, patch }, { token }) { return JSON.parse(await as(token, 'select app.apply($1, $2, $3, $4, null)', op, table, json([patch]), id)) },
  async save({ op, table, list, keys }, { token }) { return JSON.parse(await as(token, 'select app.apply($1, $2, $3, null, $4)', op, table, json(list), keys)) },
  async remove({ op, table, id }, { token }) { return JSON.parse(await as(token, 'select app.apply($1, $2, null, $3, null)', op, table, id)) },
  async seen({ from }, { token }) { return as(token, 'select app.seen($1)', from) },

  async addAccount({ person: p, role, password, details }, { token, file }) {
    const hash = await newPassword(password)
    return withFile(file, 'photo', (key) => as(token, 'select app.add_account($1, $2, $3)', json({ ...person(p), role, photo_path: key ?? '' }), hash, json(details ?? {})))
  },
  async editAccount({ id, person: p, password, details, removePhoto }, { token, file }) {
    const hash = password ? await newPassword(password) : null
    const old = await withFile(file, 'photo', (key) => as(token, 'select app.edit_account($1, $2, $3, $4, $5)', id, json({ ...person(p), ...(key || removePhoto ? { photo_path: key ?? '' } : {}) }), hash, details ? json(details) : null, hex(token)))
    await forget(JSON.parse(old))
    return true
  },
  async promote({ course, session, semester, students }, { token }) {
    return JSON.parse(await as(token, 'select app.promote($1, $2, $3, $4)', course, session, semester, students))
  },
  async undoPromotion({ promotion }, { token }) { return JSON.parse(await as(token, 'select app.undo_promotion($1)', promotion)) },
  async removeAccount({ id }, { token }) { await forget(JSON.parse(await as(token, 'select app.remove_account($1)', id))); return true },
}
const OPEN = ['login', 'setup']

async function handle(request) {
  check(Number(request.headers.get('content-length') ?? 0) < 7e6, 'The file is too big (maximum 5 MB).', 413)
  let body, file = null
  if (request.headers.get('content-type')?.startsWith('multipart/')) {
    const form = await request.formData()
    body = JSON.parse(form.get('body'))
    file = form.get('file')
  } else body = JSON.parse(await request.text())
  const { do: name, token } = body
  check(Object.hasOwn(ACTIONS, name), 'Unknown request.')
  check(OPEN.includes(name) || (typeof token === 'string' && token), 'Please sign in again.', 401)
  const ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim().slice(0, 60)
  return ACTIONS[name](body, { token, file: file instanceof File ? file : null, ip })
}

export default {
  async fetch(request) {
    const origin = request.headers.get('origin')
    const allowed = (env.SITES ?? '').split(',').includes(origin)
    const headers = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin', ...(allowed ? { 'access-control-allow-origin': origin, 'access-control-max-age': '86400', 'access-control-allow-headers': 'content-type' } : {}) }
    const send = (data, status = 200) => new Response(json(data), { status, headers })
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (request.method !== 'POST') return send({ ok: true })
    if (!allowed) return send({ error: 'This site is not allowed.' }, 403)
    try {
      return send({ data: await handle(request) })
    } catch (e) {
      if (e instanceof Problem) return send({ error: e.message }, e.status)
      if (e instanceof SyntaxError) return send({ error: 'The request is not correct.' }, 400)
      console.error(e.message)
      return send({ error: 'Something went wrong. Please try again.' }, 500)
    }
  },
}
