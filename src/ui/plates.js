// Plates sheet: opened from Plates in a live workout. Type any total, pick the bar, see the plates
// for each side, or load pairs with the tiles. Tapping the drawing copies the total; on a barbell
// lift, "Use … for set N" fills the Now set.
import { html, useState, useEffect, useRef } from '../../vendor/preact-htm.js';
import { useData } from '../data/store.js';
import { platesFor, DEFAULT_BAR, PLATES, addPair, removePair, loadedTotal } from '../core/plates.js';
import { Sheet, Button } from './components.js';

export const BARS = [45, 35, 25, 15];
const PLATE_H = { 45: 96, 35: 82, 25: 68, 10: 52, 5: 40, 2.5: 30 };
const COPY_MS = 2000;

// 47.5 → "47.5", 235 → "235": no float noise from the ±5 buttons.
const lb = (n) => String(Math.round(n * 100) / 100);
// The typed total as a number, or null. Commas are thousands separators (1,000).
const parse = (s) => {
  const t = String(s).trim().replace(/,/g, '');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
};

function PlatesBody({ start, name, useFor, onUse, onClose }) {
  const { settings, actions } = useData();
  const bar = settings.barWeight ?? DEFAULT_BAR;
  // Never below the bar: an empty (or lighter) start shows the bar, so the first +5 adds plates.
  const [text, setText] = useState(lb(start == null ? bar : Math.max(start, bar)));
  const [copied, setCopied] = useState(null); // 'ok' | 'failed' | null
  // Plates loaded with the tiles, per side (owner picked C on https://claude.ai/artifact/DExy3FQkqQgQzbbfMMXFuw).
  // Null while the total was typed or stepped: then the plates are worked out from the total.
  const [loaded, setLoaded] = useState(null);
  const timer = useRef(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; clearTimeout(timer.current); }, []);

  const total = parse(text);
  const res = platesFor(total, bar);
  const step = (d) => { setLoaded(null); setText(lb(Math.max(bar, Math.max(total ?? 0, bar) + d))); setCopied(null); };
  const pickBar = (b) => { if (b !== bar) { setLoaded(null); actions.saveSettings({ ...settings, barWeight: b }); } };
  // The plates on the bar now: as loaded, or worked out from the total (empty below the bar).
  const onBar = loaded ?? (res && !res.belowBar ? res.perSide : []);
  const load = (next) => { setLoaded(next); setText(lb(loadedTotal(next, bar))); setCopied(null); };

  let headline = 'Plates', plates = '—', note = 'Type a weight';
  if (loaded) {
    headline = loaded.length ? 'Each side' : 'Plates';
    plates = loaded.length ? loaded.map(lb).join(' + ') : 'Just the bar';
    note = loaded.length ? `${loaded.length * 2} plates on the bar` : '';
  } else if (res?.belowBar) { plates = 'Lighter than the bar'; note = ''; }
  else if (res) {
    if (res.perSide.length) { headline = 'Each side'; plates = res.perSide.map(lb).join(' + '); }
    else plates = 'Just the bar';
    note = res.short > 0 ? `${lb(res.short)} lb short: the plates make ${lb(total - res.short)}`
      : res.perSide.length ? `${res.perSide.length * 2} plates on the bar` : '';
  }
  const per = onBar;
  const count = (p) => onBar.filter(x => x === p).length;
  const plate = (p, i) => html`<i class="plate" key=${i} style=${`height:${PLATE_H[p] ?? 40}px`}></i>`;

  const copy = async () => {
    if (total == null) return;
    clearTimeout(timer.current);
    let ok = true;
    try { await navigator.clipboard.writeText(lb(total)); } catch { ok = false; }
    if (!alive.current) return; // the sheet closed while copying
    setCopied(ok ? 'ok' : 'failed');
    timer.current = setTimeout(() => setCopied(null), COPY_MS);
  };
  // Only the copy result goes in the live region; the hint changes on every keystroke.
  const result = copied === 'ok' ? `${lb(total)} copied. Paste it into the weight.`
    : copied === 'failed' ? 'Couldn’t copy. Type it into the weight instead.' : '';
  const hint = total != null ? `Tap the bar to copy ${lb(total)}` : '';

  return html`
    <div class="title">Plates</div>
    <div class="muted">${name ? `Starts at the Now set’s weight (${name}). Change it to anything.`
      : 'Type a total to see the plates for each side.'}</div>
    <div class="pl-weight">
      <button class="pl-step" aria-label="5 lb less" disabled=${!(total > bar)} onClick=${() => step(-5)}>−5</button>
      <label class="pl-total">
        <input class="pl-input" type="text" inputmode="decimal" autocomplete="off" aria-label="Total weight in lb"
          value=${text} onInput=${e => { setLoaded(null); setText(e.currentTarget.value); setCopied(null); }} />
        <span class="label-sm">Total lb</span>
      </label>
      <button class="pl-step" aria-label="5 lb more" onClick=${() => step(5)}>+5</button>
    </div>
    <div class="label-sm pl-bar-lbl">Bar</div>
    <div class="pl-bars" role="group" aria-label="Bar weight">
      ${BARS.map(b => html`<button key=${b} class="pl-seg ${b === bar ? 'on' : ''}" aria-pressed=${b === bar} onClick=${() => pickBar(b)}>${b} lb</button>`)}
    </div>
    <div class="label-sm pl-bar-lbl">Pairs on the bar</div>
    <div class="pl-tiles">${PLATES.map(p => {
      const n = count(p);
      return html`<div class="pl-tile" key=${p}>
        <button class="pl-add" aria-label=${`Add a pair of ${lb(p)}s${n ? `, ${n} on now` : ''}`} onClick=${() => load(addPair(onBar, p))}>
          ${lb(p)}${n > 0 && html`<span class="pl-n" aria-hidden="true">×${n}</span>`}</button>
        <button class="pl-rm" aria-label=${`Take off a pair of ${lb(p)}s`} disabled=${n === 0} onClick=${() => load(removePair(onBar, p))}>−</button>
      </div>`;
    })}</div>
    <button class="pl-copy" disabled=${total == null} onClick=${copy} aria-describedby="pl-hint">
      <span class="pl-draw" aria-hidden="true">
        <i class="sleeve"></i>${per.slice().reverse().map(plate)}<i class="collar"></i><i class="shaft"></i><i class="collar"></i>${per.map(plate)}<i class="sleeve"></i>
      </span>
      <span class="label-sm">${headline}</span>
      <span class="pl-text">${plates}</span>
      <span class="muted pl-note">${note}</span>
    </button>
    <div class="pl-status ${copied === 'ok' ? 'acc' : ''}">
      <span role="status">${result}</span><span id="pl-hint" hidden=${!!result}>${hint}</span>
    </div>
    ${onUse && html`<${Button} class="block" disabled=${total == null} onClick=${() => { onUse(total); onClose(); }}>
      ${total == null ? `Use for ${useFor}` : `Use ${lb(total)} lb for ${useFor}`}<//>`}
    <${Button} kind=${onUse ? 'ghost' : undefined} class="block" onClick=${onClose}>Done<//>`;
}

// start: the Now set's weight (typed or grey), or null. name: that set's exercise, or null.
// onUse(total): put the total into the Now set's weight (useFor names it, e.g. "Set 2"); omitted
// when there's no Now set.
export function PlatesSheet({ open, start, name, useFor, onUse, onClose }) {
  // A fresh body on every open, so it starts from the Now set's weight again.
  const opens = useRef(0);
  const was = useRef(false);
  if (open && !was.current) opens.current++;
  was.current = open;
  return html`<${Sheet} open=${open} onClose=${onClose}>
    <${PlatesBody} key=${opens.current} start=${start} name=${name} useFor=${useFor} onUse=${onUse} onClose=${onClose} />
  <//>`;
}
