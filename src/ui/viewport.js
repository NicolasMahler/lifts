// iOS home-screen apps (black-translucent status bar + viewport-fit=cover) sometimes launch
// believing the screen is one status bar shorter than it is. position:fixed; bottom:0 then
// leaves the tab bar floating above the bottom until iOS re-measures (e.g. a longer page).
// We measure that shortfall and push the tab bar down by it (CSS var --launch-gap).

const MAX_GAP = 70; // a status bar is ~20–59px; anything bigger is something else (keyboard etc.)

export function launchGap({ standalone, screenWidth, screenHeight, innerWidth, innerHeight }) {
  if (!standalone) return 0;
  const long = Math.max(screenWidth, screenHeight), short = Math.min(screenWidth, screenHeight);
  const expected = innerWidth > innerHeight ? short : long;
  const gap = expected - innerHeight;
  return gap > 0 && gap <= MAX_GAP ? gap : 0;
}

export function watchLaunchGap() {
  const standalone = window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (!standalone) return;
  const apply = () => {
    const gap = launchGap({ standalone, screenWidth: screen.width, screenHeight: screen.height,
      innerWidth: window.innerWidth, innerHeight: window.innerHeight });
    document.documentElement.style.setProperty('--launch-gap', `${gap}px`);
  };
  apply();
  for (const ev of ['resize', 'orientationchange', 'pageshow']) window.addEventListener(ev, apply);
  window.visualViewport?.addEventListener('resize', apply);
  // iOS can settle a moment after launch without firing an event.
  setTimeout(apply, 300);
  setTimeout(apply, 1000);
}
