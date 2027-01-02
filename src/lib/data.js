// Every page reads and saves through this file. server.js talks to the database.
import { showLong, showShort } from './format.js'
import {
  GRADUATED, LEFT, allSemesters, bySemester, check, checkAttachment, checkPhoto, classesNeeded, cleanRules, evaluate, gpa, gradePoints, inClass, isDate, level,
  marker, nextSemester, percent, readSemester, round, rulesOf, semesterNo, tally, today, validMarks,
} from './rules.js'
import * as server from './server.js'

// The signed-in person. Set by auth.jsx.
let me = null
export const setMe = (user) => { me = user }

async function get(...tables) {
  const lists = await Promise.all(tables.map((t) => server.rows(t)))
  return Object.fromEntries(tables.map((t, i) => [t, lists[i]]))
}
// Runs a change, then tells the top bar and menu to refresh their numbers
async function change(name, ...args) {
  const result = await server[name](...args)
  window.dispatchEvent(new Event('sms-changed'))
  return result
}

const index = (list, key = 'id') => new Map(list.map((r) => [r[key], r]))
const full = (p) => (p ? `${p.first_name} ${p.last_name}`.trim() : '')
const byName = (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase())
// A record written without internet has a number below 0 until it is sent. It is the newest one.
const place = (m) => (m ? (m.id < 0 ? 1e12 - m.id : m.id) : 0)
const newest = (a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : b.id - a.id)
const clean = (v) => (v ?? '').trim()
const sessionName = (s) => (s ? `${s.start_date.slice(0, 4)} - ${s.end_date.slice(0, 4)}` : '')
const sessionLong = (s) => `${showLong(s.start_date)} to ${showLong(s.end_date)}`

function joinStudents({ students, profiles, courses, session_years }) {
  const p = index(profiles), c = index(courses), s = index(session_years)
  return students.map((x) => {
    const who = p.get(x.profile_id)
    return { ...who, ...x, user_no: who.user_no, name: full(who), course: c.get(x.course_id)?.name ?? '', session: sessionName(s.get(x.session_id)) }
  }).sort((a, b) => a.user_no - b.user_no)
}
const STUDENT_TABLES = ['students', 'profiles', 'courses', 'session_years']
const asStudent = async () => {
  const list = joinStudents(await get(...STUDENT_TABLES))
  return list.find((x) => x.profile_id === me.id)
}

// ---------- sign in ----------
export async function login(email, password, role) {
  const id = await server.login(email, password, role)
  return id && getProfile(id)
}
export async function createFirstAdmin(v) {
  const p = { username: clean(v.username), email: clean(v.email), first_name: clean(v.first_name), last_name: clean(v.last_name) }
  check(Object.values(p).every(Boolean), 'Please fill in all the fields.')
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email), 'Please enter a valid email address.')
  check((v.password ?? '').length >= 8, 'The password must be at least 8 characters.')
  check(v.password === v.again, 'The two passwords are not the same.')
  return server.firstAdmin(p, v.password)
}
export async function getProfile(id) {
  const found = (await get('profiles')).profiles.find((p) => p.id === id)
  return found && { ...found, name: full(found) }
}

// ---------- numbers in the menu and top bar ----------
export async function getCounts() {
  const d = await get('messages', ...(me.role === 'hod' ? ['student_leaves', 'student_feedback', 'teacher_feedback'] : ['announcements', 'announcement_reads']))
  const messages = d.messages.filter((m) => m.receiver_id === me.id && !m.is_read).length
  if (me.role === 'hod') {
    return {
      messages,
      leave: d.student_leaves.filter((l) => l.status === 0).length,
      studentFeedback: d.student_feedback.filter((f) => !f.reply).length,
      teacherFeedback: d.teacher_feedback.filter((f) => !f.reply).length,
    }
  }
  const seen = new Set(d.announcement_reads.filter((r) => r.user_id === me.id).map((r) => r.announcement_id))
  return { messages, announcements: d.announcements.filter((a) => !seen.has(a.id)).length }
}

// ---------- home pages ----------
export async function getHodHome() {
  const d = await get(...STUDENT_TABLES, 'teachers', 'subjects', 'student_leaves', 'announcements')
  const people = index(joinStudents(d))
  return {
    students: d.students.length, teachers: d.teachers.length, courses: d.courses.length, subjects: d.subjects.length,
    pendingLeaves: d.student_leaves.filter((l) => l.status === 0).length,
    byCourse: d.courses.map((c) => ({ ...c, count: d.students.filter((s) => s.course_id === c.id).length })),
    announcements: d.announcements.sort(newest).slice(0, 2),
    leaves: d.student_leaves.sort(newest).slice(0, 5).map((l) => ({ ...l, name: people.get(l.student_id)?.name ?? '' })),
  }
}

