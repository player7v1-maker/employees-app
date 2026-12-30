import type { EmpId } from './employees';

export type Shared = Record<string, unknown>;
const due = new Map<string, unknown>(), sent = new Map<string, string[]>();
let at = 0, able = false, busy = false, timer: ReturnType<typeof setTimeout> | undefined, when = 0;
let post: (items: Shared) => Promise<unknown> = async () => {};

export const heard = new Set<(key: string, v: unknown) => void>();
const raw = (v: unknown) => JSON.stringify(v ?? null);

export const connect = (f: typeof post) => { post = f; };

export const since = () => at;

export function tell(key: string, value: unknown, wait = 40) {
  if (raw(value).length > 12_000) return;
  due.set(key, value ?? null);
  plan(wait);
}
function plan(ms: number) {
  if (!able || busy) return;
  const then = Date.now() + ms;
  if (timer && then >= when && ms > 100 && when > Date.now()) return;
  clearTimeout(timer); when = then;
  timer = setTimeout(push, ms);
}
async function push() {
  timer = undefined;
  if (!due.size || busy) return;
  busy = true;
  const items = Object.fromEntries([...due].slice(0, 50));
  let again = 0;
  try {
    for (const [k, v] of Object.entries(items)) sent.set(k, [...(sent.get(k) ?? []), raw(v)].slice(-20));
    await post(items);
    for (const [k, v] of Object.entries(items)) if (due.get(k) === v) due.delete(k);
    again = due.size ? 60 : 0;
  } catch (x) {

    if (/^4(?!01|08|29)\d\d$/.test((x as Error)?.message ?? '')) { for (const [k, v] of Object.entries(items)) if (due.get(k) === v) due.delete(k); again = due.size ? 60 : 0; }
  } finally { busy = false; }
  if (again) plan(again);
}

export function receive(r: { s?: number; state?: Shared }): { news: Shared; first: boolean } | undefined {
  if (r.s == null || !r.state) return undefined;
  const first = at === 0;
  able = true; at = r.s;
  const news: Shared = {};
  for (const [k, v] of Object.entries(r.state)) {
    const was = sent.get(k), i = was?.lastIndexOf(raw(v)) ?? -1, mine = i >= 0; if (mine) sent.set(k, was!.slice(i));
    if (mine || (due.has(k) && !/^(seen:|fill:plan-)/.test(k))) continue;
    sent.delete(k);
    news[k] = v; heard.forEach((f) => f(k, v));
  }
  if (due.size) plan(0);
  return { news, first };
}

export const stash = () => ({ at, due: [...due] });
export function unstash(x?: Partial<ReturnType<typeof stash>>) { if (!x) return; if (typeof x.at === 'number') at = x.at; for (const [k, v] of x.due ?? []) if (!due.has(k)) due.set(k, v); }
export function forget() { at = 0; able = false; due.clear(); sent.clear(); clearTimeout(timer); timer = undefined; }

export const parts = (key: string) => { const i = key.indexOf(':'); return i < 0 ? [key, ''] as const : [key.slice(0, i), key.slice(i + 1)] as const; };
export const draftKey = (emp: EmpId) => `draft:${emp}`;
