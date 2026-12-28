export type Piece = { text: string; url?: string; bold?: boolean };
const PART = /\[([^\]\n]{1,120})\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"«»،؛]+)|\*\*([^*\n]+)\*\*|(\+?9665\d{8}|05\d{8})(?!\d)/g;
const site = (url: string) => { const m = /^https?:\/\/(?:www\.)?([^/?#]+)(.*)$/.exec(url); return m ? m[1] + (m[2].length > 1 ? '/…\u200E' : '') : url; };

export function pieces(raw: string): Piece[] {
  const text = raw.replace(/^Sources:\s*$/m, 'المصادر:');
  if (!/https?:|\*\*|\d{9}/.test(text)) return [{ text }];
  const out: Piece[] = [];
  let at = 0;
  for (const m of text.matchAll(PART)) {
    const [all, label, link, bare, strong, phone] = m;
    if (phone && /[\d+]/.test(text[m.index - 1] ?? '')) continue;
    const url = bare?.replace(/[.,;:!?؟)\]*'’]+$/, ''), used = url ?? all;
    if (m.index > at) out.push({ text: text.slice(at, m.index) });

    if (strong && /https?:|\d{9}/.test(strong)) out.push(...pieces(strong).map((p) => ({ ...p, bold: true })));
    else out.push(link ? { text: label.replace(/\*\*/g, ''), url: link } : url ? { text: site(url), url } : strong ? { text: strong, bold: true } : { text: phone, url: `tel:+966${phone.slice(-9)}` });
    at = m.index + used.length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

const row = (cells: string) => cells.split('|').map((c) => c.trim()).filter(Boolean).join('  ·  ');
export const tidy = (t: string) => t.replace(/^```[^\n]*$\n?/gm, '').replace(/`([^`\n]+)`/g, '$1')
  .replace(/^[ \t]*#{1,4}[ \t]+(.+?)[ \t#]*$/gm, (_, h: string) => (h.includes('**') ? h : `**${h}**`))
  .replace(/^[ \t]*\|?[ \t]*:?-{3,}:?[ \t]*(\|[ \t]*:?-{3,}:?[ \t]*)*\|?[ \t]*$\n?/gm, '').replace(/^[ \t]*\|(.+)\|[ \t]*$/gm, (_, c: string) => row(c))
  .replace(/[ \t]+$/gm, '').replace(/^[ \t]*[-*•][ \t]+/gm, '•  ').replace(/\n{3,}/g, '\n\n').trim();

export const flat = (text: string) => pieces(tidy(text)).map((p) => p.text).join('');