export async function getTeacherHome() {
  const d = await get(...STUDENT_TABLES, 'subjects', 'attendance', 'attendance_reports', 'student_results')
  const mine = d.subjects.filter((s) => s.teacher_id === me.id)
  const subjectIds = new Set(mine.map((s) => s.id))
  const everyone = joinStudents(d)
  const score = new Map()
  for (const r of d.attendance_reports) {
    if (!score.has(r.student_id)) score.set(r.student_id, [0, 0])
    score.get(r.student_id)[r.present ? 0 : 1] += 1
  }
  const totals = new Map()
  for (const r of d.student_results) if (subjectIds.has(r.subject_id)) totals.set(r.student_id, (totals.get(r.student_id) ?? 0) + r.assignment_marks + r.exam_marks)
  const people = index(everyone)
  return {
    subjects: mine.map((s) => ({ ...s, days: d.attendance.filter((a) => a.subject_id === s.id).length })),
    students: everyone.filter((s) => mine.some((b) => inClass(s, b))).map((s) => ({ id: s.id, name: s.name, present: score.get(s.id)?.[0] ?? 0, absent: score.get(s.id)?.[1] ?? 0 })),
    top: [...totals].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, total]) => ({ id, name: people.get(id)?.name ?? '', total: Math.round(total * 10) / 10 })),
  }
}

export async function getStudentHome() {
  const student = await asStudent()
  const d = await get('subjects', 'attendance', 'attendance_reports', 'student_leaves', 'student_fees')
  const subjects = d.subjects.filter((s) => inClass(student, s))
  const leaves = d.student_leaves.filter((l) => l.student_id === student.id)
  const { mark } = marker(d.attendance_reports.filter((r) => r.student_id === student.id), leaves)
  let leaveClasses = 0
  const list = subjects.map((s) => {
    const cells = d.attendance.filter((a) => a.subject_id === s.id && a.session_id === student.session_id).map((a) => mark(a, student.id))
    const n = tally(cells)
    leaveClasses += n.leave
    return { id: s.id, name: s.name, present: n.present, absent: n.absent }
  })
  return {
    semester: student.semester, course: student.course, session: student.session, leaveClasses, subjects: list,
    fee: latestFee(d.student_fees.filter((f) => f.student_id === student.id)),
    approvedLeaves: leaves.filter((l) => l.status === 1).length,
  }
}

// ---------- courses ----------
export const getCourses = async () => (await get('courses')).courses
export const getCourse = async (id) => (await getCourses()).find((c) => c.id === id)
export async function saveCourse(id, { name }) {
  const row = { name: clean(name) }
  check(row.name, 'Please enter course name.')
  check(row.name.length <= 255, 'The course name is too long.')
  check(!(await getCourses()).some((c) => c.id !== id && c.name.toLowerCase() === row.name.toLowerCase()), 'Course already exists.')
  return id ? change('update', 'courses', id, row) : change('insert', 'courses', row)
}
export const deleteCourse = (id) => change('remove', 'courses', id)

// ---------- sessions ----------
export const getSessions = async () => (await get('session_years')).session_years.map((s) => ({ ...s, name: sessionName(s), long: sessionLong(s) }))
export const getSession = async (id) => (await getSessions()).find((s) => s.id === id)
export async function saveSession(id, { start_date, end_date }) {
  check(start_date && end_date, 'Please enter both the start date and the end date.')
  check(isDate(start_date) && isDate(end_date), 'Please enter valid dates.')
  check(end_date > start_date, 'The end date must be after the start date.')
  check(!(await getSessions()).some((s) => s.id !== id && s.start_date === start_date && s.end_date === end_date), 'This session already exists.')
  return id ? change('update', 'session_years', id, { start_date, end_date }) : change('insert', 'session_years', { start_date, end_date })
}
export async function deleteSession(id) {
  const n = (await get('students')).students.filter((s) => s.session_id === id).length
  check(!n, `This session still has ${n} student${n === 1 ? '' : 's'}, so it cannot be deleted. Move or delete those students first.`)
  return change('remove', 'session_years', id)
}

// ---------- subjects ----------
export async function getSubjects() {
  const d = await get('subjects', 'courses', 'profiles')
  const c = index(d.courses), p = index(d.profiles)
  return d.subjects.map((s) => ({ ...s, course: c.get(s.course_id)?.name ?? '', teacher: full(p.get(s.teacher_id)) }))
}
export async function getSubjectForm(id) {
  const d = await get('subjects', 'courses', 'profiles', 'students', 'student_fees')
  return {
    subject: d.subjects.find((s) => s.id === id), courses: d.courses,
    teachers: d.profiles.filter((p) => p.role === 'teacher').map((p) => ({ id: p.id, name: full(p) })),
    semesters: allSemesters(d.students, d.subjects, d.student_fees),
  }
}
export async function saveSubject(id, v) {
  const d = await getSubjectForm(id)
  const row = { name: clean(v.name), course_id: Number(v.course_id), teacher_id: v.teacher_id, credit_hours: Number(v.credit_hours) }
  check(row.name, 'Subject name is required.')
  check(row.name.length <= 255, 'Subject name is too long.')
  check(d.courses.some((c) => c.id === row.course_id), 'Please select a valid course.')
  check(d.teachers.some((t) => t.id === row.teacher_id), 'Please select a valid teacher.')
  check(Number.isInteger(row.credit_hours) && row.credit_hours >= 1 && row.credit_hours <= 6, 'Credit hours must be 1 to 6.')
  row.semester = readSemester(v, d.semesters, true)
  check(!(await getSubjects()).some((s) => s.id !== id && s.name.toLowerCase() === row.name.toLowerCase() && s.course_id === row.course_id && s.semester === row.semester), 'This subject already exists for the same course and semester.')
  return id ? change('update', 'subjects', id, row) : change('insert', 'subjects', row)
}
export const deleteSubject = (id) => change('remove', 'subjects', id)

