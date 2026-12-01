// Plate calculator: which plates go on each side of a barbell for a total weight (lb).

export const PLATES = [45, 35, 25, 10, 5, 2.5];
export const DEFAULT_BAR = 45;

// { perSide: plates heaviest first, short: lb the plates can't make up (total), belowBar }.
// Null when there is no weight to load. Works in hundredths of a pound so 2.5s (and half-pound leftovers) add up exactly.
export function platesFor(total, bar = DEFAULT_BAR, plates = PLATES) {
  const t = Number(total);
  if (total === null || total === undefined || total === '' || !Number.isFinite(t) || t <= 0) return null;
  if (t < bar) return { perSide: [], short: 0, belowBar: true };
  let left = Math.round((t - bar) * 100 / 2); // per side, in hundredths
  const perSide = [];
  for (const p of plates) {
    const step = Math.round(p * 100);
    while (left >= step) { perSide.push(p); left -= step; }
  }
  return { perSide, short: (left * 2) / 100, belowBar: false };
}
