import { useSyncExternalStore } from 'react';
import { EMPLOYEES, type EmpId } from './employees';
import * as together from './together';
import { clock } from './time';

export type Task = {
  id: string; t: string;
  d?: string;
  h?: number;
  r?: number;
  b?: string;
  e?: EmpId;
  done?: number; u: number; x?: 1;
};
const KEYS = 8, KEEP = 40 * 86_400_000, OFF = 'off-', all = new Map<string, Task>(), subs = new Set<() => void>();
let shot: Task[] = [], share = true;
const now = () => Date.now();
const bucket = (id: string) => { let n = 0; for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n % KEYS; };

const FULL = 11_000;
function pack(n: number) {
  let plan = [...all.values()].filter((t) => bucket(t.id) === n), long = JSON.stringify(plan).length;
  if (long > FULL) { const out = new Set<Task>(); for (const t of plan.filter((x) => x.x || x.done).sort((a, b) => a.u - b.u)) { if (long <= FULL) break; long -= JSON.stringify(t).length + 1; out.add(t); } plan = plan.filter((t) => !out.has(t)); }
  return { plan: plan.sort((a, b) => (a.id < b.id ? -1 : 1)) };
}
const draw = () => { shot = [...all.values()].filter((t) => !t.x); subs.forEach((f) => f()); };
const push = (ids: Iterable<string>) => { if (share) for (const n of new Set([...ids].map(bucket))) together.tell(`fill:plan-${n}`, pack(n), 60); };

export const alone = () => { share = false; };

export function put(...list: (Omit<Task, 'u'> & { u?: number })[]) {
  for (const t of list) all.set(t.id, JSON.parse(JSON.stringify({ ...t, u: t.u ?? Math.max(now(), (all.get(t.id)?.u ?? 0) + 1) })));
  push(list.map((t) => t.id)); draw();
}
export const newId = () => now().toString(36) + Math.random().toString(36).slice(2, 7);

export function edit(id: string, how: Partial<Task>) { const t = all.get(id); if (!t) return; put({ ...t, ...('d' in how || 'r' in how ? { b: undefined } : {}), ...how, u: undefined }); return t; }
export const drop = (id: string) => { const t = all.get(id); if (t) put({ id, t: t.t, x: 1 }); return t; };
export const restore = (list: Task[]) => put(...list.map((t) => ({ ...t, u: undefined })));

export function tick(t: Task) {
  if (t.done) return edit(t.id, { done: undefined });
  if (!t.r || !t.d) return edit(t.id, { done: now() });
  put(...turn(t, now()).map((x) => ({ ...x, u: undefined })));
  return t;
}

function turn(t: Task, done: number): Task[] {
  const k = key(new Date(done)); let d = t.d!; do d = after(t, d); while (d <= k);
  return [{ ...t, d, b: t.b ?? t.d }, { ...t, id: `${t.id}-${t.d}`, r: undefined, b: undefined, done }];
}

export function receive(key: string, v: unknown) {
  const got = (v as { plan?: Task[] } | null)?.plan, n = +key.slice(5); if (!Array.isArray(got)) return false;
  const theirs = new Map(got.map((t) => [t.id, t.u])); let changed = false;
  for (const t of got) if (typeof t?.id === 'string' && typeof t.u === 'number' && t.u > (all.get(t.id)?.u ?? 0)) { all.set(t.id, t); changed = true; }
  if (pack(n).plan.some((t) => (theirs.get(t.id) ?? 0) < t.u)) together.tell(`fill:plan-${n}`, pack(n), 60);
  if (changed) draw();
  return changed;
}

export const offer = (has: (k: string) => boolean) => push([...all.keys()].filter((id) => !has(`fill:plan-${bucket(id)}`)));
export const stash = () => [...all.values()];
export function unstash(x?: Task[]) {

  for (const t of Array.isArray(x) ? x : []) if (t?.id && !((t.x || t.done) && now() - t.u > KEEP) && !(all.get(t.id)?.u! >= t.u)) all.set(t.id, t);
  draw();
}
export const forget = () => { all.clear(); draw(); };
const watch = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const onPlan = watch;
export const usePlan = () => useSyncExternalStore(watch, () => shot, () => shot);
export const tasks = () => shot.filter((t) => !t.id.startsWith(OFF));

