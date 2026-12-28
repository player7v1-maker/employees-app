import native, { MORE } from '@modules/employee-call';
import type { EmpId } from './employees';
import { newId, type Photo } from './photo';

export type Shared = { text: string; file?: Photo };
let box: Shared | undefined;
export const shared = () => box;

export function discard() { if (box?.file && MORE) native?.forget(box.file.id).catch(() => {}); box = undefined; }

export function onShared(go: () => void) {
  if (typeof native?.takeShared !== 'function') return () => {};
  const check = async () => {
    const id = newId(), r = await native!.takeShared(id).catch(() => null);
    if (!r) return;
    box = { text: r.text, file: r.uri ? { id, uri: r.uri, ...(r.name && { name: r.name }) } : undefined };
    go();
  };
  check();
  const s = native!.addListener('onShare', check);
  return () => s.remove();
}

export const drafts = new Map<EmpId, string>(), files = new Map<EmpId, Photo[]>();
export function give(emp: EmpId) {
  if (!box) return;
  const text = [drafts.get(emp)?.trim(), box.text].filter(Boolean).join('\n');
  if (text) drafts.set(emp, text);
  if (box.file) files.set(emp, [...(files.get(emp) ?? []), box.file]);
  box = undefined;
}
