// Service worker di InnSyn.
// Serve a due cose: far comparire l'icona installabile e far partire l'app
// anche senza rete, a bordo vasca. I video non passano di qui: sono file
// locali, non richieste di rete.

const CACHE = 'innsyn-v0.9.1'
const GUSCIO = ['/', '/index.html', '/manifest.webmanifest',
  '/icona-192.png', '/icona-512.png', '/apple-touch-icon.png']

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(GUSCIO)).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(chiavi => Promise.all(chiavi.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const richiesta = e.request
  if (richiesta.method !== 'GET') return

  const url = new URL(richiesta.url)

  // Il motore di ritaglio pesa decine di megabyte e sta su un altro dominio:
  // lo lasciamo alla cache normale del browser.
  if (url.origin !== self.location.origin) return

  // Le navigazioni: rete se c'è, altrimenti l'app dalla cache.
  if (richiesta.mode === 'navigate') {
    e.respondWith(
      fetch(richiesta)
        .then(r => {
          const copia = r.clone()
          caches.open(CACHE).then(c => c.put('/index.html', copia))
          return r
        })
        .catch(() => caches.match('/index.html'))
    )
    return
  }

  // Tutto il resto: prima la cache, poi la rete, e intanto si aggiorna.
  e.respondWith(
    caches.match(richiesta).then(inCache => {
      const dallaRete = fetch(richiesta)
        .then(r => {
          if (r && r.status === 200 && r.type === 'basic') {
            const copia = r.clone()
            caches.open(CACHE).then(c => c.put(richiesta, copia))
          }
          return r
        })
        .catch(() => inCache)
      return inCache || dallaRete
    })
  )
})
