export const SPEED = 92, LONG = 42, NODE = LONG / SPEED / 8, TURN = (Math.PI * 2 * SPEED) / LONG, PER = 12, PIECE = PER * NODE * SPEED;

export type Tape = { now: number; i: number; env: number; v: number; top: number; y: number; k: number; done: string; paths: string[] };

export const blank = (pieces: number, mid: number): Tape => ({ now: (pieces - 1) * PER * NODE, i: (pieces - 1) * PER + 1, env: 0, v: 0, top: 0.3, y: 0, k: 0, done: `M0 ${mid}`, paths: Array.from({ length: pieces }, (_, i) => (i < pieces - 1 ? `M0 ${mid}H${PIECE}` : `M0 ${mid}`)) });

export function piece(i: number, slot: number, pieces: number) { 'worklet'; const c = Math.floor((i - 1) / PER); return c - ((((c - slot) % pieces) + pieces) % pieces); }

export function lift(loud: number, top: number) { 'worklet'; return loud < 0.03 ? 0 : (loud / top) ** 0.7; }

function chase(s: { env: number; v: number }, want: number, dt: number) {
  'worklet';
  const w = want > s.env ? 26 : 13, x = s.env - want, k = (s.v + w * x) * dt, e = Math.exp(-w * dt);
  s.v = (s.v - w * k) * e; s.env = Math.max(0, want + (x + k) * e);
}
export function step(s: Tape, dt: number, loud: number, mid: number, high: number, fixed?: number): Tape {
  'worklet';
  const l = Math.min(1, loud), top = Math.max(0.28, l, s.top * Math.exp(-dt / 5)), want = fixed ?? lift(l, top), n = { ...s, top, paths: s.paths.slice() }, end = s.now + dt, len = n.paths.length;

  const to = (t: number) => {
    const from = (n.i - 1) * NODE, h = t - from, c = Math.floor((n.i - 1) / PER), x0 = (from - c * PER * NODE) * SPEED, x1 = x0 + h * SPEED, a = t * TURN, y = n.env * Math.sin(a), k = n.v * Math.sin(a) + n.env * TURN * Math.cos(a);
    return { c, y, k, d: h < 1e-5 ? '' : `C${(x0 + (h * SPEED) / 3).toFixed(2)} ${(mid - high * (n.y + (n.k * h) / 3)).toFixed(2)} ${(x1 - (h * SPEED) / 3).toFixed(2)} ${(mid - high * (y - (k * h) / 3)).toFixed(2)} ${x1.toFixed(2)} ${(mid - high * y).toFixed(2)}` };
  };
  while (n.i * NODE <= end) {
    const t = n.i * NODE; chase(n, want, t - n.now); n.now = t;
    const p = to(t); n.done += p.d; n.y = p.y; n.k = p.k; n.paths[p.c % len] = n.done; n.i += 1;
    if ((n.i - 1) % PER === 0) n.done = `M0 ${(mid - high * p.y).toFixed(2)}`;
  }
  chase(n, want, end - n.now); n.now = end;
  const p = to(end); n.paths[p.c % len] = n.done + p.d;
  return n;
}

export function tip(s: Tape, mid: number, high: number) { 'worklet'; return mid - high * s.env * Math.sin(s.now * TURN); }

export const GAP = 6, EACH = 0.075;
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
  const mid = height / 2, r = s.now / EACH; let d = '';
  const put = (x: number, v: number) => { if (x < 1.5) return; const h = Math.max(1, Math.min(1, v) * (mid - 2)); d += `M${x.toFixed(2)} ${(mid - h).toFixed(2)}V${(mid + h).toFixed(2)}`; };
  put(width - 2, s.env * r);
  for (let i = s.past.length - 1, x = width - 2 - GAP * r; i >= 0 && x >= 1.5; i--, x -= GAP) put(x, s.past[i]);
  return d;
}
