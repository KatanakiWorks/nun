// Service worker : l'app et les textes déjà ouverts restent disponibles hors-ligne.
// L'audio n'est pas géré ici : l'app le range elle-même dans le cache « nun-audio » quand on télécharge une sourate.
const SHELL = 'nun-shell-v60';
const ASSETS = [
  './', 'index.html', 'styles.css', 'app.js', 'i18n.js', 'adhkar.js', 'adhkar-data.js', 'titles.js', 'doua.js', 'noms.js', 'lecons.js', 'backup.js', 'stats.js', 'lustre.js', 'mushaf.js', 'phonetique.js', 'phon.woff2', 'compat.js', 'hadith-books.json', 'data.js', 'manifest.webmanifest',
  'icons/nun-192.png', 'icons/nun-512.png',
  'portraits/alafasy.webp', 'portraits/muaiqly.webp',
  'portraits/dosari.webp', 'portraits/ghamdi.webp', 'portraits/minshawi.webp',
  'portraits/sudais.webp', 'portraits/shuraim.webp', 'portraits/juhany.webp', 'portraits/hudhaify.webp', 'portraits/jibreel.webp',
  'portraits/qatami.webp', 'portraits/mustafaismail.webp', 'portraits/budair.webp', 'portraits/jaber.webp', 'portraits/abdulbasit.webp',
  'portraits/baleela.webp', 'portraits/matroud.webp', 'portraits/thubaity.webp', 'portraits/badrturki.webp', 'portraits/salehtalib.webp', 'portraits/refaat.webp', 'portraits/hazza.webp'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(menage());
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('nun-shell') && k !== SHELL).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.includes('/decouvrir/')) return; // page de présentation : ses vidéos n'ont pas à remplir le cache de l'app
  if (url.hostname === 'api.alquran.cloud') return e.respondWith(networkFirst(req, 'nun-text'));
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/gh/fawazahmed0/hadith-api@')) return e.respondWith(cacheFirst(req, 'nun-text')); // hadiths : ne changent pas
  if (url.hostname === 'api.quran.com' || url.hostname === 'verses.quran.foundation') return e.respondWith(semaine(req)); // mots et pages du Mushaf
  if (url.hostname === 'www.mp3quran.net') return e.respondWith(cacheFirst(req, 'nun-text')); // horaires des versets : ils ne changent pas
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') return e.respondWith(cacheFirst(req, 'nun-fonts'));
  if (url.origin === self.location.origin) return e.respondWith(networkFirst(req, SHELL));
});

async function networkFirst(req, name) {
  try {
    // no-cache : on revérifie auprès du serveur pour toujours servir la dernière version quand il y a du réseau.
    const res = await (req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache' }) : fetch(req, { cache: 'no-cache' }));
    if (res.ok) (await caches.open(name)).put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (hit) return hit;
    if (req.mode === 'navigate') return caches.match('index.html');
    throw err;
  }
}

async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') (await caches.open(name)).put(req, res.clone());
  return res;
}

// Quran Foundation demande de ne rien garder plus d'une semaine : chaque réponse est datée, puis redemandée ou effacée.
const SEMAINE = 7 * 864e5, vieux = (r) => !(Date.now() - r.headers.get('x-nun') < SEMAINE);
async function semaine(req) {
  const c = await caches.open('nun-semaine'), hit = await c.match(req);
  if (hit && !vieux(hit)) return hit;
  const res = await fetch(req);
  if (!res.ok) return res;
  const b = await res.blob(), h = { 'content-type': res.headers.get('content-type') || '', 'x-nun': String(Date.now()) };
  c.put(req, new Response(b, { headers: h })).then(menage).catch(() => {});
  return new Response(b, { headers: h });
}
let fait = 0;
async function menage() {
  if (Date.now() - fait < 36e5) return;
  fait = Date.now();
  const t = await caches.open('nun-text'); // avant la version 58, ces réponses étaient gardées ici sans limite
  for (const q of await t.keys()) if (new URL(q.url).hostname === 'api.quran.com') await t.delete(q);
  const c = await caches.open('nun-semaine');
  for (const q of await c.keys()) if (vieux(await c.match(q))) await c.delete(q);
}
