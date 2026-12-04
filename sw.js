// Bump CACHE on every deploy so phones pick up the new files.
const CACHE = 'st-v51';

const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'vendor/preact-htm.js', 'vendor/chart.umd.js',
  'src/app.js',
  'src/core/ids.js', 'src/core/calc.js', 'src/core/seed.js', 'src/core/warmup.js', 'src/core/program.js', 'src/core/programDay.js',
  'src/core/history.js', 'src/core/deload.js', 'src/core/stats.js', 'src/core/backup.js', 'src/core/session.js',
  'src/core/equipment.js', 'src/core/themes.js', 'src/core/calendar.js', 'src/core/plates.js', 'src/core/summary.js',
  'src/data/db.js', 'src/data/store.js',
  'src/ui/components.js', 'src/ui/today.js', 'src/ui/workout.js', 'src/ui/history.js', 'src/ui/progress.js',
  'src/ui/templates.js', 'src/ui/exercises.js', 'src/ui/settings.js', 'src/ui/placement.js', 'src/ui/update.js', 'src/ui/swipe.js', 'src/ui/reorder.js', 'src/ui/viewport.js', 'src/ui/dragList.js', 'src/ui/plates.js', 'src/ui/summary.js', 'src/ui/numtext.js', 'src/ui/edgeBack.js', 'src/ui/days.js', 'src/core/days.js',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser HTTP cache (GitHub Pages sets max-age=600), so a new
  // version never stores the previous version's files.
  // A new version then waits: it takes over when the owner taps "Reload" on the update banner
  // (SKIP_WAITING below), or on the next full close and reopen of the app.
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('st-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Cache-first for same-origin GETs; the app shell never needs the network after install.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit ?? fetch(e.request)));
});
