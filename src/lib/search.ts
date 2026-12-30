import { attached, type Message } from './api';
import { spell } from './chart';
import { EMPLOYEES, type Employee, type EmpId } from './employees';
import { visible } from './store';

const SAME: Record<string, string> = { أ: 'ا', إ: 'ا', آ: 'ا', ٱ: 'ا', ى: 'ي', ئ: 'ي', ؤ: 'و', ة: 'ه' };
const simple = (s: string) => s.toLowerCase().replace(/[أإآٱىئؤة]/g, (c) => SAME[c]).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
const SKIP = /[\u064B-\u065F\u0670\u0640]/g;
const cache = new WeakMap<Message, string>();

export const whole = (m: Message) => [...attached(m).map((f) => f.name), m.text, ...(m.charts ?? []).map(spell), m.form?.title, ...(m.form?.rows ?? []).map((r) => `${r.top} ${r.sub ?? ''}`)].filter(Boolean).join('، ');
const plain = (m: Message) => { let s = cache.get(m); if (s === undefined) { s = simple(whole(m)).replace(SKIP, ''); cache.set(m, s); } return s; };

export type Hit = { e: Employee; m: Message };

export function search(chats: Partial<Record<EmpId, Message[]>>, q: string, limit = 80): Hit[] {
  const words = simple(q).replace(SKIP, '').split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return EMPLOYEES.flatMap((e) => visible(chats[e.id]).filter((m) => plain(m) && words.every((w) => plain(m).includes(w))).map((m) => ({ e, m }))).sort((a, b) => b.m.at - a.m.at).slice(0, limit);
}

export function around(text: string, q: string): [string, string, string] {
  const one = text.replace(SKIP, '').replace(/\s+/g, ' '), low = simple(one), word = simple(q).replace(SKIP, '').split(/\s+/).filter(Boolean)[0] ?? '';
  const i = word ? low.indexOf(word) : -1;
  if (i < 0) return [one, '', ''];
  const from = i > 34 ? one.indexOf(' ', i - 28) + 1 || i : 0;
  return [(from ? '…' : '') + one.slice(from, i), one.slice(i, i + word.length), one.slice(i + word.length)];
}
