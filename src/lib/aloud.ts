import { useSyncExternalStore } from 'react';
import { getItemAsync, setItemAsync } from './vault';

const KEY = 'aloud', subs = new Set<() => void>();
let on = false;
getItemAsync(KEY).then((v) => { if (v === '1' && !on) { on = true; subs.forEach((f) => f()); } }, () => {});

export function setAloud(yes: boolean) {
  on = yes; subs.forEach((f) => f());
  setItemAsync(KEY, yes ? '1' : '0').catch(() => {});
}
export const useAloud = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => on);

export const readable = (m: { from: string; call?: number | null; card?: unknown; quiet?: boolean; room?: unknown; text: string }) => m.from === 'emp' && m.call == null && !m.card && !m.quiet && !m.room && /\p{L}/u.test(m.text);