// ---------- accounts (teachers, students, own profile) ----------
function checkAccount(v, isNew, max = 150) {
  const p = { username: clean(v.username), email: clean(v.email), first_name: clean(v.first_name), last_name: clean(v.last_name) }
  check(Object.values(p).every(Boolean) && clean(v.address), 'Please fill in all the fields.')
  check(Object.values(p).every((t) => t.length <= max), `Names, username and email can have up to ${max} letters.`)
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email), 'Please enter a valid email address.')
  if (isNew) check((v.password ?? '').length >= 8, 'The password must be at least 8 characters.')
  else checkNewPassword(v.password)
  checkPhoto(v.photo)
  return { ...p, password: v.password || '', photo: v.photo ?? null, removePhoto: !!v.removePhoto }
}
const checkNewPassword = (password) => check(!password || password.length >= 8, 'The new password must be at least 8 characters.')

export async function isTaken(field, value, exceptId) {
  const text = value.trim().toLowerCase()
  return (await get('profiles')).profiles.some((p) => p.id !== exceptId && p[field].toLowerCase() === text)
}

export async function getTeachers() {
  const d = await get('profiles', 'teachers')
  const t = index(d.teachers, 'profile_id')
  return d.profiles.filter((p) => p.role === 'teacher').map((p) => ({ ...p, name: full(p), address: t.get(p.id)?.address ?? '' }))
}
export const getTeacher = async (id) => (await getTeachers()).find((t) => t.id === id)
export async function saveTeacher(id, v) {
  const { removePhoto, ...account } = checkAccount(v, !id)
  const details = { address: clean(v.address) }
  return id ? change('editAccount', id, { ...account, removePhoto }, details) : change('addAccount', { ...account, role: 'teacher' }, details)
}

export async function getStudents() {
  const d = await get(...STUDENT_TABLES, 'subjects', 'student_fees')
  return { students: joinStudents(d), courses: d.courses, semesters: [...allSemesters(d.students, d.subjects, d.student_fees), GRADUATED, LEFT] }
}
export async function getStudentForm(id) {
  const d = await getStudents()
  return { ...d, student: d.students.find((s) => s.profile_id === id), sessions: await getSessions() }
}
export async function saveStudent(id, v) {
  const d = await getStudentForm(id)
  const { removePhoto, ...account } = checkAccount(v, !id, 50)
  const details = { gender: v.gender, address: clean(v.address), course_id: Number(v.course_id), session_id: Number(v.session_id) }
  check(details.address.length <= 50, 'The address can have up to 50 letters.')
  check(['Male', 'Female'].includes(details.gender), 'Please select a valid gender.')
  check(d.courses.some((c) => c.id === details.course_id) && d.sessions.some((s) => s.id === details.session_id), 'Please select a valid course and session year.')
  details.semester = readSemester(v, d.semesters, true)
  return id ? change('editAccount', id, { ...account, removePhoto }, details) : change('addAccount', { ...account, role: 'student' }, details)
}
export const deleteAccount = (id) => change('removeAccount', id)

// ---------- Promote Students ----------
export async function getPromote() {
  const d = await get(...STUDENT_TABLES, 'subjects', 'student_results', 'result_rules', 'semester_changes')
  const everyone = joinStudents(d).sort(byName)
  const people = index(everyone), results = resultsBy(d)
  // What one student did in the subjects of the semester
  const progress = (s) => {
    const mine = results.get(s.id) ?? []
    const subjects = d.subjects.filter((b) => inClass(s, b))
    return { subjects: subjects.length, failed: mine.filter((r) => !r.passed && subjects.some((b) => b.id === r.subject_id)).map((r) => r.subject), missing: subjects.filter((b) => !mine.some((r) => r.subject_id === b.id)).map((b) => b.name) }
  }
  // The newest promotions. Only students who are still in the new semester can go back.
  const actions = new Map()
  for (const c of d.semester_changes) {
    const s = people.get(c.student_id)
    if (!c.promotion || s?.semester !== c.to_semester) continue
    if (!actions.has(c.promotion)) actions.set(c.promotion, { id: c.promotion, at: c.changed_at, from: c.from_semester, to: c.to_semester, course: s.course, session: s.session, names: [] })
    actions.get(c.promotion).names.push(s.name)
  }
  return {
    students: everyone.filter((s) => s.course_id && nextSemester(s.semester)).map((s) => ({ ...s, ...progress(s) })), courses: d.courses, sessions: await getSessions(),
    actions: [...actions.values()].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 5),
  }
}
export const undoPromotion = (id) => change('undoPromotion', id)
export const promoteStudents = ({ course, session, semester }, ids) => change('promote', { course, session, semester, students: ids })

