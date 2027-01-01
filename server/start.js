import { createHash } from 'node:crypto'
const { DATABASE_URL: u, CODE, SUM } = process.env
let app
async function load() {
  const r = await fetch(`https://${new URL(u).hostname.replace(/^[^.]+\./, 'api.')}/sql`, { method: 'POST', headers: { 'Neon-Connection-String': u }, body: JSON.stringify({ query: 'select code from app.server where name=$1', params: [CODE] }) })
  const c = (await r.json()).rows[0].code
  if (createHash('sha256').update(c).digest('hex') !== SUM) throw new Error('wrong code')
  return (await import('data:text/javascript;base64,' + Buffer.from(c).toString('base64'))).default
}
export default { async fetch(q) {
  try { return (await (app ??= load())).fetch(q) } catch (e) { app = null; console.error(e.message); return new Response('{}', { status: 503 }) }
} }
