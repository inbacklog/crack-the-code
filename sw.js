const prefix = 'crack-the-code-'
const cache = prefix + '7'
const files = [
  './',
  './index.html',
  './style.css',
  './rules.css',
  './app.js',
  './assets/avatars.js',
  './assets/pictures.js',
  './assets/animals.js',
  './assets/notes.js',
  './assets/notes.css',
  './assets/results.js',
  './game.js',
  './config.js',
  './transport.js',
  './settings.js',
  './icons.js',
  './assets/vault.svg',
  './assets/heist.webp',
  './assets/nunito.woff2',
  './assets/manrope.woff2',
  './assets/qr.js',
]
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches.open(cache).then((c) => c.addAll(files.map((path) => new Request(path, { cache: 'reload' })))).then(
      () => self.skipWaiting(),
    ),
  ))
self.addEventListener('activate', (event) =>
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k.startsWith(prefix) && k !== cache)
          .map((k) => caches.delete(k)),
      )
    ).then(() => self.clients.claim()),
  ))
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return
  const key = req.mode === 'navigate' ? new URL('./', self.registration.scope).href : req.url
  if (!files.some((s) => new URL(s, self.registration.scope).href === key)) return
  event.respondWith(
    fetch(req, { cache: 'no-cache' }).then((response) => {
      if (!response.ok) throw Error()
      return response
    }).catch(() => caches.open(cache).then((c) => c.match(key))),
  )
})