export async function getMyProfile() {
  if (me.role === 'student') return asStudent()
  if (me.role === 'teacher') return getTeacher(me.id)
  return getProfile(me.id)
}
export async function saveMyProfile(v) {
  const p = { first_name: clean(v.first_name), last_name: clean(v.last_name) }
  check(p.first_name && p.last_name, 'First name and last name are required.')
  check(p.first_name.length <= 150 && p.last_name.length <= 150, 'The name is too long.')
  checkNewPassword(v.password)
  checkPhoto(v.photo)
  return change('editAccount', me.id, { ...p, password: v.password || '', photo: v.photo ?? null, removePhoto: !!v.removePhoto }, me.role === 'hod' ? null : { address: clean(v.address) })
}

// ---------- fees ----------
// The newest semester first, and in it the semester fee first
const feeOrder = (a, b) => semesterNo(b.semester) - semesterNo(a.semester) || (b.fee_type === 'Semester') - (a.fee_type === 'Semester') || place(b) - place(a)
const latestFee = (fees) => [...fees].sort(feeOrder)[0] ?? null

export async function getFees() {
  const d = await get(...STUDENT_TABLES, 'subjects', 'student_fees')
  const students = joinStudents(d)
    .sort((a, b) => a.first_name.trim().toLowerCase().localeCompare(b.first_name.trim().toLowerCase()))
    .map((student) => ({ student, fees: d.student_fees.filter((f) => f.student_id === student.id).sort(feeOrder) }))
  return { students, courses: d.courses, semesters: allSemesters(d.students, d.subjects, d.student_fees) }
}
export async function getFeeHistory(studentId) {
  const d = await get(...STUDENT_TABLES, 'student_fees')
  return { student: joinStudents(d).find((s) => s.id === studentId), fees: d.student_fees.filter((f) => f.student_id === studentId).sort(feeOrder) }
}
export const getMyFees = async () => (await getFeeHistory((await asStudent()).id)).fees
export async function getFeeForm({ feeId, studentId }) {
  const d = await get(...STUDENT_TABLES, 'subjects', 'student_fees')
  const fee = d.student_fees.find((f) => f.id === feeId)
  return { fee, student: joinStudents(d).find((s) => s.id === (fee?.student_id ?? studentId)), semesters: allSemesters(d.students, d.subjects, d.student_fees) }
}
export async function saveFee(id, studentId, v) {
  const d = await get('students', 'subjects', 'student_fees')
  const number = (t) => (/^\s*-?\d+(\.\d+)?\s*$/.test(String(t)) ? Number(t) : NaN)
  const row = {
    student_id: studentId, fee_type: v.fee_type, semester: readSemester(v, allSemesters(d.students, d.subjects, d.student_fees), true),
    total_fee: number(v.total_fee), paid_fee: number(v.paid_fee),
    due_date: v.due_date || null, paid_date: v.paid_date || null, updated_at: new Date().toISOString(),
  }
  check(Number.isFinite(row.total_fee) && Number.isFinite(row.paid_fee), 'Fee amounts must be numbers.')
  check([row.due_date, row.paid_date].every((t) => !t || isDate(t)), 'Please enter valid dates.')
  check(row.total_fee >= 0 && row.paid_fee >= 0, 'Fee amounts cannot be negative.')
  check(row.total_fee < 1e8, 'The fee amount is too large.')
  check(row.paid_fee <= row.total_fee, 'Paid fee cannot be more than the total fee.')
  check(!d.student_fees.some((f) => f.id !== id && f.student_id === studentId && f.fee_type === row.fee_type && f.semester.toLowerCase() === row.semester.toLowerCase()),
    id ? `Another fee of this type already exists for ${row.semester}.` : `This fee already exists for ${row.semester}. Edit it from the fee history.`)
  return id ? change('update', 'student_fees', id, row) : change('insert', 'student_fees', row)
}
// The same fee for many students. A student who already has it is not listed for saving.
export async function getBulkFee() {
  const d = await get(...STUDENT_TABLES, 'student_fees')
  return { students: joinStudents(d).sort(byName).filter((s) => s.course_id && semesterNo(s.semester) > 0 && semesterNo(s.semester) < 1000), fees: d.student_fees, courses: d.courses, sessions: await getSessions() }
}
export async function saveBulkFee({ semester, fee_type, total_fee, due_date }, ids) {
  const total = /^\s*\d+(\.\d+)?\s*$/.test(String(total_fee)) ? Number(total_fee) : NaN
  check(Number.isFinite(total) && total > 0, 'Please enter the total fee.')
  check(total < 1e8, 'The fee amount is too large.')
  check(!due_date || isDate(due_date), 'Please enter valid dates.')
  check(ids.length, 'Please select at least one student.')
  return change('addFees', ids.map((student_id) => ({ student_id, semester, fee_type, total_fee: total, paid_fee: 0, due_date: due_date || null })))
}
export const deleteFee = (id) => change('remove', 'student_fees', id)

