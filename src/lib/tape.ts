export function lift(loud: number, top: number) { 'worklet'; return loud < 0.03 ? 0 : (loud / top) ** 0.7; }

function chase(s: { env: number; v: number }, want: number, dt: number) {
  'worklet';
  const w = want > s.env ? 26 : 13, x = s.env - want, k = (s.v + w * x) * dt, e = Math.exp(-w * dt);
  s.v = (s.v - w * k) * e; s.env = Math.max(0, want + (x + k) * e);
}

export type Pills = { t: number; top: number; busy: { env: number; v: number }; level: { env: number; v: number }[] };
export const COUNT = 5;
export const quiet = (): Pills => ({ t: 0, top: 0.3, busy: { env: 0, v: 0 }, level: [0, 1, 2].map(() => ({ env: 0, v: 0 })) });
export function stepPills(s: Pills, dt: number, loud: number, busy: boolean): Pills {
  'worklet';
  const l = Math.min(1, loud), top = Math.max(0.28, l, s.top * Math.exp(-dt / 5));
  if (!busy && l < 0.03 && s.busy.env < 0.002 && s.level.every((x) => x.env < 0.002)) return s;
  const n = { t: s.t + dt, top, busy: { ...s.busy }, level: s.level.map((x) => ({ ...x })) };
  chase(n.busy, busy ? 1 : 0, dt); let want = lift(l, top);
  for (const x of n.level) { chase(x, want, dt); want = x.env * 0.82; }
  return n;
}

export function tall(s: Pills, i: number, still?: boolean) {
  'worklet';
  const a = s.level[Math.abs(i - 2)].env * (0.8 + 0.2 * Math.sin(s.t * 8 + i * 2.1)), b = still ? 0.25 : 0.14 + 0.36 * (0.5 + 0.5 * Math.sin(s.t * 5.2 - i * 0.95));
  return Math.min(1, a + (b - a) * Math.min(1, s.busy.env));
}

export function drawPills(s: Pills, width: number, height: number, wide: number, still?: boolean) {
  'worklet';
  const mid = height / 2, gap = (width - wide) / (COUNT - 1); let d = '';
  for (let i = 0; i < COUNT; i++) { const h = Math.max(0.05, tall(s, i, still) * (mid - wide / 2)); d += `M${(wide / 2 + i * gap).toFixed(2)} ${(mid - h).toFixed(2)}V${(mid + h).toFixed(2)}`; }
  return d;
}

export const GAP = 7.5, THICK = 4, EACH = 0.085;
export type Bars = { now: number; env: number; v: number; top: number; past: number[] };
export function stepBars(s: Bars, dt: number, loud: number): Bars {
  'worklet';
  const l = Math.min(1, loud), top = Math.max(0.28, l, s.top * Math.exp(-dt / 5)), n = { ...s, top, now: s.now + dt };
  chase(n, lift(l, top), dt);
  if (n.now >= EACH) { n.now -= EACH; n.past = [...s.past.slice(1), n.env]; }
  return n;
}
export function drawBars(s: Bars, width: number, height: number) {
  'worklet';
  const mid = height / 2, r = s.now / EACH, e = THICK / 2; let d = '';
  const put = (x: number, v: number) => { if (x < e) return; const h = Math.max(0.05, Math.min(1, v) * (mid - e)); d += `M${x.toFixed(2)} ${(mid - h).toFixed(2)}V${(mid + h).toFixed(2)}`; };
  put(width - e, s.env * r);
  for (let i = s.past.length - 1, x = width - e - GAP * r; i >= 0 && x >= e; i--, x -= GAP) put(x, s.past[i]);
  return d;
}