const two = (n: number) => String(n).padStart(2, '0');
export const key = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const date = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const today = () => key(new Date());
export const plus = (k: string, n: number) => { const d = date(k); d.setDate(d.getDate() + n); return key(d); };
export const gap = (a: string, b: string) => Math.round((date(b).getTime() - date(a).getTime()) / 86_400_000);

const next = (k: string, r: number) => { if (r !== 30) return plus(k, r); const d = date(k), n = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(n, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return key(d); };

export function after(t: Pick<Task, 'd' | 'r' | 'b'>, k: string) {
  const b = t.b ?? t.d!;
  if (t.r === 7) return plus(k, (date(b).getDay() - date(k).getDay() + 7) % 7 || 7);
  if (t.r !== 30) return plus(k, t.r!);
  const here = date(k), n = date(b).getDate(), on = (m: number) => { const end = new Date(here.getFullYear(), here.getMonth() + m + 1, 0); end.setDate(Math.min(n, end.getDate())); return key(end); };
  return on(0) > k ? on(0) : on(1);
}
export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const month = (k: string) => MONTHS[date(k).getMonth()];

export function name(k: string) { const n = gap(today(), k); return n === 0 ? 'اليوم' : n === 1 ? 'بكرة' : n === -1 ? 'أمس' : n > 1 && n < 7 ? DAYS[date(k).getDay()] : `${DAYS[date(k).getDay()]} ${date(k).getDate()} ${month(k)}`; }
export const at = (h: number) => clock(new Date(2026, 0, 1, Math.floor(h / 60), h % 60).getTime() / 1000);
export const when = (t: Pick<Task, 'd' | 'h'>) => [t.d ? name(t.d) : '', t.h != null ? at(t.h) : ''].filter(Boolean).join(' ');
export const REPEAT: Record<number, string> = { 1: 'كل يوم', 7: 'كل أسبوع', 30: 'كل شهر' };

export function off(list: Task[], k: string) { const one = list.find((t) => t.id === OFF + k), week = list.find((t) => t.id === `${OFF}w${date(k).getDay()}`); return one ? one.t === '1' : week?.t === '1'; }
export const setOff = (k: string, on: boolean, weekly = false) => { if (weekly) { put({ id: `${OFF}w${date(k).getDay()}`, t: on ? '1' : '0' }); if (all.has(OFF + k)) drop(OFF + k); } else put({ id: OFF + k, t: on ? '1' : '0' }); };

const order = (a: Task, b: Task) => +!!a.done - +!!b.done || (a.h ?? 1440) - (b.h ?? 1440) || (a.id < b.id ? -1 : 1);
export type Shown = Task & { ghost?: boolean };

export function dayOf(list: Task[], k: string): Shown[] {
  const real = list.filter((t) => t.d === k && !t.id.startsWith(OFF)), ghosts = list.filter((t) => t.r && t.d && !t.done && t.d < k && k > today()).flatMap((t) => { let d = t.d!; for (let i = 0; d < k && i < 400; i++) d = after(t, d); return d === k ? [{ ...t, d: k, ghost: true }] : []; });
  return [...real, ...ghosts].sort(order);
}
export const late = (list: Task[]) => list.filter((t) => t.d && t.d < today() && !t.done).sort((a, b) => (a.d! < b.d! ? -1 : a.d! > b.d! ? 1 : order(a, b)));
export const loose = (list: Task[]) => list.filter((t) => !t.d && !t.done && !t.id.startsWith(OFF)).sort((a, b) => a.u - b.u);

export function coming(list: Task[], time = new Date()) {
  const k = key(time), m = time.getHours() * 60 + time.getMinutes(), open = [...dayOf(list, k), ...dayOf(list, plus(k, 1))].filter((t) => !t.done);
  const timed = open.find((t) => t.h != null && (t.d! > k || t.h >= m)); if (!timed) return undefined;
  return { t: timed, in: gap(k, timed.d!) * 1440 + timed.h! - m };
}

export function spread(list: Task[]) {
  const old = late(list), days = Array.from({ length: 7 }, (_, i) => plus(today(), i)).filter((k) => !off(list, k)); if (!days.length) days.push(today());
  const load = new Map(days.map((k) => [k, dayOf(list, k).filter((t) => !t.done).length]));
  put(...old.map((t) => { const k = days.reduce((a, b) => (load.get(b)! < load.get(a)! ? b : a)); load.set(k, load.get(k)! + 1); return { ...t, d: k, ...(t.r && { b: t.b ?? t.d }), u: undefined }; }));
  return old;
}

const L = '\\u0621-\\u064A', W = (s: string) => new RegExp(`(?<![${L}0-9])(?:${s})(?![${L}0-9])`), P = '(?:في\\s+|ب)?(?:يوم\\s+)?';
const WEEK = ['[اأ]حد', '[اإ]?ثنين', 'ثلاثاء?', '[اأ]ربعاء?', 'خميس', 'جمعة|جمعه', 'سبت'];
const COUNT: Record<string, number> = { وحدة: 1, واحدة: 1, ثنتين: 2, اثنين: 2, ثلاث: 3, أربع: 4, اربع: 4, خمس: 5, ست: 6, سبع: 7, ثمان: 8, ثمانية: 8, تسع: 9, عشر: 10, احدعش: 11, اثنعش: 12, اطنعش: 12 };

const PART = '(?:ال)?(?:صبح|صباح|فجر|ضحى|ظهر|عصر|مغرب|مساء?|عشاء?|ليل)|الليلة|صباحا|مساء|ص|م';
const hour = (h: number, m: number, part = '') => { if (h > 24 || m > 59) return undefined; const am = /صب|فجر|ضحى|^ص$/.test(part), pm = /ظهر|عصر|مغرب|مسا|عشا|ليل|^م$/.test(part); if (h === 24) h = 0; if (h <= 12) { if (am) h = h % 12; else if (/ليل/.test(part) && (h === 12 || h < 5)) h = h % 12 + 24; else if (/مسا/.test(part) && h === 12) h = 24; else if (pm) h = /ظهر/.test(part) && h > 9 ? h : h % 12 + 12; else if (h < 7) h += 12; } return h * 60 + m; };

export function parse(raw: string, base = new Date()): Pick<Task, 't' | 'd' | 'h' | 'r'> {
  let s = raw.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/\s+/g, ' ').trim(), d: string | undefined, h: number | undefined, r: number | undefined, tonight = false, loose = false;
  const now = key(base), full = s, take = (re: RegExp, f: (m: RegExpMatchArray) => boolean | void) => { const m = s.match(re); if (m && f(m) !== false) { s = `${s.slice(0, m.index)} ${s.slice(m.index! + m[0].length)}`; return true; } return false; };
  const wd = (i: number, soon = true) => { const n = (i - base.getDay() + 7) % 7; return plus(now, n || (soon ? 0 : 7)); };
  take(W(`كل\\s+(?:يوم\\s+)?(?:ال)?(${WEEK.join('|')})`), (m) => { r = 7; d = wd(WEEK.findIndex((x) => new RegExp(`^(?:${x})$`).test(m[1]))); }) || take(W('كل\\s+يوم|يوميا|يوميًا'), () => { r = 1; d = now; }) || take(W('كل\\s+[اأ]سبوع'), () => { r = 7; d = now; }) || take(W('كل\\s+شهر'), () => { r = 30; d = now; });
  if (r === 30) take(W('يوم\\s+(\\d{1,2})'), (m) => { d = nth(+m[1]); return !!d; });
  function nth(n: number, mo?: number, y?: number) { if (n < 1 || n > 31) return undefined; const x = new Date(y ?? base.getFullYear(), mo ?? base.getMonth(), n); if (mo == null) { for (let i = 0; i < 4; i++) { const t = new Date(base.getFullYear(), base.getMonth() + i, n); if (t.getDate() === n && key(t) >= now) return key(t); } return undefined; } if (x.getDate() !== n) return undefined; if (y == null && key(x) < now) x.setFullYear(x.getFullYear() + 1); return key(x); }
  if (!r) take(W(`${P}(?:بعد\\s+(?:بكر[ةهاى]|باكر))`), () => { d = plus(now, 2); }) || take(W('بكر[ةهاى]|باكر'), () => { d = plus(now, 1); }) || take(W('الليلة'), () => { d = now; h = 21 * 60; tonight = true; }) || take(W('اليوم'), () => { d = now; loose = true; })
    || take(W('بعد\\s+(?:(\\d{1,3})\\s+)?(يوم|يومين|[اأ]يام|[اأ]سبوع|[اأ]سبوعين|[اأ]سابيع|شهر)'), (m) => { const n = +(m[1] ?? 1); d = m[2] === 'شهر' ? next(now, 30) : plus(now, m[2] === 'يومين' ? 2 : /سبوعين/.test(m[2]) ? 14 : /سب|ساب/.test(m[2]) ? 7 * n : n); })
    || take(W(`${P}(\\d{1,2})\\s*(?:/|-)\\s*(\\d{1,2})(?:\\s*(?:/|-)\\s*(20\\d\\d))?`), (m) => { d = +m[2] <= 12 ? nth(+m[1], +m[2] - 1, m[3] ? +m[3] : undefined) : undefined; return !!d; })
    || take(W(`${P}(\\d{1,2})\\s+(${MONTHS.map((x) => x.replace(/^أ/, '[اأإ]')).join('|')})`), (m) => { d = nth(+m[1], MONTHS.findIndex((x) => x.replace(/^أ/, 'ا') === m[2].replace(/^[أإ]/, 'ا'))); return !!d; })
    || take(W(`(قبل\\s+|من\\s+|إلى\\s+|الى\\s+|لين\\s+|كان\\s+)?(?:(?:في\\s+)?يوم\\s+(?:ال)?|ال)(${WEEK.join('|')})(\\s+(?:الجاي|الجاية|القادم|القادمة))?`), (m) => { if (m[1] && !/^قبل/.test(m[1])) return false; d = wd(WEEK.findIndex((x) => new RegExp(`^(?:${x})$`).test(m[2])), !m[3]); return !m[1]; })
    || take(W('يوم\\s+(\\d{1,2})'), (m) => { d = nth(+m[1]); return !!d; });
  const num = `(\\d{1,2}|${Object.keys(COUNT).join('|')})(?::(\\d\\d))?(\\s+و?\\s*(?:نص|ربع|ثلث))?`, val = (m: RegExpMatchArray) => hour(COUNT[m[1]] ?? +m[1], m[2] ? +m[2] : /نص/.test(m[3] ?? '') ? 30 : /ربع/.test(m[3] ?? '') ? 15 : /ثلث/.test(m[3] ?? '') ? 20 : 0, m[4] || (tonight ? 'ليل' : ''));
  const timed = (m: RegExpMatchArray) => { const x = val(m); if (x == null) return false; h = x;
    const time = base.getHours() * 60 + base.getMinutes(); if (loose && !m[4] && h < 720 && h <= time && h + 720 > time) h += 720; };
  take(W(`(?:على\\s+|في\\s+)?(?:الساعة|الساعه|ساعة)\\s+${num}(?:\\s*(${PART}))?`), timed) || take(W(`(?:على\\s+|في\\s+)?${num}\\s*(${PART})`), timed) || take(W('(?:على\\s+|في\\s+)?(\\d{1,2}):(\\d\\d)()()'), timed)
    || take(W(`(?:على\\s+|في\\s+)?(\\d{1,2})()(\\s+و\\s*(?:نص|ربع|ثلث))()`), timed)
    || take(W(d ? '(?:بعد\\s+)?(?:ال)(صبح|ظهر|عصر|مغرب|عشاء?|ليل)' : 'بعد\\s+(?:ال)(صبح|ظهر|عصر|مغرب|عشاء?|ليل)'), (m) => { h = 60 * { صبح: 10, ظهر: 13, عصر: 16, مغرب: 18, ليل: 21 }[m[1] as 'صبح']! || 1200; });
  if (h != null && h >= 1440) { h -= 1440; d = d ? plus(d, 1) : undefined; }
  if (h != null && !d) d = h > base.getHours() * 60 + base.getMinutes() ? now : plus(now, 1);
  s = s.replace(/\s+/g, ' ').replace(/^[\s،,.:-]+|[\s،,:-]+$/g, '').replace(/\s+(?:في|على|يوم|بـ)$/, '').replace(/\s+([،,.])/g, '$1').trim();
  return JSON.parse(JSON.stringify({ t: s || full, d, h, r }));
}

