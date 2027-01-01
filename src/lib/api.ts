import { chart, CHART, type Chart } from './chart';
import { bare, form, FORM, type Form } from './form';
import { desk } from './desk';
import { employee, type EmpId } from './employees';
import { human } from './plan';
import type { Shared } from './together';

export type Message = {
  id: string;
  from: 'me' | 'emp';
  text: string;
  at: number;
  call?: number;
  need?: boolean;
  emp?: EmpId;
  to?: EmpId;
  photo?: string;
  name?: string;
  ask?: string;
  card?: boolean;
  loud?: boolean;
  more?: boolean;
  quiet?: boolean;
  room?: boolean;
  picks?: string[];
  many?: boolean;
  links?: Go[];
  charts?: Chart[];
  form?: Form;
  extra?: Attach[];
  quote?: Quote;
  status?: 'sending' | 'failed' | 'waiting';
};
export type Attach = { id: string; name?: string };

export type Quote = { text: string; mine?: boolean };

export type Go = { label: string; to: string };
const said = (m: Message) => !!m.text || !!m.photo || !!m.charts || !!m.form;

export const gist = (m: Message) => bare(m.text) || m.name || m.form?.title || m.charts?.map((c) => c.title).join('، ') || 'صورة';
export const isCall = (m: Message) => m.call != null && !said(m);
export const isSpoken = (m: Message) => m.call != null && said(m) && !m.room;
export type ChatRow = { emp: EmpId; last?: Message; unread: number };

export const BASE = desk?.base ?? 'https://__HOST__/calls';

export let DEMO = process.env.EXPO_PUBLIC_DEMO === '1';
export const setDemo = () => { DEMO = true; };

let token = '';
export const setToken = (t: string) => { token = t; };
export const getToken = () => token;

export class AuthError extends Error {}

