// The business rules of the project. Same results as the Django code.

// ---------- numbers and dates ----------
// Python rounds exact halves to the even number (82.5 -> 82), so this does too
export function round(n) {
  const down = Math.floor(n)
  return n - down === 0.5 ? down + (down % 2) : Math.round(n)
}
export const percent = (part, all) => (all > 0 ? round((part * 100) / all) : 0)

const pad = (n) => String(n).padStart(2, '0')
export const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => isoDay(new Date())
export const isDate = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text ?? '') && !Number.isNaN(Date.parse(text))

// A problem that is shown to the user. Nothing is saved when this is thrown.
export class Problem extends Error {}
export const check = (ok, message) => { if (!ok) throw new Problem(message) }

// ---------- semester ----------
export const OTHER = '__other__'
const DEFAULT_SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `Semester ${n}`)
// After Semester 8. A graduated student is in no class, but keeps the login and all old records.
export const GRADUATED = 'Graduated'
// A student who left before the end. The account stays, because it has records.
export const LEFT = 'Left'
export const isEnded = (semester) => semester === GRADUATED || semester === LEFT
export function nextSemester(semester) {
  const i = DEFAULT_SEMESTERS.indexOf(semester)
  return i < 0 ? null : DEFAULT_SEMESTERS[i + 1] ?? GRADUATED
}
// 'Semester 2' -> 2, used to put semesters in order
export const semesterNo = (semester) => Number(/\d+/.exec(semester ?? '')?.[0] ?? (isEnded(semester) ? 1000 : 0))
export const bySemester = (a, b) => semesterNo(a) - semesterNo(b) || a.localeCompare(b)

// A student is in the class of a subject only with the same course and the same semester
export const inClass = (student, subject) => student.course_id === subject.course_id && !!subject.semester && student.semester === subject.semester

// Semester 1 to 8, then the other semesters already saved on a student, subject or fee
export function allSemesters(...lists) {
  const known = new Set([...DEFAULT_SEMESTERS, GRADUATED, LEFT].map((s) => s.toLowerCase()))
  const extra = []
  for (const { semester } of lists.flat()) {
    if (semester && !known.has(semester.toLowerCase())) {
      known.add(semester.toLowerCase())
      extra.push(semester)
    }
  }
  extra.sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }))
  return [...DEFAULT_SEMESTERS, ...extra]
}

// Returns the semester to save, or throws a Problem
export function readSemester({ semester, semester_other }, semesters, required = false) {
  const choice = (semester ?? '').trim()
  if (choice !== OTHER) {
    check(choice || !required, 'Please select a semester.')
    check(!choice || semesters.includes(choice), 'Please select a valid semester.')
    return choice
  }
  let text = (semester_other ?? '').split(/\s+/).filter(Boolean).join(' ')
  check(text, 'Please write the semester name or number.')
  if (/^\d+$/.test(text)) {
    check(Number(text) >= 1, 'The semester number must be 1 or more.')
    text = `Semester ${Number(text)}`
  }
  check(![GRADUATED, LEFT].some((s) => s.toLowerCase() === text.toLowerCase()), 'Please select a valid semester.')
  check(text.length <= 30, 'The semester name is too long (maximum 30 characters).')
  check(/^[\p{L}\p{N}_][\p{L}\p{N}_ .\-/()&]*$/u.test(text), 'The semester name can only have letters, numbers, spaces and - / . ( ) &')
  return semesters.find((s) => s.toLowerCase() === text.toLowerCase()) ?? text
}

// ---------- files ----------
const ext = (name) => (name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : '')
const IMAGES = ['.jpg', '.jpeg', '.png', '.webp', '.gif']
export const ATTACH = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.zip', ...IMAGES]
export const isImage = (name) => IMAGES.includes(ext(name ?? ''))

export function checkPhoto(file) {
  if (!file) return
  check(IMAGES.includes(ext(file.name)), 'The photo must be a JPG, PNG, WEBP or GIF image.')
  check(file.type.startsWith('image/'), 'The selected file is not an image.')
  check(file.size <= 2 * 1024 * 1024, 'The photo is too large. The maximum size is 2 MB.')
}
export function checkAttachment(file) {
  check(ATTACH.includes(ext(file.name)), 'This file type is not allowed. Allowed: PDF, Word, Excel, PowerPoint, TXT, ZIP and images.')
  check(file.size <= 5 * 1024 * 1024, 'The file is too big (maximum 5 MB).')
  check(file.size > 0, 'The file is empty.')
}

// ---------- leave ----------
export const lastDay = (leave) => leave.end_date || leave.start_date
// Once the last day has passed, the decision is final
export const isLocked = (leave) => lastDay(leave) < today()
export const leaveDays = (leave) => Math.round((Date.parse(lastDay(leave)) - Date.parse(leave.start_date)) / 864e5) + 1

// ---------- attendance ----------
// Gives a function (attendance, studentId) -> 'P' | 'A' | 'L' (approved leave) | '-' (not marked)
export function marker(reports, leaves) {
  const marks = new Map(reports.map((r) => [`${r.attendance_id}:${r.student_id}`, r.present]))
  const approved = new Map()
  for (const l of leaves) {
    if (l.status !== 1) continue
    if (!approved.has(l.student_id)) approved.set(l.student_id, [])
    approved.get(l.student_id).push(l)
  }
  const onLeave = (studentId, day) => (approved.get(studentId) ?? []).some((l) => l.start_date <= day && day <= lastDay(l))
  const mark = (att, studentId) => {
    const saved = marks.get(`${att.id}:${studentId}`)
    if (saved !== undefined) return saved ? 'P' : 'A'
    return onLeave(studentId, att.date) ? 'L' : '-'
  }
  return { mark, onLeave }
}

