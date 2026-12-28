import type { CallEvent } from '@modules/employee-call';
import { hide } from './api';

export type Step = [wait: number, change: Partial<CallEvent>];
const he = (wait: number, saying: string): Step => [wait, { state: 'speaking', saying, doing: '', hearing: false }];
const quiet = (wait: number): Step => [wait, { state: 'listening', hearing: false, doing: '' }];
const me = (wait: number): Step => [wait, { hearing: true }];
const heard = (wait: number, text: string): Step => [wait, { state: 'thinking', heard: text, saying: '', hearing: false }];
const does = (wait: number, doing: string): Step => [wait, { doing }];

export const script = (read?: string): Step[] => [[900, { state: 'speaking', startedAt: 1, saying: read ?? 'هلا __OWNER__، آمرني.' }], quiet(read ? 4100 : 1500), ...(read ? [] : [
  me(1600), heard(2200, 'وش صار على المخزون اليوم؟'), does(700, 'يشيك على المخزون'), he(1700, 'كل المنتجات تكفي أسبوعين، إلا منتج واحد بيخلص بعد بكرة.'), quiet(4200),
  me(1200), heard(1800, 'أي منتج؟ وكم باقي منه؟'), he(1000, 'المكعب المغناطيسي، باقي منه ست حبات.'), he(1500, 'البيع عليه زاد هالأسبوع، فالأفضل نطلبه اليوم قبل ما يخلص ويوقف الإعلان.'), quiet(3500),
  me(1200), heard(1500, 'حولني على مجيب'), he(800, 'أبشر، أحولك على مجيب.'), [1700, { state: 'speaking', saying: `${hide('mujib')}حياك الله __OWNER__، وش أقدر أسوي لك؟` }] as Step, quiet(2500),
])];

export const answer = (text: string): Step[] => [heard(0, text), he(1200, /خلاص/.test(text) ? `${hide('#')}أبشر، في أمان الله.` : 'أبشر، وصلت.'), quiet(1800)];