// ---------- leave ----------
export async function getLeaves() {
  const d = await get(...STUDENT_TABLES, 'student_leaves')
  const people = index(joinStudents(d))
  return d.student_leaves.sort(newest).map((l) => ({ ...l, student: people.get(l.student_id) }))
}
export const decideLeave = (id, status) => change('update', 'student_leaves', id, { status })

export async function getMyLeaves() {
  const { id } = await asStudent()
  return (await get('student_leaves')).student_leaves.filter((l) => l.student_id === id)
}
export async function applyLeave(v) {
  const reason = clean(v.reason)
  check(isDate(v.start_date), 'Please choose the Start Date.')
  check(!v.end_date || isDate(v.end_date), 'Please enter valid dates.')
  check(!v.end_date || v.end_date >= v.start_date, 'Up To Date can not be before the Start Date.')
  check(reason, 'Please write the reason.')
  return change('insert', 'student_leaves', { student_id: (await asStudent()).id, start_date: v.start_date, end_date: v.end_date || null, reason, status: 0, created_at: new Date().toISOString() })
}
export async function cancelLeave(id) {
  check((await getMyLeaves()).some((l) => l.id === id && l.status === 0), 'Only your own pending leave requests can be cancelled.')
  return change('remove', 'student_leaves', id)
}

// ---------- feedback ----------
const FEEDBACK = { student: 'student_feedback', teacher: 'teacher_feedback' }
export async function getFeedback(from) {
  const d = await get(...STUDENT_TABLES, FEEDBACK[from])
  if (from === 'teacher') {
    const p = index(d.profiles)
    return d.teacher_feedback.map((f) => { const t = p.get(f.teacher_id); return { ...f, person: { ...t, name: full(t) }, sub: `ID ${t.user_no}` } })
  }
  const people = index(joinStudents(d))
  return d.student_feedback.map((f) => { const s = people.get(f.student_id); return { ...f, person: s, sub: s.session } })
}
export async function replyFeedback(from, id, text) {
  const reply = clean(text)
  check(reply, 'Please write a reply first.')
  check(reply.length <= 2000, 'The reply is too long (maximum 2000 characters).')
  return change('update', FEEDBACK[from], id, { reply })
}
export async function getMyFeedback() {
  const key = me.role === 'student' ? ['student_id', (await asStudent()).id] : ['teacher_id', me.id]
  return (await get(FEEDBACK[me.role]))[FEEDBACK[me.role]].filter((f) => f[key[0]] === key[1])
}
export async function sendFeedback(text) {
  const feedback = clean(text)
  check(feedback, 'Please write a message first.')
  check(feedback.length <= 2000, 'The message is too long (maximum 2000 characters).')
  const who = me.role === 'student' ? { student_id: (await asStudent()).id } : { teacher_id: me.id }
  return change('insert', FEEDBACK[me.role], { ...who, feedback, reply: '', created_at: new Date().toISOString() })
}

// ---------- announcements ----------
export const getAnnouncements = async () => (await get('announcements')).announcements.sort(newest)
export async function saveAnnouncement(id, v) {
  const row = { title: clean(v.title), message: clean(v.message) }
  check(row.title && row.message, 'Please write both a title and a message.')
  check(row.title.length <= 255 && row.message.length <= 2000, 'The title or message is too long.')
  return id ? change('update', 'announcements', id, row) : change('insert', 'announcements', { ...row, created_at: new Date().toISOString() })
}
export const deleteAnnouncement = (id) => change('remove', 'announcements', id)
// Opening the page marks everything as read, but the new ones are still labelled once
let opening = null
export function openAnnouncements() {
  // Two calls right after each other give the same answer, so the labels stay
  if (!opening) {
    opening = readAnnouncements()
    setTimeout(() => { opening = null }, 1000)
  }
  return opening
}
async function readAnnouncements() {
  const d = await get('announcements', 'announcement_reads')
  const seen = new Set(d.announcement_reads.filter((r) => r.user_id === me.id).map((r) => r.announcement_id))
  const list = d.announcements.sort(newest).map((a) => ({ ...a, isNew: !seen.has(a.id) }))
  const fresh = list.filter((a) => a.isNew).map((a) => ({ user_id: me.id, announcement_id: a.id }))
  if (fresh.length) await change('save', 'announcement_reads', fresh, ['user_id', 'announcement_id'])
  return list
}

