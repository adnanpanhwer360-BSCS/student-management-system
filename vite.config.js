import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Makes sw.js: it keeps the files of the site in the browser, so the site opens without internet
const offline = {
  name: 'offline',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((f) => /\.(js|css|woff2)$/.test(f))
    const version = files.join().split('').reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, 7)
    this.emitFile({
      type: 'asset',
      fileName: 'sw.js',
      source: `const NAME = 'site-${version}'
const FILES = ${JSON.stringify(['./', 'favicon.svg', ...files])}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES))) })
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('site-') && k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  // The page itself: the newest from the internet, or the kept one. Other files never change.
  if (request.mode === 'navigate') e.respondWith(fetch(request).catch(() => caches.match('./', { ignoreVary: true })))
  else e.respondWith(caches.match(request, { ignoreVary: true }).then((kept) => kept ?? fetch(request)))
})
`,
    })
  },
}

// "./" makes the built site work in any folder, so the GitHub repository can have any name
export default defineConfig({
  base: './',
  plugins: [react(), offline],
  // The server accepts only this address on the laptop
  server: { port: 5173, strictPort: true },
})
