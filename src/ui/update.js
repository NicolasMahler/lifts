// "New version ready" banner. The service worker installs a new version in the background and
// holds it until the owner taps Reload here (or fully closes and reopens the app).
import { html, useState, useEffect } from '../../vendor/preact-htm.js';

let waiting = null;
const listeners = new Set();
const announce = (worker) => { waiting = worker; listeners.forEach(fn => fn(worker)); };

export function watchForUpdates(reg) {
  // A new version only counts as an update when an older one is already running this page.
  const offer = (w) => { if (w && navigator.serviceWorker.controller) announce(w); };
  offer(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); });
  });
  // An installed iPhone app usually resumes rather than relaunching, so look again on return.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') reg.update().catch(() => {});
  });
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (waiting && !reloading) { reloading = true; location.reload(); }
  });
}

export function UpdateBanner() {
  const [worker, setWorker] = useState(waiting);
  useEffect(() => { listeners.add(setWorker); return () => listeners.delete(setWorker); }, []);
  if (!worker) return null;
  return html`<div class="update-banner" role="status">
    New version ready
    <button class="btn link" onClick=${() => worker.postMessage('SKIP_WAITING')}>Reload</button>
  </div>`;
}
