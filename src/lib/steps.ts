import type { Sync } from './api';
import type { EmpId } from './employees';

export type Work = { emp: EmpId; at: number; title?: string; steps: { t: string; at: number }[] };
export type Works = Record<string, Work>;
const NAME = 'doing', MOST = 12, KEEP = 24 * 3600;

export const isStep = (m: { emp: string }) => m.emp === NAME;

export function collect(works: Works = {}, rows: Sync['messages'], now = Date.now() / 1000): Works {
  const mine = rows.filter((m) => isStep(m) && now - m.at < KEEP);
  if (!mine.length) return works;
  const next = { ...works };
  for (const m of mine) {
    let x: { e?: EmpId; id?: string; t?: string; q?: string } | null;
    try { x = JSON.parse(m.text); } catch { continue; }
    if (!x?.e || !x.id) continue;
    const old = next[x.id] ?? { emp: x.e, at: m.at, steps: [] };
    const steps = x.t && old.steps.at(-1)?.t !== x.t ? [...old.steps, { t: x.t, at: m.at }].slice(-MOST) : old.steps;
    next[x.id] = { ...old, title: x.q || old.title, steps };
  }
  for (const [id, w] of Object.entries(next)) if (now - Math.max(w.at, w.steps.at(-1)?.at ?? 0) > KEEP) delete next[id];
  return next;
}
