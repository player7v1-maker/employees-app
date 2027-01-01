import { useSyncExternalStore } from 'react';
import * as api from './api';
import type { EmpId } from './employees';
import * as together from './together';

export type Pay = { t: string; d: string; a: number };
export type Stock = { c: string; t: string; have: number; rate: number; days: number; out: string; by?: string | null; qty: number; s: string };
export type Coming = { t: string; qty: number; from?: string | null; to: string; by: string; who: string; late: boolean };
export type Ad = { t: string; p: string; spend: number; orders: number; back: number; need: number | null; after: number | null; v: 'good' | 'even' | 'bad' | 'small' };
export type First = { k: string; t: string; emp: EmpId; plan?: string; d?: string; ask?: string };
export type Shop = {
  v: 1; at: number; built: string; labels?: number; hole?: string[]; first: First[]; stock: Stock[]; coming: Coming[];

  sell?: { t: string; n: number }[];
  day: { d: string; live: boolean; sales: number; orders: number; net: number; was: { sales: number; orders: number }; days: [string, number, number, number][] };
  month: { a: string; net: number; sales: number; orders: number; now: number[]; was: number[]; expect?: number };
  money: { bal: number; d: string; late: Pay[]; next: Pay[]; line: [string, number][]; low?: [string, number] | null };
  ads: { from: string; to: string; rows: Ad[] }; hours: { grid: number[][]; n: number };
  goods: { rows: { t: string; units: number; sales: number; net: number; each: number }[] };
};

type Mine = { goal?: number; gone?: Record<string, number> };
type State = { s?: Shop; mine: Mine; hide: boolean; busy: boolean; bad: boolean };
let now: State = { mine: {}, hide: false, busy: false, bad: false }, asked = 0;
const subs = new Set<() => void>(), set = (x: Partial<State>) => { now = { ...now, ...x }; subs.forEach((f) => f()); };
export const useShop = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => now, () => now);
const good = (x: unknown): x is Shop => { const s = x as Shop | undefined; return s?.v === 1 && !!s.day?.days?.length && !!s.month?.now?.length && Array.isArray(s.money?.line) && Array.isArray(s.stock) && Array.isArray(s.first); };

export async function refresh(force = false) {
  if (api.DEMO || now.busy || (!force && Date.now() - asked < 55_000)) return;
  asked = Date.now(); set({ busy: true });
  try { const text = await api.getShop(), s: unknown = text && JSON.parse(text); if (good(s)) set({ s, bad: false }); else set({ bad: true }); } catch { asked = Date.now() - 480_000; set({ bad: true }); } finally { set({ busy: false }); }
}
export const hide = (on: boolean) => set({ hide: on });
const keep = (mine: Mine) => { set({ mine }); if (!api.DEMO) together.tell('fill:shop', mine, 400); };
export const goal = (n?: number) => keep({ ...now.mine, goal: n });

export const dismiss = (k: string) => keep({ ...now.mine, gone: { ...Object.fromEntries(Object.entries(now.mine.gone ?? {}).filter(([, t]) => t > Date.now())), [k]: Date.now() + 3 * 86_400_000 } });
export const receive = (v: unknown) => { if (v && typeof v === 'object') set({ mine: v as Mine }); };
export const firsts = (x: State) => (x.s?.first ?? []).filter((f) => !((x.mine.gone?.[f.k] ?? 0) > Date.now()));

export const show = (s: Shop) => set({ s });
export const stash = () => ({ s: now.s, mine: now.mine, hide: now.hide });
export const unstash = (x?: Partial<ReturnType<typeof stash>>) => { if (x) set({ s: now.s ?? (good(x.s) ? x.s : undefined), mine: x.mine ?? {}, hide: !!x.hide }); };
export const forget = () => { asked = 0; set({ s: undefined, mine: {}, hide: false, bad: false }); };