// Counts and percentage of one student. Leave counts as present.
export function tally(cells) {
  const n = { P: 0, A: 0, L: 0, '-': 0 }
  for (const c of cells) n[c] += 1
  return { held: cells.length, present: n.P, absent: n.A, leave: n.L, percent: percent(n.P + n.L, cells.length) }
}

export function level(p) {
  if (p < 50) return { color: '#DC2626', label: 'Shortage', kind: 'red' }
  if (p < 75) return { color: '#B45309', label: 'Watch', kind: 'amber' }
  return { color: '#15803D', label: 'Good', kind: 'green' }
}

// How many classes in a row are needed to reach 75%
export function classesNeeded({ held, present, leave, percent: p }) {
  if (!held || p >= 75) return 0
  return Math.max(0, Math.ceil((75 * held - 100 * (present + leave)) / 25))
}

// ---------- results ----------
export const DEFAULT_RULES = {
  max_assignment: 100, max_exam: 100, pass_percent: 40, pass_on: 'exam', saved: false,
  grade_scale: [{ grade: 'A+', min: 90 }, { grade: 'A', min: 80 }, { grade: 'B', min: 70 }, { grade: 'C', min: 60 }, { grade: 'D', min: 50 }, { grade: 'F', min: 0 }],
}
export const rulesOf = (list, subjectId) => {
  const found = list.find((r) => r.subject_id === subjectId)
  return found ? { ...found, saved: true } : DEFAULT_RULES
}
export const byMin = (scale) => [...scale].sort((a, b) => b.min - a.min)

export function evaluate(assignment, exam, rules) {
  const total = assignment + exam
  const max_total = rules.max_assignment + rules.max_exam
  const p = percent(total, max_total)
  const value = rules.pass_on === 'total' ? (total * 100) / max_total : (exam * 100) / rules.max_exam
  const scale = byMin(rules.grade_scale)
  const grade = (scale.find((g) => p >= g.min) ?? scale.at(-1)).grade
  return { total, max_total, percent: p, grade, passed: value + 1e-9 >= rules.pass_percent }
}

// Grade points of the HEC semester system: [from this %, points]. A failed subject has 0.
const POINTS = [[85, 4], [80, 3.66], [75, 3.33], [71, 3], [68, 2.66], [64, 2.33], [61, 2], [58, 1.66], [54, 1.3], [50, 1]]
export const gradePoints = ({ percent: p, passed }) => (passed ? POINTS.find(([from]) => p >= from)?.[1] ?? 0 : 0)
// Points x credit hours of every subject, divided by all credit hours
export function gpa(results) {
  const hours = results.reduce((n, r) => n + r.credit_hours, 0)
  return hours ? (results.reduce((n, r) => n + r.points * r.credit_hours, 0) / hours).toFixed(2) : null
}

export const validMarks = (a, e, rules) => a >= 0 && e >= 0 && a <= rules.max_assignment && e <= rules.max_exam

export function cleanRules(r) {
  const num = [r.max_assignment, r.max_exam, r.pass_percent]
  check(num.every(Number.isFinite), 'Out of marks and pass % must be numbers.')
  check(num[0] > 0 && num[1] > 0 && num[0] <= 1000 && num[1] <= 1000, 'Out of marks must be more than 0 (and 1000 at most).')
  check(num[2] >= 0 && num[2] <= 100, 'Pass % must be between 0 and 100.')
  check(['exam', 'total'].includes(r.pass_on), 'Choose what the pass % is based on.')
  const names = new Set()
  for (const g of r.grade_scale) {
    check(Number.isFinite(g.min), 'Each grade needs a minimum % number.')
    check(g.grade && g.grade.length <= 5, 'Each grade needs a short name (up to 5 letters).')
    check(!names.has(g.grade.toUpperCase()), `Grade '${g.grade}' is used twice.`)
    check(g.min >= 0 && g.min <= 100, 'Grade minimum % must be between 0 and 100.')
    names.add(g.grade.toUpperCase())
  }
  check(r.grade_scale.length, 'Add at least one grade.')
  const scale = byMin(r.grade_scale)
  check(new Set(scale.map((g) => g.min)).size === scale.length, 'Two grades have the same minimum %.')
  check(scale.at(-1).min === 0, 'The lowest grade must start at 0%.')
  return { max_assignment: num[0], max_exam: num[1], pass_percent: num[2], pass_on: r.pass_on, grade_scale: scale }
}

// ---------- fees ----------
export const FEE_TYPES = [['Semester', 'Semester Fee'], ['Exam', 'Exam Fee'], ['Admission', 'Admission Fee'], ['Annual', 'Annual Fee'], ['Transport', 'Transport Fee'], ['Other', 'Other']]
export const feeTypeName = (type) => FEE_TYPES.find(([v]) => v === type)?.[1] ?? type
export function feeStatus({ total_fee, paid_fee }) {
  if (paid_fee === 0) return 'Unpaid'
  return paid_fee < total_fee ? 'Partial' : 'Paid'
}