export function write(raw: string, day?: string) { const made = raw.split('\n').map((x) => x.replace(/^[\s•*\-–]+/, '').trim()).filter(Boolean).slice(0, 40).map((x) => { const p = parse(x); return { id: newId(), ...p, t: p.t.slice(0, 300), d: p.d ?? day }; }); put(...made); return made; }

const LINE = /^🗓️ (?:(\d{4}-\d\d-\d\d)(?: (\d\d):(\d\d))?|(بدون يوم|تم|احذف)) \| (.+)$/u;
const flat = (s: string) => s.replace(/[\u064B-\u0652ـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\u0621-\u064A0-9a-zA-Z]+/g, ' ').trim().toLowerCase();

export const human = (line: string) => { const m = line.match(LINE); if (!m) return undefined; return `🗓️ ${m[4] === 'تم' ? 'خلصت' : m[4] === 'احذف' ? 'انشالت من أيامك' : m[4] ?? when({ d: m[1], h: m[2] ? +m[2] * 60 + +m[3] : undefined })}: ${m[5]}`; };

export function fromTeam(m: { id: string; text: string; at: number; from: string }) {
  if (m.from !== 'emp' || !m.text.includes('🗓️') || now() / 1000 - m.at > 30 * 86_400) return;
  const u = Math.round(m.at * 1000);
  m.text.split('\n').forEach((line, i) => {
    const x = line.trim().replace(/[\u{e0000}-\u{e007f}]/gu, '').match(LINE); if (!x) return;
    const id = `${m.id.slice(0, 40)}-${i}`, t = x[5].trim().slice(0, 300), same = tasks().find((o) => !o.done && flat(o.t) === flat(t)); if (all.has(id) || (same && same.u >= u)) return;
    if (!same && [...all.values()].some((o) => (o.done || o.x) && o.u >= u && flat(o.t) === flat(t))) return;
    if (x[4] === 'تم' || x[4] === 'احذف') { if (same) put(...(x[4] !== 'تم' ? [{ id: same.id, t: same.t, x: 1 as const, u }] : same.r && same.d ? turn(same, u).map((o) => ({ ...o, u })) : [{ ...same, done: u, u }])); return; }
    put({ ...(same ?? { id, t }), d: x[1], h: x[2] ? +x[2] * 60 + +x[3] : undefined, b: undefined, u });
  });
}

