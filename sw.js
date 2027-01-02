const prefix = 'crack-the-code-'
const cache = prefix + '26'
const files = [
  './',
  './index.html',
  './style.css',
  './rules.css',
  './app.js',
  './manifest.webmanifest',
  './assets/guide.js',
  './assets/guide.css',
  './assets/levels.js',
  './assets/level-ui.js',
  './assets/level-art.js',
  './assets/levels.css',
  './assets/challenges.js',
  './assets/daily-board.js',
  './assets/challenge-ui.js',
  './assets/challenges.css',
  './assets/blitz.js',
  './assets/blitz-ui.js',
  './assets/blitz.css',
  './assets/install.js',
  './assets/install.css',
  './assets/chat.js',
  './assets/chat.css',
  './assets/draft.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/maskable-512.png',
  './assets/apple-touch-icon.png',
  './assets/avatars.js',
  './assets/pictures.js',
  './assets/animals.js',
  './assets/notes.js',
  './assets/notes.css',
  './assets/results.js',
  './assets/keepsake.js',
  './assets/night.js',
  './assets/night.css',
  './assets/champions.js',
  './assets/vault-sound.js',
  './assets/fun.js',
  './assets/fun.css',
  './assets/coffee.js',
  './assets/coffee.css',
  './assets/mrpharmacy.png',
  './assets/buymeacoffee-qr.png',
  './assets/wallet-of-satoshi-qr.png',
  './assets/bitcoin-onchain-qr.png',
  './assets/usdb-spark-qr.png',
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

// A hidden tab with a live socket can request a turn alert. Only the source
// tab id is needed to bring the right room back into focus.
self.addEventListener('message', event => {
  const client = event.source
  if (!client?.id || event.data?.type !== 'turn') return
  const tag = 'ctc-turn-' + client.id
  event.waitUntil((async () => {
    if (!self.registration.getNotifications) return
    const alerts = await self.registration.getNotifications({tag})
    for (const alert of alerts) alert.close()
    if (!event.data.show || client.visibilityState !== 'hidden') return
    await self.registration.showNotification('Crack the Code', {
      body: event.data.greek ? 'Είναι η σειρά σου!' : 'It’s your turn!',
      icon: './assets/icon-192.png', tag, data: {client:client.id},
    })
  })().catch(() => {}))
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  const id = event.notification.data?.client
  if (id) event.waitUntil(self.clients.get(id).then(client => client?.focus()))
})
