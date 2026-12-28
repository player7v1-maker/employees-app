import { useSyncExternalStore } from 'react';
import type { Message } from './api';
import type { Employee } from './employees';

export type Letter = { n: string; name: string; text: string };
export const MARK = String.fromCodePoint(0xe0024);
export const SEND = '✅ إرسال', LIMIT = 1500;

const one = (x: string): Letter[] => { const p = x.trim().match(/^رقم (\d+)(?:، ([^\n:]*))?: ([\s\S]*)$/u); return p ? [{ n: p[1], name: p[2] || `رقم ${p[1]}`, text: p[3].trim() }] : []; };

export const decided = (text: string) => text.split(MARK).slice(1).flatMap(one);

export function letters(m: Message): { what: string; note: string; all: Letter[] } | undefined {
  const [top, ...rest] = m.text.split(MARK);
  const all = rest.flatMap(one);
  if (!all.length || all.length !== rest.length) return undefined;
  const cut = top.indexOf('\n');
  return { what: (cut < 0 ? top : top.slice(0, cut)).trim(), note: cut < 0 ? '' : top.slice(cut).trim(), all };
}

const edits = new Map<string, string>(), off = new Set<string>(), subs = new Set<() => void>();
let version = 0;
const key = (e: Employee, l: Letter) => `${e.id} ${l.n} ${l.text}`;
const changed = () => { version++; subs.forEach((f) => f()); };
export const useLetters = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => version);
export const now = (e: Employee, l: Letter) => edits.get(key(e, l)) ?? l.text;
export const isOff = (e: Employee, l: Letter) => off.has(key(e, l));

export const going = (e: Employee, all: Letter[]) => (all.length === 1 ? all : all.filter((l) => !isOff(e, l)));
export const write = (e: Employee, l: Letter, text?: string) => { if (text === undefined || text === l.text) edits.delete(key(e, l)); else edits.set(key(e, l), text); changed(); };
export const drop = (e: Employee, l: Letter, yes: boolean) => { if (yes) off.add(key(e, l)); else off.delete(key(e, l)); changed(); };

export const stash = () => ({ edits: [...edits].slice(-40), off: [...off].slice(-40) });
export const unstash = (x?: { edits?: [string, string][]; off?: string[] }) => { for (const [k, v] of x?.edits ?? []) if (!edits.has(k)) edits.set(k, v); for (const k of x?.off ?? []) off.add(k); changed(); };

export const decision = (e: Employee, all: Letter[]) => [SEND, ...going(e, all).map((l) => `${MARK}رقم ${l.n}، ${l.name}: ${now(e, l).trim()}`)].join('\n\n');

export const editing: { at?: { e: Employee; m: Message; l: Letter; all: Letter[] } } = {};