// ---------- attendance ----------
// Subjects and sessions for the drop-downs. A teacher gets only their own subjects.
// now: sessions that have students in the course and semester of the subject.
// all: also the sessions that have old attendance or marks of this subject.
export async function getClassChoices() {
  const d = await get('students', 'attendance', 'student_results')
  const subjects = (await getSubjects()).filter((s) => me.role !== 'teacher' || s.teacher_id === me.id)
  const session = new Map(d.students.map((s) => [s.id, s.session_id]))
  return {
    sessions: await getSessions(),
    semesters: [...new Set(subjects.map((s) => s.semester).filter(Boolean))].sort(bySemester),
    subjects: subjects.map((b) => {
      const now = new Set(d.students.filter((s) => inClass(s, b)).map((s) => s.session_id))
      const old = [...d.attendance.filter((a) => a.subject_id === b.id).map((a) => a.session_id), ...d.student_results.filter((r) => r.subject_id === b.id).map((r) => session.get(r.student_id))]
      return { ...b, now: [...now], all: [...new Set([...now, ...old])] }
    }),
  }
}
// Keeps the chosen semester, subject and session together. past: old sessions can be chosen too.
export function fitClass({ subjects, sessions }, pick, past) {
  const key = past ? 'all' : 'now'
  const list = subjects.filter((s) => !pick.semester || s.semester === pick.semester)
  const subject = list.find((s) => s.id === pick.subject) ?? list.find((s) => s[key].length) ?? list[0]
  const open = sessions.filter((s) => subject?.[key].includes(s.id))
  const session = open.find((s) => s.id === pick.session) ?? open[0]
  return { pick: { ...pick, subject: subject?.id, session: session?.id }, subject, subjects: list, sessions: open }
}
const ownSubject = (list, id) => {
  const subject = list.find((s) => s.id === id)
  check(subject && (me.role !== 'teacher' || subject.teacher_id === me.id), 'Invalid subject or session.')
  return subject
}
async function getClass(subjectId, sessionId) {
  const d = await get(...STUDENT_TABLES, 'subjects', 'attendance', 'attendance_reports', 'student_leaves')
  const subject = ownSubject(d.subjects, subjectId)
  const everyone = joinStudents(d)
  const students = everyone.filter((s) => inClass(s, subject) && s.session_id === sessionId)
  const held = d.attendance.filter((a) => a.subject_id === subjectId && a.session_id === sessionId).sort((a, b) => (a.date < b.date ? -1 : 1))
  // Students who have marks on these days, also when they are in another semester now
  const withMarks = (days) => {
    const ids = new Set(days.map((a) => a.id)), known = new Set(students.map((s) => s.id))
    const marked = new Set(d.attendance_reports.filter((r) => ids.has(r.attendance_id)).map((r) => r.student_id))
    return [...students, ...everyone.filter((s) => marked.has(s.id) && !known.has(s.id))]
  }
  return { d, subject, everyone, students, held, withMarks, ...marker(d.attendance_reports, d.student_leaves) }
}
// A student who left the class is counted only up to the last day with a saved mark
const upToLastMark = (list, markOf) => list.slice(0, list.findLastIndex((x) => 'PA'.includes(markOf(x))) + 1)
const counted = (student, subject, cells) => (inClass(student, subject) ? cells : upToLastMark(cells, (m) => m))

export const getHeldDates = async (subjectId, sessionId) => (await getClass(subjectId, sessionId)).held.map((a) => a.date)

// One day of one class. mark: P, A, L or - for each student.
export async function getClassDay(subjectId, sessionId, date) {
  const c = await getClass(subjectId, sessionId)
  const taken = c.held.find((a) => a.date === date)
  const at = taken ?? { id: null, date }
  // A student who moved to another semester or course later still shows on the days that were saved
  const list = taken ? c.withMarks([taken]) : c.students
  return { taken: !!taken, students: list.map((s) => ({ id: s.id, no: s.user_no, name: s.name, mark: c.mark(at, s.id) })) }
}

export const FUTURE = 'Attendance cannot be taken for a future date.'
export async function deleteClassDay(subjectId, sessionId, date) {
  const day = (await getClass(subjectId, sessionId)).held.find((a) => a.date === date)
  check(me.role === 'teacher' && day, 'This attendance no longer exists.')
  return change('remove', 'attendance', day.id)
}
export async function saveClassDay(subjectId, sessionId, date, marks) {
  check(isDate(date), 'Please pick a date first.')
  check(date <= today(), FUTURE)
  const c = await getClass(subjectId, sessionId)
  check(me.role === 'teacher', 'Only the teacher of this subject can save attendance.')
  check(c.students.length || c.held.some((a) => a.date === date), 'This session has no students in the semester of this subject.')
  let day = c.held.find((a) => a.date === date)
  const allowed = new Set([...c.students.map((s) => s.id), ...c.d.attendance_reports.filter((r) => r.attendance_id === day?.id).map((r) => r.student_id)])
  const list = marks.filter((m) => allowed.has(m.student_id) && !(c.onLeave(m.student_id, date) && c.mark(day ?? { id: null, date }, m.student_id) === 'L'))
  check(list.length, 'Every student is on leave for this date. Nothing to save.')
  day ??= await change('insert', 'attendance', { subject_id: subjectId, session_id: sessionId, date })
  return change('save', 'attendance_reports', list.map((m) => ({ attendance_id: day.id, student_id: m.student_id, present: m.present })), ['attendance_id', 'student_id'])
}

