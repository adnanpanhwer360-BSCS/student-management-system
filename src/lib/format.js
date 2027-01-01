const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DOTTED = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const pad = (n) => String(n).padStart(2, '0')
const parts = (iso) => iso.slice(0, 10).split('-').map(Number)

// Plain dates ("2026-12-03") never go through a time zone
export function showDate(iso, empty = '') {
  if (!iso) return empty
  const [y, m, d] = parts(iso)
  return `${pad(d)} ${SHORT[m - 1]} ${y}`
}
export function showDay(iso) { // Thu, 03 Dec 2026
  const [y, m, d] = parts(iso)
  return `${DAYS[new Date(y, m - 1, d).getDay()]}, ${showDate(iso)}`
}
export const showShort = (iso) => showDate(iso).slice(0, 6) // 03 Dec
export const showMonth = (iso) => `${LONG[parts(`${iso}-01`)[1] - 1]} ${iso.slice(0, 4)}` // December 2026
export const showMonthShort = (iso) => showDate(iso).slice(3) // Dec 2026
export function showLong(iso) { // Dec. 3, 2026
  const [y, m, d] = parts(iso)
  return `${DOTTED[m - 1]} ${d}, ${y}`
}

// Moments with a time are shown in the local time of the reader
export function showTime(moment, withYear = true) { // 03 Dec 2026, 03:21 PM
  const t = new Date(moment)
  const h = t.getHours()
  return `${pad(t.getDate())} ${SHORT[t.getMonth()]}${withYear ? ` ${t.getFullYear()}` : ''}, ${pad(h % 12 || 12)}:${pad(t.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`
}
export const showMomentDay = (moment) => showTime(moment).split(',')[0] // 03 Dec 2026

export const shorten = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)
export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`
export const initials = (p) => ((p.first_name?.[0] ?? '') + (p.last_name?.[0] ?? '')).toUpperCase()

// 6000 -> "6000", 6000.5 -> "6000.50"
export const amount = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2))
export const rs = (n) => `Rs. ${amount(n)}`
// 6000 -> "Rs. 6000.00", and "Rs. 0" when there is nothing (student pages)
export const money = (n) => (n ? `Rs. ${n.toFixed(2)}` : 'Rs. 0')
// 7.50 -> "7.5"
export const mark = (n) => (n === null || n === undefined ? '' : String(Math.round(n * 100) / 100))
