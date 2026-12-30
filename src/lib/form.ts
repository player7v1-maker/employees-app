export type Line = { top: string; sub?: string; code?: string };
export type Form = { title: string; rows: Line[] };

export type Fill = { text: Record<number, string>; sent: number[]; shut?: number[] };
export const FORM = /^📝 ([^\n|]+)\|([^\n]+)$/u;
export const EMPTY: Fill = { text: {}, sent: [] };

export function form(line: string): Form | undefined {
  const m = line.trim().match(FORM);
  if (!m) return undefined;
  const rows = m[2].split('|').map((x) => x.trim()).filter(Boolean).map((x): Line => {
    const code = x.match(/ #([a-z0-9]{4})$/)?.[1], body = code ? x.slice(0, -6).trim() : x, cut = body.indexOf(' = ');
    return { top: cut < 0 ? body : body.slice(0, cut).trim(), sub: cut < 0 ? undefined : body.slice(cut + 3).trim() || undefined, code };
  });
  return rows.length ? { title: m[1].trim(), rows } : undefined;
}

export const ready = (f: Form, x: Fill) => f.rows.flatMap((_, i) => (x.text[i]?.trim() && !x.sent.includes(i) ? [i] : []));
export const answer = (f: Form, x: Fill, list: number[]) => `${f.title}:\n${list.map((i) => `• ${f.rows[i].top}: ${x.text[i].replace(/\s+/g, ' ').trim()}${f.rows[i].code ? ` #${f.rows[i].code}` : ''}`).join('\n')}`;

export const bare = (text: string) => text.replace(/^(• [^\n]*: [^\n]*?) #[a-z0-9]{4}$/gm, '$1');

export const open = (f: Form, x: Fill) => f.rows.flatMap((_, i) => (x.sent.includes(i) || x.shut?.includes(i) ? [] : [i]));
export const spellForm = (f: Form) => `${f.title}، قائمة تعبيها، فيها ${f.rows.length}`;
