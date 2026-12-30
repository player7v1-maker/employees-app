import type { Message, Sync } from './api';
import type { EmpId } from './employees';
import type { Works } from './steps';

export type Job = { id: string; at: number };
export type Jobs = Partial<Record<EmpId, Job[]>>;
const OPEN = 're-work-', LIMIT = 3 * 3600, KEEP = 4 * 86_400;

export function track(jobs: Jobs = {}, rows: Sync['messages'], now = Date.now() / 1000): Jobs {
  const done = new Set(rows.filter((m) => m.from === 'emp').map((m) => m.id)), next: Jobs = {};
  const add = (emp: EmpId, j: Job) => { if (!done.has(`re-${j.id}`) && now - j.at < KEEP && !next[emp]?.some((x) => x.id === j.id)) (next[emp] ??= []).push(j); };
  for (const [emp, list] of Object.entries(jobs)) for (const j of list!) add(emp as EmpId, j);
  for (const m of rows) if (m.from === 'emp' && m.id.startsWith(OPEN)) add(m.emp, { id: m.id.slice(OPEN.length), at: m.at });
  return next;
}
export const open = (list?: Job[], works?: Works) => (list ?? []).filter((j) => Date.now() / 1000 - Math.max(j.at, works?.[j.id]?.steps.at(-1)?.at ?? 0) < LIMIT);

export function queued(list: Message[] = [], thinking: boolean): Set<string> {
  if (!thinking) return new Set();
  const now = Date.now() / 1000, ids = new Set(list.map((m) => m.id));
  const mine = list.slice(-40).filter((m) => m.from === 'me' && m.call == null && !m.ask && !m.status?.match(/failed|waiting/) && now - m.at < 900 && !ids.has(`re-${m.id}`));
  return new Set(mine.slice(1).map((m) => m.id));
}

export type Next = { text: string; tone: 'need' | 'work' | 'done' };
export function next(m: Message, newest: boolean, answered: boolean, tasks: number): Next | undefined {
  if (m.from !== 'emp' || m.card || m.call != null || m.to) return undefined;
  if (m.need) return answered ? { text: 'جاوبته', tone: 'done' } : { text: 'ينتظر ردك', tone: 'need' };
  if (newest && tasks) return undefined;
  if (m.id.startsWith(OPEN)) return undefined;
  if (newest && m.more && Date.now() / 1000 - m.at < LIMIT) return { text: 'باقي يشتغل، ويرسل لك لما يخلص', tone: 'work' };
  if (m.more) return undefined;
  const reply = m.id.startsWith('re-');
  if (newest && reply && /(أرجع|ارجع|أرجعلك|راجع) ?(لك|لك بالنتيجة|لك بعدين)|أشوف الحين|أتابع/.test(m.text)) return { text: 'قال يرجع لك، تأكد إنه بدأ', tone: 'need' };
  if (newest && m.form) return undefined;
  return newest ? { text: `${reply ? 'خلص' : 'للعلم'}، ما ينتظر منك شي`, tone: 'done' } : reply ? { text: 'خلص', tone: 'done' } : undefined;
}
