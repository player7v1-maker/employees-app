import native, { MORE } from '@modules/employee-call';
import type { EmpId } from './employees';
import { MOST, newId, type Photo } from './photo';
import { draftKey, tell } from './together';

export type Shared = { text: string; file?: Photo; more?: Photo[] };
let box: Shared | undefined;
export const shared = () => box;

export function discard() { if (MORE) for (const f of [box?.file, ...(box?.more ?? [])]) if (f) native?.forget(f.id).catch(() => {}); box = undefined; }

export function onShared(go: () => void) {
  if (typeof native?.takeShared !== 'function') return () => {};
  const check = async () => {
    const id = newId(), r = await native!.takeShared(id).catch(() => null);
    if (!r) return;
    discard();
    box = { text: r.text, file: r.uri ? { id: r.id ?? id, uri: r.uri, ...(r.name && { name: r.name }) } : undefined, more: r.more };
    go();
  };
  check();
  const s = native!.addListener('onShare', check);
  return () => s.remove();
}

export const drafts = new Map<EmpId, string>(), files = new Map<EmpId, Photo[]>();
const subs = new Set<(emp: EmpId) => void>();

export const onDraft = (f: (emp: EmpId) => void) => { subs.add(f); return () => { subs.delete(f); }; };

export function write(emp: EmpId, text: string, wait?: number) { if (text) drafts.set(emp, text); else drafts.delete(emp); tell(draftKey(emp), text.trim() ? text : null, wait); }
export function drafted(emp: EmpId, text: string) { if (text) drafts.set(emp, text); else drafts.delete(emp); subs.forEach((f) => f(emp)); }

export const stash = () => ({ drafts: [...drafts].filter(([, t]) => t.trim()), files: [...files] });
export const unstash = (x?: Partial<ReturnType<typeof stash>>) => { for (const [e, t] of x?.drafts ?? []) if (!drafts.has(e)) drafts.set(e, t); for (const [e, p] of x?.files ?? []) if (!files.has(e)) files.set(e, p); };

export function add(emp: EmpId, list: Photo[]) { if (!list.length) return; files.set(emp, [...(files.get(emp) ?? []), ...list].slice(0, MOST)); subs.forEach((f) => f(emp)); }

export function offer(x: Shared) { discard(); box = x; }
export function give(emp: EmpId) {
  if (!box) return;
  const text = [drafts.get(emp)?.trim(), box.text].filter(Boolean).join('\n');
  if (text) { write(emp, text); subs.forEach((f) => f(emp)); }
  if (box.file) add(emp, [box.file, ...(box.more ?? [])]);
  box = undefined;
}
