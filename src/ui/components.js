// Shared UI building blocks.
import { html, useState, useRef, useLayoutEffect, useEffect } from '../../vendor/preact-htm.js';
import { dropdownPlacement } from './placement.js';
import { parseNumberText } from './numtext.js';
import { nameParts } from '../core/equipment.js';

// Custom dropdown: tapping the field opens a card just below it (or above, near the
// bottom of the screen). options: strings or { value, label }.
export function Dropdown({ value, options, onChange, label, class: cls = '' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const fieldRef = useRef(null);
  const listRef = useRef(null);
  const items = options.map(o => (typeof o === 'string' ? { value: o, label: o } : o));
  const current = items.find(o => o.value === value);

  // Measure once the list exists, then place it and scroll the current choice into view.
  useLayoutEffect(() => {
    if (!open || !fieldRef.current || !listRef.current) return;
    const r = fieldRef.current.getBoundingClientRect();
    const tabbar = document.querySelector('.tabbar')?.getBoundingClientRect().height ?? 0;
    const p = dropdownPlacement({ top: r.top, bottom: r.bottom }, listRef.current.scrollHeight,
      { viewportHeight: window.innerHeight, bottomInset: tabbar });
    setPos({ ...p, left: r.left, width: r.width });
  }, [open]);
  useLayoutEffect(() => {
    if (open && pos) listRef.current?.querySelector('.dd-opt.on')?.scrollIntoView({ block: 'nearest' });
  }, [open, pos]);

  // Close on Escape, and on scroll/resize (the card is pinned to where the field was).
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    // Scrolling the card's own list is fine; scrolling the page behind it closes it.
    const onScroll = (e) => { if (!listRef.current?.contains(e.target)) close(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    document.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      document.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  const pick = (v) => { setOpen(false); setPos(null); if (v !== value) onChange(v); };
  const style = pos
    ? `top:${pos.top}px;left:${pos.left}px;width:${pos.width}px;max-height:${pos.maxHeight}px`
    : 'visibility:hidden;top:0;left:0';

  return html`<div class="dd ${cls}">
    <button type="button" class="dd-field ${open ? 'open' : ''}" ref=${fieldRef} aria-label=${label}
      aria-haspopup="listbox" aria-expanded=${open} onClick=${() => { setPos(null); setOpen(o => !o); }}>
      <span class="dd-value">${current?.label ?? ''}</span><svg class="dd-chev" aria-hidden="true" viewBox="0 0 12 8" width="12" height="8"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>
    ${open && html`<div class="dd-backdrop" onClick=${() => setOpen(false)}></div>
      <div class="dd-card ${pos?.side ?? ''}" role="listbox" aria-label=${label} ref=${listRef} style=${style}>
        ${items.map(o => html`<button type="button" role="option" aria-selected=${o.value === value}
          class="dd-opt ${o.value === value ? 'on' : ''}" onClick=${() => pick(o.value)}>
          <span>${o.label}</span>${o.value === value && html`<span class="dd-check">✓</span>`}
        </button>`)}
      </div>`}
  </div>`;
}

export const TABS = ['Today', 'History', 'Progress', 'Templates', 'Settings'];

export function TabBar({ tab, onTab }) {
  return html`<nav class="tabbar">
    ${TABS.map(t => html`<button class=${t === tab ? 'on' : ''} data-label=${t} onClick=${() => onTab(t)}>${t}</button>`)}
  </nav>`;
}

// Bottom sheet. Slides up on open. On close it slides down a frozen copy of what it last
// showed (a DOM clone: no live data, no handlers, inert), then unmounts when the slide ends.
// Focus goes back to whatever opened it. class "tall": fixed height (doesn't shrink as
// content changes); put a .sheet-scroll inside.
export function Sheet({ open, onClose, children, class: cls = '' }) {
  const [closing, setClosing] = useState(false);
  const wasOpen = useRef(open);
  const liveRef = useRef(null);
  const snapRef = useRef(null);     // frozen copy of the open sheet, taken as it starts closing
  const holderRef = useRef(null);
  const openerRef = useRef(null);   // element focused before the sheet opened

  // Starting to close: copy the sheet's DOM before this render replaces it.
  if (!open && wasOpen.current && !snapRef.current && liveRef.current) snapRef.current = liveRef.current.cloneNode(true);
  if (open) snapRef.current = null;

  useLayoutEffect(() => {
    if (open && !wasOpen.current) openerRef.current = document.activeElement;
  }, [open]);
  useEffect(() => {
    const was = wasOpen.current;
    wasOpen.current = open;
    if (open) { setClosing(false); return; }
    if (!was) return;
    setClosing(true);
    const opener = openerRef.current;
    if (opener?.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
    const t = setTimeout(() => setClosing(false), 400); // fallback if animationend never fires
    return () => clearTimeout(t);
  }, [open]);

  const leaving = !open && (closing || wasOpen.current);
  // Put the frozen copy's contents into the (empty) leaving sheet before it paints.
  useLayoutEffect(() => {
    const holder = holderRef.current, snap = snapRef.current;
    if (leaving && holder && snap && !holder.firstChild) holder.append(...snap.childNodes);
  });
  if (!open && !leaving) return null;
  return html`<div class="sheet-wrap ${leaving ? 'closing' : ''}" inert=${leaving}>
    <div class="dim" onClick=${open ? onClose : undefined}></div>
    ${leaving
      ? html`<div key="leaving" class="sheet ${cls}" ref=${holderRef} onAnimationEnd=${() => setClosing(false)}></div>`
      : html`<div key="live" class="sheet ${cls}" role="dialog" ref=${liveRef}>${children}</div>`}
  </div>`;
}

// Wraps a screen so that changing it animates (motion step 4): going deeper (depth up) slides
// in from the right, going back from the left, same depth (tabs) fades. Nothing on first show.
// k: identifies the screen; a new k is a new screen.
export function ScreenSwap({ k, depth = 0, children }) {
  const shown = useRef(null); // { k, depth, cls } of the committed screen
  const prev = shown.current;
  const cls = !prev ? '' : prev.k === k ? prev.cls
    : depth > prev.depth ? 'nav-in' : depth < prev.depth ? 'nav-back' : 'nav-fade';
  useLayoutEffect(() => { if (!prev || prev.k !== k) shown.current = { k, depth, cls }; });
  return html`<div class="screen-swap ${cls}" key=${k}>${children}</div>`;
}

// Underlined text switch whose red underline slides to the chosen option.
export function Segs({ options, value, onChange }) {
  const ref = useRef(null);
  const [bar, setBar] = useState(null); // { x, w, ready } or null = hidden
  const measure = (animate) => {
    const on = ref.current?.querySelector('button.on');
    if (!on) { setBar(null); return; } // nothing chosen (e.g. no options): no underline
    setBar(b => ({ x: on.offsetLeft, w: on.offsetWidth, ready: animate && !!b }));
  };
  useLayoutEffect(() => measure(true), [value, options.join('|')]);
  // Text size, rotation, fonts: re-measure (without sliding).
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure(false));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const style = bar ? `--seg-x:${bar.x}px;--seg-w:${bar.w}px` : '';
  return html`<div class="segs slide ${bar?.ready ? 'ready' : ''}" ref=${ref} style=${style}>
    ${options.map(o => html`<button class=${o === value ? 'on' : ''} aria-pressed=${o === value} onClick=${() => onChange(o)}>${o}</button>`)}
  </div>`;
}

// An exercise's name with its version ("- Machine", "- Rope") shown quieter than the name. When the
// version doesn't fit after the name and wraps onto its own line, the dash is dropped ("Machine"
// under the name). Decided with the dash in place and re-checked only when the width changes, so
// dropping it can't make it fit again and flip back and forth.
// For aria-labels and plain-text places use displayName() instead.
export function ExName({ ex, all }) {
  const { name, version } = ex ? nameParts(ex, all) : { name: 'Unknown exercise', version: null };
  const nameRef = useRef(null), verRef = useRef(null);
  const [wrapped, setWrapped] = useState(null); // null = measuring (dash shown)
  useEffect(() => { setWrapped(null); }, [name, version]);
  useLayoutEffect(() => {
    if (wrapped !== null || !verRef.current || !nameRef.current) return;
    const n = nameRef.current.getClientRects(), v = verRef.current.getClientRects();
    if (!n.length || !v.length) return;
    setWrapped(v[0].top >= n[n.length - 1].bottom - 2); // starts below the name's last line
  });
  useEffect(() => {
    const box = nameRef.current?.parentElement;
    if (!box || !version || typeof ResizeObserver === 'undefined') return;
    let w = box.clientWidth;
    const ro = new ResizeObserver(() => { if (box.clientWidth !== w) { w = box.clientWidth; setWrapped(null); } });
    ro.observe(box);
    return () => ro.disconnect();
  }, [version]);
  if (!version) return name;
  return html`<span ref=${nameRef}>${name}</span> <span class="ex-version" ref=${verRef}>${wrapped ? '' : '- '}${version}</span>`;
}

export const Card = ({ children, class: cls = '' }) => html`<div class="card ${cls}">${children}</div>`;

export function Button({ kind = 'primary', disabled, onClick, children, class: cls = '' }) {
  return html`<button class="btn ${kind} ${cls}" disabled=${disabled} onClick=${onClick}>${children}</button>`;
}

// Value is a number or null. Empty input → null. Placeholder shows grey "ghost" values.
// A text box with the decimal keypad (not type="number"): it keeps exactly what you type —
// "185." stays "185." while you finish "185.5" — and only reports the number. A number box would
// read "185." as 185 or empty, the re-render would wipe the "." and jump the cursor to the start.
// Width in ch for a number: digits are 1ch (tabular), a point about half.
const fitWidth = (t) => t.replace(/\./g, '').length + (t.includes('.') ? 0.45 : 0) + 0.15;

// fit: the field is as wide as its number (or placeholder), so buttons beside it can hug it.
export function NumberInput({ value, placeholder, onChange, label, class: cls = '', fit = false }) {
  const [text, setText] = useState(value == null ? '' : String(value));
  // Show what was typed while it still means the stored value; otherwise (the value was changed
  // elsewhere, e.g. ✓ filled in the grey value) show the value.
  const parsed = parseNumberText(text);
  const shown = parsed === (value ?? null) ? text : (value == null ? '' : String(value));
  // Tapping in selects the whole number, so typing replaces it (where iOS puts the caret on a
  // tap depends on which half of a digit you hit). A second tap places the caret as usual.
  const justFocused = useRef(false);
  const selectAll = (el) => { if (document.activeElement === el) el.setSelectionRange(0, el.value.length); };
  return html`<input class="num ${cls}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false"
    aria-label=${label} placeholder=${placeholder ?? ''}
    style=${fit ? `width:${fitWidth(String(shown || placeholder || '0'))}ch` : undefined}
    value=${shown}
    onFocus=${e => { const el = e.currentTarget; justFocused.current = true; setTimeout(() => selectAll(el), 0); }}
    onMouseUp=${e => { if (justFocused.current) { e.preventDefault(); selectAll(e.currentTarget); } justFocused.current = false; }}
    onBlur=${() => { justFocused.current = false; }}
    onInput=${e => {
      const t = e.currentTarget.value;
      const v = parseNumberText(t);
      if (Number.isNaN(v)) { e.currentTarget.value = shown; return; } // not a number: undo the keystroke
      setText(t);
      if (v !== (value ?? null)) onChange(v);
    }} />`;
}

export function Stepper({ value, min, max, onChange, label }) {
  return html`<div class="stepper" aria-label=${label}>
    <button class="btn ghost sm" disabled=${value <= min} onClick=${() => onChange(Math.max(min, value - 1))}>−</button>
    <span class="stepper-val">${value}</span>
    <button class="btn ghost sm" disabled=${value >= max} onClick=${() => onChange(Math.min(max, value + 1))}>+</button>
  </div>`;
}

export const Header = ({ eyebrow, title, children }) => html`<header class="top">
  ${eyebrow && html`<div class="eyebrow">${eyebrow}</div>`}
  <h1>${title}</h1>
  ${children}
</header>`;

// "Thu, Dec 3" — History's list and a past workout's summary title.
export const fmtDay = (iso) => new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export const fmt = (n) => Math.round(n).toLocaleString('en-US');
