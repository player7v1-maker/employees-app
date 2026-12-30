const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', o);
const clockF = fmt({ hour: 'numeric', minute: '2-digit' });
const dayF = fmt({ weekday: 'long' });
const dateF = fmt({ day: 'numeric', month: 'long' });
const yearF = fmt({ day: 'numeric', month: 'long', year: 'numeric' });
const daysAgo = (at: number) => Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at * 1000).setHours(0, 0, 0, 0)) / 86_400_000);

const latin = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));

export const clock = (at: number) => latin(clockF.format(at * 1000));
export const day = (at: number) => { const d = daysAgo(at); return d <= 0 ? 'اليوم' : d === 1 ? 'أمس' : d < 7 ? dayF.format(at * 1000) : latin((new Date(at * 1000).getFullYear() === new Date().getFullYear() ? dateF : yearF).format(at * 1000)); };
const wholeF = fmt({ weekday: 'long', day: 'numeric', month: 'long' });

export const full = (at: number) => latin(wholeF.format(at * 1000));

export const short = (at: number) => { const d = daysAgo(at); return d === -1 ? `بكرة ${clock(at)}` : d < -1 ? `${d > -7 ? dayF.format(at * 1000) : latin(dateF.format(at * 1000))} ${clock(at)}` : d ? day(at) : clock(at); };
const DAY = 86_400_000;

export function later(now = Date.now()) {
  const d = new Date(now), h = d.getHours(), set = (hour: number, days = 0) => new Date(now + days * DAY).setHours(hour, 0, 0, 0) / 1000;
  return [{ label: 'بعد ربع ساعة', at: now / 1000 + 900 }, { label: 'بعد ساعة', at: now / 1000 + 3600 }, { label: 'بعد 3 ساعات', at: now / 1000 + 10800 }, ...(h >= 4 && h < 20 ? [{ label: 'الليلة', at: set(21) }] : []), { label: 'بكرة الصبح', at: set(10, h < 4 ? 0 : 1) }];
}

export const stepUp = (m: number) => (m < 15 ? 15 : m < 120 ? m + 15 : m < 720 ? m + 30 : m + 60);
export const stepDown = (m: number) => Math.max(5, m <= 120 ? m - 15 : m <= 720 ? m - 30 : m - 60);

const count = (n: number, one: string, two: string, many: string) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${many}` : `${n} ${one}`);
export const span = (m: number) => { const h = Math.floor(m / 60), r = m % 60; return `${h ? count(h, 'ساعة', 'ساعتين', 'ساعات') : ''}${h && r ? ' و' : ''}${r ? count(r, 'دقيقة', 'دقيقتين', 'دقايق') : ''}`; };
export const length = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
