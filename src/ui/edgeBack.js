// Swipe from the left edge of the screen to go back (iOS home-screen apps get no system back
// gesture). The screen follows the finger; let go past a third of the screen, or flick, and it
// slides away and onBack runs; otherwise it springs back. Rules in swipe.js (edgeStart,
// edgeBackRelease). The screen's own back button stays for everyone else.
import { useEffect, useRef } from '../../vendor/preact-htm.js';
import { swipeAxis, edgeStart, edgeBackRelease } from './swipe.js';

const SETTLE_MS = 180;

// ref: the element that moves with the finger. enabled: only while that screen is showing.
export function useEdgeSwipeBack(ref, onBack, enabled = true) {
  const backRef = useRef(onBack);
  backRef.current = onBack;
  useEffect(() => {
    if (!enabled) return;
    // Only in the home-screen app: in a Safari tab, Safari's own edge swipe would also fire.
    const standalone = window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    if (!standalone) return;
    let s = null, timer = 0, settle = 0;
    const place = (x, ms = 0) => {
      const el = ref.current;
      if (!el) return;
      el.style.transition = ms ? `transform ${ms}ms var(--ease-out), opacity ${ms}ms linear` : 'none';
      el.style.transform = x ? `translateX(${x}px)` : '';
      el.style.opacity = x ? String(1 - Math.min(0.4, x / window.innerWidth / 2)) : '';
      clearTimeout(settle);
      if (ms) settle = setTimeout(() => { if (ref.current) ref.current.style.transition = ''; }, ms);
    };
    const start = (e) => {
      // A second finger, or a touch elsewhere, cancels a swipe in progress: put the screen back.
      if (s) { s = null; place(0, SETTLE_MS); }
      if (e.touches.length !== 1 || !edgeStart(e.touches[0].clientX)) return;
      // Not while a sheet or dropdown is open over the screen.
      if (document.querySelector('.sheet-wrap, .dd-card')) return;
      const t = e.touches[0];
      s = { x: t.clientX, y: t.clientY, t: e.timeStamp, axis: null };
    };
    const move = (e) => {
      if (!s) return;
      const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
      if (!s.axis) s.axis = swipeAxis(dx, dy);
      if (!s.axis) return;
      if (s.axis !== 'x') { s = null; return; } // a scroll that happened to start at the edge
      if (e.cancelable) e.preventDefault();
      place(Math.max(0, dx));
    };
    const end = (e) => {
      const t = s;
      s = null;
      if (!t || t.axis !== 'x') return;
      const dx = (e.changedTouches[0]?.clientX ?? t.x) - t.x;
      if (e.type !== 'touchcancel' && edgeBackRelease({ dx, dt: e.timeStamp - t.t, width: window.innerWidth })) {
        place(window.innerWidth, SETTLE_MS);
        timer = setTimeout(() => backRef.current(), SETTLE_MS);
      } else place(0, SETTLE_MS);
    };
    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
    return () => {
      clearTimeout(timer); clearTimeout(settle);
      document.removeEventListener('touchstart', start);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end);
      document.removeEventListener('touchcancel', end);
    };
  }, [enabled]);
}
