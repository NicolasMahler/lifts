// Swiss Night colour palettes. Spec: docs/superpowers/specs/2026-11-29-swiss-night-theme-design.md
export const THEMES = [
  { id: 'signal-red', name: 'Signal Red', bg: '#0a0a0a', fg: '#ececec', accent: '#ff3b2f', onAccent: '#000000' },
  { id: 'cobalt', name: 'Cobalt', bg: '#08090c', fg: '#e8ebf2', accent: '#3d7bff', onAccent: '#000000' },
  { id: 'acid', name: 'Acid', bg: '#0c0d0b', fg: '#e9ece4', accent: '#c6ff00', onAccent: '#000000' },
  { id: 'ochre', name: 'Ochre on Ink', bg: '#110f0c', fg: '#ede3d1', accent: '#e0a43a', onAccent: '#000000' },
  { id: 'mint', name: 'Mint Graphite', bg: '#0e1113', fg: '#e3e9ec', accent: '#3ee6a8', onAccent: '#000000' },
];

export const DEFAULT_THEME = 'signal-red';

export const themeById = (id) => THEMES.find(t => t.id === id) ?? THEMES.find(t => t.id === DEFAULT_THEME);

const rgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const [x, y] = [rgb(a), rgb(b)]; return toHex(x.map((v, i) => v + (y[i] - v) * t)); };

// CSS custom properties for a theme. Derived tones are the same mix for every palette.
export function themeVars(t) {
  return {
    '--bg': t.bg, '--fg': t.fg, '--accent': t.accent, '--on-accent': t.onAccent,
    '--muted': mix(t.bg, t.fg, 0.5), '--dim': mix(t.bg, t.fg, 0.3), '--rule': mix(t.bg, t.fg, 0.18),
    '--faint': mix(t.bg, t.fg, 0.1), '--raised': mix(t.bg, t.fg, 0.06),
  };
}

// WCAG contrast ratio between two hex colours.
export function contrast(a, b) {
  const lum = (hex) => {
    const [r, g, bl] = rgb(hex).map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