async function req<T>(path: string, init: RequestInit = {}, timeout = 40_000): Promise<T> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeout);

  if (init.signal?.aborted) stop.abort(); else init.signal?.addEventListener('abort', () => stop.abort());
  try {
    const r = await fetch(BASE + path, { ...init, signal: stop.signal, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
    if (r.status === 401) throw new AuthError();
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

let turn: Promise<unknown> = Promise.resolve();
export const album = <T,>(f: () => Promise<T>): Promise<T> => { const p = turn.then(f); turn = p.catch(() => {}); return p; };
const post = <T,>(path: string, body: object) => req<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 15_000);

export const hide = (s: string) => [...s].map((c) => String.fromCodePoint(0xe0000 + c.charCodeAt(0))).join('');

export const HINT = 'رد بـ«موافق» أو «لا».';
type Tags = Pick<Message, 'text' | 'to' | 'photo' | 'name' | 'ask' | 'card' | 'picks' | 'many' | 'links' | 'charts' | 'form' | 'extra' | 'quote' | 'more' | 'loud' | 'room'> & { bye?: boolean };

const QUOTE = /^↪️ رد على (كلامك|كلامي): «([^\n]*)»\n?/u, EXTRA = /\n🖇️ ([\u{e0061}-\u{e007a}]+)(?:📷|📎 ([^\n]+))/gu;
const letters = (s: string) => [...s].map((c) => String.fromCharCode(c.codePointAt(0)! - 0xe0000)).join('');

export function untag(raw: string, mine = false): Tags {
  const extra: Attach[] = [], t = read(raw.replace(EXTRA, (_, id: string, name?: string) => { extra.push({ id: letters(id), ...(name && { name: name.trim() }) }); return ''; }), mine);
  const q = t.text.match(QUOTE);
  return { ...t, ...(extra.length && { extra }), ...(q && { text: t.text.slice(q[0].length), quote: { text: q[2], ...(q[1] === 'كلامي' && { mine: true }) } }) };
}
function read(raw: string, mine: boolean): Tags {
  let tag = '', ask = '', text = '', bye = false, on = false, loud = false, room = false;
  for (const c of raw) { const n = c.codePointAt(0)! - 0xe0000; if (n > 96 && n < 123) tag += String.fromCharCode(n); else if (n > 47 && n < 58) ask += String.fromCharCode(n); else if (n === 0x23) bye = true; else if (n === 0x25) on = true; else if (n === 0x26) loud = true; else if (n === 0x2b) room = true; else text += c; }
  const more: Partial<Tags> = { ...(ask && { ask }), ...(bye && { bye }), ...(on && { more: true }), ...(loud && { loud }), ...(room && { room }) };
  if (ask && text.trimEnd().endsWith(HINT)) { more.card = true; text = text.trimEnd().slice(0, -HINT.length).trimEnd(); }
  for (let p; !mine && (p = text.match(/(?:^|\n)(↩️|☑️|🔘) ([^\n]+)\s*$/u)); text = text.slice(0, p.index).trimEnd()) {
    const all = p[2].split('|').map((x) => x.trim()).filter(Boolean);
    if (p[1] === '🔘') {
      const go = all.flatMap((x) => { const i = x.indexOf(' = '), to = x.slice(i + 3); return i > 0 && (/^(https:\/\/|tel:\+)\S+$/.test(to) || to === 'files' || employee(to.replace(/^call:/, ''))) ? [{ label: x.slice(0, i), to }] : []; });
      if (!go.length) break;
      more.links = go;
    } else if (all.length > 1) { more.picks = all; if (p[1] === '☑️') more.many = true; } else break;
  }
  const lines = text.split('\n'), charts = mine ? [] : lines.flatMap((l) => (CHART.test(l) ? chart(l) ?? [] : []));
  if (charts.length) { more.charts = charts; text = lines.filter((l) => !CHART.test(l) || !chart(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim(); }
  if (!mine && text.includes('🗓️ ')) text = text.split('\n').map((l) => human(l.trim()) ?? l).join('\n');
  const ask4 = mine ? undefined : text.split('\n').find((l) => FORM.test(l)), list = ask4 && form(ask4);
  if (list) { more.form = list; text = text.replace(ask4, '').replace(/\n{3,}/g, '\n\n').trim(); }
  if (!tag) return { text, ...more };
  if (!mine && employee(tag)) return { text, to: tag as EmpId, ...more };
  const file = text.match(/^📎\s*([^\n]*)\n?([\s\S]*)$/u);

  return file ? { text: file[2], photo: tag, name: file[1].trim() || 'ملف', ...more } : { text: text.replace(/^📷\s*/u, ''), photo: tag, ...more };
}

export function mirror<T extends Message>(m: T): T[] {
  if (m.call !== 0 || m.from !== 'emp') return [m];
  const c = m.text.codePointAt(0);
  return !m.text || c === 0xe0021 || c === 0xe0022 ? [] : [m];
}

export const copied = (m: Message) => !!m.quiet || (m.from === 'me' && m.id.startsWith('re-'));

export const YES = '✅ موافق', NO = '❌ لا';

export const attached = (m: Pick<Message, 'photo' | 'name' | 'extra'>): Attach[] => (m.photo ? [{ id: m.photo, name: m.name }, ...(m.extra ?? [])] : []);
export const withFile = ({ id, name }: Attach, text: string) => `${hide(id)}${name ? `📎 ${name}\n` : '📷 '}${text}`.trim();

const plain = (s: string) => s.replace(/[\u{e0000}-\u{e007f}\ud800-\udfff]/gu, '');

export function wire(m: Pick<Message, 'text' | 'photo' | 'name' | 'extra' | 'quote' | 'ask'>) {
  const body = `${m.quote ? `↪️ رد على ${m.quote.mine ? 'كلامي' : 'كلامك'}: «${plain(m.quote.text)}»\n` : ''}${m.ask ? m.text.replace(/[\ud800-\udfff]/gu, '') : plain(m.text)}`, [first, ...rest] = attached(m);
  if (!first) return m.ask ? hide(m.ask) + body : body.trim();
  return withFile(first, body) + rest.map((f) => `\n🖇️ ${hide(f.id)}${f.name ? `📎 ${f.name}` : '📷'}`).join('');
}

export const quoted = (m: Message): Quote => { const s = gist(m).replace(/[*_#`]/g, '').replace(/[«»]/g, '"').replace(/\s+/g, ' ').trim(); return { text: s.length > 110 ? `${s.slice(0, 108).replace(/[\ud800-\udbff]$/, '')}…` : s, ...(m.from === 'me' && { mine: true }) }; };

export async function ask2read(emp: EmpId, text: string) {
  const bad = () => { throw new Error('ما قدرت أشغل الرد، جرب مرة ثانية.'); };
  const { id } = await req<{ id: string }>(`/api/turn?emp=${emp}&hello=0`, { method: 'POST', body: `READ\n${text}` }, 10_000).catch(bad);
  const { events } = await req<{ events: { type: string; text?: string }[] }>(`/api/events?id=${id}&after=0`, {}, 12_000).catch(bad);
  if (events[0]?.type !== 'done') throw new Error(events[0]?.text || 'ما قدرت أشغل الرد، جرب مرة ثانية.');
}

export const getPhoto = (id: string) => album(async () => {
  const { id: turn } = await req<{ id: string }>('/api/turn?emp=album&hello=0', { method: 'POST', body: `GIVE\n${id}` }, 15_000);
  const { events } = await req<{ events: { type: string; text?: string }[] }>(`/api/events?id=${turn}&after=0`, {}, 45_000);
  const got = events[0];
  if (got?.type !== 'done' || !got.text?.startsWith('data:image/')) throw new Error(got?.text || 'ما وصلت الصورة');
  return got.text;
});

export const hello = (version: string) => album(() => req(`/api/turn?emp=album&hello=0`, { method: 'POST', body: `APP\n${version}` }, 15_000)).then(() => {}, () => {});

export const planned = (text: string) => album(() => req(`/api/turn?emp=album&hello=0`, { method: 'POST', body: `APP\nPLAN ${text}` }, 15_000));

export const hurry = (emp: EmpId) => album(() => req(`/api/turn?emp=album&hello=0`, { method: 'POST', body: `APP\nNOW ${emp}` }, 15_000));

export const getShop = () => album(async () => {
  const { id } = await req<{ id: string }>('/api/turn?emp=album&hello=0', { method: 'POST', body: 'APP\nSHOP' }, 15_000);
  const { events } = await req<{ events: { type: string; text?: string }[] }>(`/api/events?id=${id}&after=0`, {}, 60_000);
  if (events[0]?.type !== 'done') throw new Error(events[0]?.text || 'ما وصلت الأرقام');
  return events[0].text ?? '';
});

export async function brief(at: string) {
  if (DEMO) return;
  const { id } = await req<{ id: string }>('/api/turn?emp=wafi&hello=0', { method: 'POST', body: `BRIEF\n${at || 'off'}` }, 10_000);
  const { events } = await req<{ events: { type: string; text?: string }[] }>(`/api/events?id=${id}&after=0`, {}, 12_000);
  if (events[0]?.type !== 'done' || events[0].text !== (at || 'off')) throw new Error();
}

export type Sync = { rev: number; pc: boolean; thinking: EmpId[]; messages: (Message & { emp: EmpId })[]; s?: number; state?: Shared; hush?: boolean };
export type Device = { id: string; name: string; at: number; used: number; me?: boolean };

export const pair = (code: string) => post<{ token: string }>('/api/pair', { code, name: desk?.name ?? 'الآيفون' });

export const devices = () => req<{ devices: Device[] }>('/api/devices', {}, 15_000).then((r) => r.devices);
export const linkCode = () => post<{ code: string }>('/api/code', {}).then((r) => r.code);
export const unlink = (id: string) => post<{ ok: boolean }>(`/api/unlink?id=${id}`, {});
export const share = (items: Shared) => post<{ ok: true }>('/api/state', items);

export const sync = (rev: number, now = false, signal?: AbortSignal, s = 0, front = false) => req<Sync>(`/api/sync?rev=${rev}&s=${s}${front ? '&front=1' : ''}${now ? '&now=1' : ''}`, { signal });
export const send = (emp: EmpId, id: string, text: string) => post<{ ok: true }>('/api/send', { emp, id, text });
