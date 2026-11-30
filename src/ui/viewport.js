// iOS home-screen apps (black-translucent status bar + viewport-fit=cover) sometimes launch
// believing the screen is one status bar shorter than it is, and don't draw below that line:
// the fixed tab bar sits too high until iOS re-measures. A page taller than that short
// viewport (e.g. Settings) makes it re-measure. So on launch we make the page at least the
// real screen height (--screen-h on .app); once iOS has corrected itself that adds nothing.
// Moving the tab bar down instead does NOT work: iOS clips it at the short line (st-v13).

const MAX_GAP = 70; // a status bar is ~20–59px; anything bigger is something else (keyboard etc.)

// The real screen height in CSS px for the current orientation, or 0 when it doesn't apply.
export function screenHeight({ standalone, screenWidth, screenHeight: sh, innerWidth, innerHeight }) {
  if (!standalone) return 0;
  const long = Math.max(screenWidth, sh), short = Math.min(screenWidth, sh);
  const expected = innerWidth > innerHeight ? short : long;
  const gap = expected - innerHeight;
  return gap >= 0 && gap <= MAX_GAP ? expected : 0;
}

export function fitScreenHeight() {
  const standalone = window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (!standalone) return;
  const apply = () => {
    const h = screenHeight({ standalone, screenWidth: screen.width, screenHeight: screen.height,
      innerWidth: window.innerWidth, innerHeight: window.innerHeight });
    document.documentElement.style.setProperty('--screen-h', `${h}px`);
    // Still short? A 1px scroll and back is the other thing that makes iOS re-measure.
    if (h > window.innerHeight && window.scrollY === 0) {
      requestAnimationFrame(() => { window.scrollTo(0, 1); window.scrollTo(0, 0); });
    }
  };
  apply();
  for (const ev of ['resize', 'orientationchange', 'pageshow']) window.addEventListener(ev, apply);
}