export async function getMonth(subjectId, sessionId, month) {
  const c = await getClass(subjectId, sessionId)
  const held = c.held.filter((a) => a.date.startsWith(month))
  const students = c.withMarks(held).map((s) => {
    const cells = held.map((a) => c.mark(a, s.id))
    return { id: s.id, name: s.name, cells, ...tally(counted(s, c.subject, cells)) }
  }).sort(byName)
  return {
    held: held.length, dates: held.map((a) => a.date.slice(8)), students,
    average: students.length ? round(students.reduce((n, s) => n + s.percent, 0) / students.length) : 0,
    below: students.filter((s) => s.percent < 75).length,
  }
}

// Students that can be picked in the Student Report search
export async function getReportStudents() {
  // The database gives a teacher only the students of their own classes, now and before
  const list = joinStudents(await get(...STUDENT_TABLES))
  return me.role === 'teacher' ? list.sort(byName) : list
}

async function subjectReports(student, subjects) {
  const d = await get('attendance', 'attendance_reports', 'student_leaves', 'profiles')
  const { mark } = marker(d.attendance_reports.filter((r) => r.student_id === student.id), d.student_leaves.filter((l) => l.student_id === student.id))
  const people = index(d.profiles)
  const marked = new Set(d.attendance_reports.filter((r) => r.student_id === student.id).map((r) => r.attendance_id))
  const rows = subjects.map((s) => {
    // The class of today, and also old classes of a student who changed semester, course or session
    const own = d.attendance.filter((a) => a.subject_id === s.id)
    const sessions = new Set(own.filter((a) => marked.has(a.id)).map((a) => a.session_id))
    if (inClass(student, s)) sessions.add(student.session_id)
    const days = [...sessions].flatMap((session) => {
      const held = own.filter((a) => a.session_id === session).sort((a, b) => (a.date < b.date ? -1 : 1)).map((a) => ({ date: a.date, short: showShort(a.date), mark: mark(a, student.id) }))
      return session === student.session_id ? held.slice(0, counted(student, s, held.map((x) => x.mark)).length) : upToLastMark(held, (x) => x.mark)
    }).sort((a, b) => (a.date < b.date ? -1 : 1))
    const n = tally(days.map((x) => x.mark))
    return { id: s.id, name: s.name, semester: s.semester, teacher: full(people.get(s.teacher_id)), days, ...n, need: classesNeeded(n), level: level(n.percent) }
  }).filter((r) => r.held || inClass(student, subjects.find((s) => s.id === r.id))).sort((a, b) => bySemester(b.semester, a.semester))
  return { student, ...sumUp(rows) }
}
export function sumUp(subjects) {
  const sum = (key) => subjects.reduce((n, r) => n + r[key], 0)
  const totals = { held: sum('held'), present: sum('present'), absent: sum('absent'), leave: sum('leave') }
  const overall = percent(totals.present + totals.leave, totals.held)
  return { subjects, totals, overall, level: level(overall) }
}
// The subjects of the student's semester, and the subjects of older semesters that have attendance
export async function getStudentReport(studentId, semester) {
  const d = await get(...STUDENT_TABLES, 'subjects')
  const student = joinStudents(d).find((s) => s.id === studentId)
  check(student, 'Student not found.')
  const subjects = d.subjects.filter((s) => me.role !== 'teacher' || s.teacher_id === me.id)
  const report = await subjectReports(student, subjects)
  check(report.subjects.length || me.role !== 'teacher', "You don't teach any subject in this student's semester.")
  if (!semester) return report
  const found = report.subjects.filter((s) => s.semester === semester)
  check(found.length, `This student has no attendance in ${semester}.`)
  return { student, ...sumUp(found) }
}
export async function getMyAttendance() {
  const student = await asStudent()
  const { subjects } = await get('subjects')
  return subjectReports(student, subjects)
}