export function brief(list = tasks()) {
  const line = (t: Shown) => `${t.d ? `${t.d} ${DAYS[date(t.d).getDay()]}` : 'بدون يوم'}${t.h != null ? ` ${two(Math.floor(t.h / 60))}:${two(t.h % 60)}` : ''} | ${t.t}${t.r ? ` (${REPEAT[t.r]})` : ''}${t.e ? ` (عند ${EMPLOYEES.find((e) => e.id === t.e)?.name})` : ''}`;
  const k = today(), days = Array.from({ length: 14 }, (_, i) => plus(k, i)), rest = days.filter((d) => off(shot, d)), more = list.filter((t) => t.d && t.d > days[13] && !t.done).sort((a, b) => (a.d! < b.d! ? -1 : 1)), old = late(list), free = loose(list);
  return [old.length && `متأخر:\n${old.map(line).join('\n')}`, `الجاي:\n${[...days.flatMap((d) => dayOf(list, d).filter((t) => !t.done && !(t.ghost && t.r === 1))), ...more].map(line).join('\n') || 'ما فيه شي'}`, free.length && `بدون يوم:\n${free.map(line).join('\n')}`, rest.length && `إجازته: ${rest.join('، ')}`].filter(Boolean).join('\n\n').slice(0, 9000);
}
