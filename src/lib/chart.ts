export type Point = { label: string; show: string; value: number; of?: number; hot: boolean };
export type Chart = { kind: 'line' | 'bars' | 'numbers'; title: string; head?: string; points: Point[] };
export const CHART = /^(📈|📊|🔢) ([^\n]+)$/u;
const KIND = { '📈': 'line', '📊': 'bars', '🔢': 'numbers' } as const;
const num = (s: string) => +s.replace(/,/g, '');
const ITEM = /^(.+?)\s+(-?[\d,]*\.?\d+)(?:\/([\d,]*\.?\d+))?\s*([^\d!|]{0,12}?)\s*(!)?$/u;

export function chart(line: string): Chart | undefined {
  const m = line.trim().match(CHART);
  if (!m) return undefined;
  const [top, ...rest] = m[2].split('|').map((x) => x.trim()), cut = top.indexOf(' = ');
  const points = rest.flatMap((x): Point[] => {
    const p = x.match(ITEM);
    return p && Number.isFinite(num(p[2])) ? [{ label: p[1], value: num(p[2]), of: p[3] ? num(p[3]) : undefined, show: `${nice(p[2])}${p[3] ? ` من ${nice(p[3])}` : ''}${p[4] ? (p[4] === '%' ? '%' : ` ${p[4]}`) : ''}`, hot: !!p[5] }] : [];
  });
  if (!points.length || points.length !== rest.length || (m[1] === '📈' && points.length < 2)) return undefined;
  return { kind: KIND[m[1] as keyof typeof KIND], title: cut < 0 ? top : top.slice(0, cut), head: cut < 0 ? undefined : top.slice(cut + 3), points };
}
const nice = (s: string) => { if (s.includes(',')) return s; const [a, b] = s.split('.'); return a.replace(/\B(?=(\d{3})+$)/g, ',') + (b ? `.${b}` : ''); };

export const spell = (c: Chart) => `${c.title}${c.head ? `، ${c.head}` : ''}: ${c.points.map((p) => `${p.label} ${p.show}`).join('، ')}`;