// ---------- results ----------
export async function getResults(subjectId, sessionId) {
  const c = await getClass(subjectId, sessionId)
  const d = await get('student_results', 'result_rules')
  const saved = index(d.student_results.filter((r) => r.subject_id === subjectId), 'student_id')
  return {
    subject: c.subject, rules: rulesOf(d.result_rules, subjectId),
    // now: in this class today. The others have only old marks, which stay in View Results.
    students: c.everyone.filter((s) => s.session_id === sessionId && (inClass(s, c.subject) || saved.has(s.id))).sort(byName).map((s) => {
      const n = tally(counted(s, c.subject, c.held.map((a) => c.mark(a, s.id))))
      const r = saved.get(s.id)
      return { now: inClass(s, c.subject), id: s.id, no: s.user_no, name: s.name, username: s.username, attendance: n.held ? n.percent : null, assignment: r?.assignment_marks ?? null, exam: r?.exam_marks ?? null }
    }),
  }
}
export async function saveResults(subjectId, items) {
  const d = await get('subjects', 'students', 'result_rules', 'student_results')
  const subject = ownSubject(d.subjects, subjectId)
  const rules = rulesOf(d.result_rules, subjectId)
  // New marks only for the class of today. Old marks can still be corrected.
  const mine = new Set([...d.students.filter((s) => inClass(s, subject)).map((s) => s.id), ...d.student_results.filter((r) => r.subject_id === subjectId).map((r) => r.student_id)])
  const good = items.filter((i) => mine.has(i.id) && validMarks(i.assignment, i.exam, rules))
  if (good.length) await change('save', 'student_results', good.map((i) => ({ student_id: i.id, subject_id: subjectId, assignment_marks: i.assignment, exam_marks: i.exam })), ['student_id', 'subject_id'])
  return { saved: good.map((i) => i.id), failed: items.length - good.length }
}
export async function saveRules(subjectId, rules) {
  ownSubject((await get('subjects')).subjects, subjectId)
  const row = cleanRules(rules)
  await change('save', 'result_rules', [{ subject_id: subjectId, ...row }], ['subject_id'])
  return { ...row, saved: true }
}
// Every result with its grade: student -> list
function resultsBy({ student_results, subjects, result_rules }) {
  const known = index(subjects), all = new Map()
  for (const r of student_results) {
    const rules = rulesOf(result_rules, r.subject_id), subject = known.get(r.subject_id)
    const done = evaluate(r.assignment_marks, r.exam_marks, rules)
    if (!all.has(r.student_id)) all.set(r.student_id, [])
    all.get(r.student_id).push({ ...r, subject: subject?.name ?? '', semester: subject?.semester ?? '', credit_hours: subject?.credit_hours ?? 3, rules, ...done, points: gradePoints(done) })
  }
  return all
}
// Results of one student, with the GPA of each semester and the CGPA of all
export async function getMyResults(studentId) {
  const d = await get(...STUDENT_TABLES, 'student_results', 'subjects', 'result_rules')
  const student = joinStudents(d).find((s) => (studentId ? s.id === studentId : s.profile_id === me.id))
  check(student, 'Student not found.')
  const rows = (resultsBy(d).get(student.id) ?? []).sort((a, b) => bySemester(b.semester, a.semester))
  const semesters = [...new Set(rows.map((r) => r.semester))].map((name) => {
    const mine = rows.filter((r) => r.semester === name)
    // With missing marks the GPA is not final
    const courses = new Set(mine.map((r) => d.subjects.find((b) => b.id === r.subject_id)?.course_id))
    const all = d.subjects.filter((b) => b.semester === name && courses.has(b.course_id)).length
    return { name, gpa: gpa(mine), done: mine.length, all }
  })
  return { student, rows, semesters, cgpa: gpa(rows) }
}

// ---------- messages ----------
export async function getPeople() {
  const d = await get('profiles', 'messages')
  const last = new Map(), unread = new Map()
  for (const m of d.messages) {
    const other = m.sender_id === me.id ? m.receiver_id : m.receiver_id === me.id ? m.sender_id : null
    if (!other) continue
    if (place(last.get(other)) < place(m)) last.set(other, m)
    if (m.receiver_id === me.id && !m.is_read) unread.set(other, (unread.get(other) ?? 0) + 1)
  }
  return d.profiles.filter((p) => p.id !== me.id).map((p) => ({ ...p, name: full(p) || p.username, last: last.get(p.id) ?? null, unread: unread.get(p.id) ?? 0 }))
    .sort((a, b) => place(b.last) - place(a.last) || byName(a, b))
}
export async function getChat(otherId) {
  const list = (await get('messages')).messages.filter((m) => (m.sender_id === me.id && m.receiver_id === otherId) || (m.sender_id === otherId && m.receiver_id === me.id)).sort((a, b) => place(a) - place(b))
  if (list.some((m) => m.receiver_id === me.id && !m.is_read)) await change('readMessages', otherId)
  return list.slice(-200).map((m) => ({ ...m, mine: m.sender_id === me.id }))
}
export async function sendMessage(receiver_id, text, file) {
  const body = clean(text)
  check(body || file, 'Please write a message or attach a file.')
  check(body.length <= 1000, 'The message is too long (maximum 1000 characters).')
  if (file) checkAttachment(file)
  check(receiver_id !== me.id && (await getProfile(receiver_id)), 'That person was not found.')
  return change('insert', 'messages', { sender_id: me.id, receiver_id, body, attachment_path: '', attachment_name: file ? file.name.slice(0, 200) : '', is_read: false, created_at: new Date().toISOString(), file })
}
