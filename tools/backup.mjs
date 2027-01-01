// Saves a copy of all the data in backups/<date and time>. Started by BACKUP.bat.
// The HOD signs in here. The password is not shown and not saved.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { stdin, stdout } from 'node:process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SERVER = process.env.VITE_SERVER || readFileSync(join(root, 'src/lib/server.js'), 'utf8').match(/https:\/\/[^']+/)[0]
const TABLES = ['profiles', 'teachers', 'students', 'courses', 'session_years', 'subjects', 'attendance', 'attendance_reports', 'student_leaves', 'student_results', 'result_rules', 'student_fees', 'student_feedback', 'teacher_feedback', 'announcements', 'messages']

async function ask(body) {
  let res
  try {
    res = await fetch(SERVER, { method: 'POST', headers: { origin: 'http://localhost:5173' }, body: JSON.stringify(body) })
  } catch { throw new Error('No internet connection.') }
  const answer = await res.json()
  if (!res.ok) throw new Error(answer.error)
  return answer.data
}

let hide = false
const input = createInterface({ input: stdin, output: stdout, terminal: stdin.isTTY })
const show = input._writeToOutput?.bind(input)
if (show) input._writeToOutput = (text) => { if (!hide) show(text) }
const lines = input[Symbol.asyncIterator]()
async function question(text, secret) {
  stdout.write(text)
  hide = secret
  const { value } = await lines.next()
  hide = false
  if (secret) stdout.write('\n')
  return value ?? ''
}

// Opens in Excel. A text that starts like a formula gets a ' in front, so Excel does not run it.
const cell = (v) => {
  let t = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`
  return /[",\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t
}
const csv = (rows) => `\ufeff${[Object.keys(rows[0]), ...rows.map(Object.values)].map((r) => r.map(cell).join(',')).join('\r\n')}`

try {
  console.log('\n  BACKUP - Student Management System\n')
  const email = (await question('  HOD email: ', false)).trim()
  const password = await question('  Password (it is not shown while you type): ', true)
  const me = await ask({ do: 'login', email, password, role: 'hod' })
  if (!me) throw new Error('Wrong email or password.')
  const data = await ask({ do: 'read', token: me.token, tables: Object.fromEntries(TABLES.map((t) => [t, ''])) })

  const now = new Date()
  const two = (n) => String(n).padStart(2, '0')
  const name = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}-${two(now.getMinutes())}-${two(now.getSeconds())}`
  const folder = join(root, 'backups', name)
  mkdirSync(join(folder, 'photos'), { recursive: true })
  let photos = 0, missing = 0
  for (const p of data.profiles.d) {
    if (p.photo_url) {
      const file = await fetch(p.photo_url).catch(() => null)
      if (file?.ok) { writeFileSync(join(folder, 'photos', p.photo_path.replaceAll('/', '_')), Buffer.from(await file.arrayBuffer())); photos += 1 } else missing += 1
    }
    delete p.photo_url
  }
  for (const m of data.messages.d) delete m.attachment_url
  const all = Object.fromEntries(TABLES.map((t) => [t, data[t].d]))
  writeFileSync(join(folder, 'all-data.json'), JSON.stringify({ saved_at: now.toISOString(), ...all }, null, 1))
  for (const t of TABLES) if (all[t].length) writeFileSync(join(folder, `${t}.csv`), csv(all[t]))
  await ask({ do: 'logout', token: me.token }).catch(() => {})
  console.log(`\n  DONE. Saved ${all.students.length} students, ${all.teachers.length} teachers, ${all.attendance.length} attendance days, ${all.student_fees.length} fees and ${photos} photos.`)
  if (missing) console.log(`  ${missing} photos could not be saved.`)
  console.log(`  Folder: backups\\${name}\n`)
} catch (e) {
  console.log(`\n  NOT SAVED. ${e.message}\n`)
  process.exitCode = 1
}
input.close()
