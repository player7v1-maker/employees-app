import type { Message } from './api';
import type { EmpId } from './employees';
import { chart } from './chart';
import { form } from './form';
import { MARK } from './letters';
import * as plan from './plan';
import * as shop from './shop';
import type { Works } from './steps';
import type { Jobs } from './work';

export const demoJobs = (): Jobs => ({ khazen: [{ id: 'demo', at: Date.now() / 1000 - 480 }, { id: 'demo2', at: Date.now() / 1000 - 60 }] });
export const demoWorks = (): Works => {
  const now = Date.now() / 1000;
  return {
    demo: { emp: 'khazen', at: now - 480, title: 'جرد المنتجات اللي بتخلص هالأسبوع', steps: ['أسحب المخزون من المتجر', 'أحسب سرعة البيع لكل منتج', 'أقارن الباقي بطلبات آخر أسبوعين', 'أرتب المنتجات اللي بتخلص قبل الخميس'].map((t, i) => ({ t, at: now - 470 + i * 110 })) },
    db: { emp: 'taqni', at: now - 27_000, title: 'تحديث التطبيق', steps: ['أجهز التحديث', 'أفحص كل الشاشات'].map((t, i) => ({ t, at: now - 27_000 + i * 60 })) },
    demo2: { emp: 'khazen', at: now - 60, title: 'كم وصل من طلب المكعب الجديد', by: 'basir', steps: [] },
    dw: { emp: 'wafi', at: now - 540, title: 'قل لخازن يعطيني جرد المنتجات', done: now - 480, steps: ['يقرا متابعات', 'يسأل خازن', 'يشوف الصورة ⁨screen_1.png⁩', 'يبحث في النت عن «موعد شحن DHL للرياض»', 'يكتب متابعات'].map((t, i) => ({ t, at: now - 535 + i * 11 })) },
  };
};
export function demoPlan() {
  plan.alone(); const k = plan.today(), day = (n: number) => plan.plus(k, n);
  plan.put(...([['متابعة مصنع العلبة', -2], ['أراجع أسعار الشحن', 0], ['أكلم فيصل عن العينات', 0, 990], ['أصور المنتج الجديد', 1, 600], ['اجتماع الفريق', 2, 960], ['أطلب الكراتين', 3, undefined, 7], ['أدفع إيجار المستودع', 5], ['أفكار لعروض رمضان']] as [string, number?, number?, number?][]).map(([t, d, h, r], i) => ({ id: `demo${i}`, t, d: d == null ? undefined : day(d), h, r })));
}

export function demoShop() {
  const k = plan.today(), day = (n: number) => plan.plus(k, n), a = `${k.slice(0, 8)}01`, d = plan.gap(a, k) + 1, end = plan.gap(a, plan.plus(`${plan.plus(a, 32).slice(0, 8)}01`, -1)) + 1, z = plan.gap(`${plan.plus(a, -1).slice(0, 8)}01`, a);
  const wave = (i: number) => Math.round(900 + 420 * Math.sin(i * 0.9) + 260 * Math.cos(i * 2.1)), run = (n: number, f: (i: number) => number) => { let s = 0; return Array.from({ length: n }, (_, i) => (s += f(i))); };
  const days = Array.from({ length: 14 }, (_, i): [string, number, number, number] => [day(i - 13), wave(i), Math.round(wave(i) / 190), Math.round(wave(i) * 0.31 - 120)]), last = days[13], now = run(d, (i) => Math.round(wave(i) * 0.28 - 60));
  const line = Array.from({ length: 36 }, (_, i): [string, number] => [day(i), 14_000 + i * 160 - (i > 6 ? 2_600 : 0) - (i > 20 ? 4_800 : 0)]);
  shop.show({
    v: 1, at: Date.now() / 1000 - 90, built: '', labels: 3,
    first: [{ k: 'gap', t: 'المكعب الجديد يخلص بعد 5 أيام، ودفعته الجاية بعد 12 يوم', emp: 'khazen', ask: 'وش نسوي عشان المكعب ما ينقطع؟' }, { k: 'buy', t: 'الكراتين تكفي 9 أيام، وقت طلبها الحين', emp: 'khazen', plan: 'أطلب كراتين (300 حبة)', d: k }, { k: 'late', t: 'دفعتين فات موعدها وما بانت في البنك، بـ1,150 ريال', emp: 'basir', plan: 'أراجع الدفعات المتأخرة', d: k }, { k: 'labels', t: '3 بوالص تنتظر الطباعة', emp: 'tabea', ask: 'وش البوالص اللي تنتظر الطباعة؟' }],
    day: { d: k, live: true, sales: last[1], orders: last[2], net: last[3], was: { sales: Math.round(last[1] * 0.8), orders: 4 }, days },
    month: { a, net: now.at(-1)!, sales: d * 900, orders: d * 5, now, was: run(z, (i) => Math.round(wave(i + 3) * 0.2 - 40)), expect: now.at(-1)! + (end - d) * 190 },
    money: { bal: 15_400, d: day(-3), late: [{ t: 'فاتورة الشحن', d: day(-6), a: 900 }, { t: 'اشتراك', d: day(-4), a: 250 }], next: [{ t: 'اشتراك التصميم', d: day(3), a: 95 }, { t: 'إيجار المستودع', d: day(7), a: 2_600 }, { t: 'راتب', d: day(14), a: 700 }, { t: 'فاتورة الشحن', d: day(21), a: 4_800 }], line, low: line[7] },
    ads: { from: day(-7), to: day(-1), rows: [{ t: 'فيديو المكعب، شراء', p: 'ميتا', spend: 540, orders: 14, back: 5.4, need: 2.1, after: 910, v: 'good' }, { t: 'مقطع التجربة', p: 'تيك توك', spend: 220, orders: 4, back: 2.2, need: 1.9, after: 60, v: 'even' }, { t: 'إعلان قديم', p: 'سناب شات', spend: 130, orders: 0, back: 0, need: 1.9, after: -130, v: 'bad' }] },
    hours: { n: 310, grid: Array.from({ length: 7 }, (_, i) => [5, 2, 2, 6, 5, 7, 9, 12].map((x, j) => Math.max(0, x + ((i * 5 + j * 3) % 5) - 2))) },
    goods: { rows: [{ t: 'المكعب الجديد', units: 140, sales: 21_000, net: 6_400, each: 46 }, { t: 'الدوار الصغير', units: 96, sales: 4_900, net: 1_300, each: 14 }, { t: 'علبة الهدايا', units: 22, sales: 1_700, net: 420, each: 19 }] },
    stock: [{ c: 'a', t: 'المكعب الجديد', have: 28, rate: 5.4, days: 5, out: day(5), by: day(-9), qty: 400, s: 'gap' }, { c: 'b', t: 'كراتين', have: 60, rate: 6.6, days: 9, out: day(9), by: day(-1), qty: 300, s: 'now' }, { c: 'c', t: 'الدوار الصغير', have: 120, rate: 3.9, days: 31, out: day(31), by: day(17), qty: 150, s: 'ok' }, { c: 'd', t: 'علبة الهدايا', have: 90, rate: 1.2, days: 75, out: day(75), by: day(50), qty: 60, s: 'ok' }],
    coming: [{ t: 'المكعب الجديد', qty: 120, from: day(-6), to: day(12), by: 'جوي', who: 'المصنع', late: false }],
  });
}

export function demo(): Partial<Record<EmpId, Message[]>> {
  const now = Date.now() / 1000;
  let n = 0;
  const m = (min: number, from: 'me' | 'emp', text: string, more: Partial<Message> = {}): Message => ({ id: `d${n++}`, from, text, at: now - min * 60, ...more });
  return {
    wafi: [
      m(60 * 24 * 400, 'me', 'كم وصلت مبيعات الأسبوع الأول؟'),
      m(60 * 24 * 400 - 2, 'emp', 'أول أسبوع قفل على مية وعشرين طلب.'),
      m(60 * 24 * 40, 'me', 'ذكرني أكلم المورد عن الكرتون الجديد'),
      m(60 * 24 * 40 - 1, 'emp', 'أبشر، سجلتها عندي.'),
      m(190, 'emp', 'صباح الخير __OWNER__. اليوم عندك قرار واحد: تعتمد طلب المنتج التجريبي ولا نأجله؟'),
      m(182, 'me', 'خله لبكرة، وش باقي؟'),
      m(181, 'emp', 'تمام، أجلته لبكرة.\n\nالباقي ماشي:\n• الطلبات الجديدة جاهزة للطباعة\n• رد المورد متوقع العصر'),
      m(68, 'emp', 'هلا __OWNER__، آمرني.', { call: 0 }),
      m(67, 'me', 'وش صار على طلب الكرتون؟', { call: 0 }),
      m(66, 'emp', 'المورد أكد، ويوصل يوم الأحد.', { call: 0 }),
      m(64, 'me', '', { call: 252 }),
      m(63, 'emp', `غرفة جديدة · اليوم
سويت: أجلت طلب المنتج التجريبي لبكرة، وتأكدت من موعد الكرتون.
قراراته: المنتج التجريبي ينتظر لبكرة.
المفتوح: خازن يجهز جرد المنتجات اللي بتخلص.
آخر موضوع: طلب الكرتون، يوصل يوم الأحد.`, { call: 0, room: true }),
      m(9, 'me', 'قل لخازن يعطيني جرد المنتجات اللي بتخلص هالأسبوع'),
      m(8, 'emp', 'خازن جهز الجرد، وهذي شاشته الحين. المكعب والكراتين يخلصون قبل الخميس.', { id: 're-dw', photo: 'demoshot' }),
      m(5, 'me', 'ذكرني فيه العصر', { quote: { text: 'المورد أكد، ويوصل يوم الأحد.' } }),
      m(4, 'emp', 'أبشر، أذكرك الساعة أربع العصر.'),
    ],
    khazen: [m(300, 'emp', 'المخزون كله تمام.'), m(9, 'me', 'أبي جرد المنتجات اللي بتخلص هالأسبوع', { id: 'dk' }), m(8, 'emp', 'أبشر، أشتغل عليه الحين.', { id: 're-dk' })],
    faisal: [m(60 * 5 + 2, 'me', 'هذا عرض المورد، قارنه', { photo: 'demofile', name: 'عرض المورد يناير.pdf' }), m(60 * 5, 'emp', 'لقيت مورد ثاني **أرخص بالربع**، وهذا موقعه:\nhttps://www.example.com/products/magnetic-cube?ref=1\nورقمه 0500000000'), m(48, 'emp', 'المورد يبي جواب اليوم على عرض المكعب: 500 حبة وأرخص بالربع. نعتمده؟', { need: true, picks: ['اعتمده', 'أجّله لبكرة'] })],
    mujib: [m(75, 'emp', `يرسل ردين لعملاء\nسارة تسأل عن طلبها، وفهد وصلته قطعة خربانة\n\n${MARK}رقم 1، سارة: هلا سارة، طلبك طلع اليوم ويوصلك خلال يومين.\n\n${MARK}رقم 2، فهد: حياك فهد، نبدل لك القطعة على طول. أرسل لنا صورتها.`, { need: true, card: true, ask: '1766666666666' })],
    rased: [m(60 * 5, 'emp', 'كل الأنظمة شغالة، ما فيه أعطال.')],
    tabea: [m(60 * 26, 'me', 'خلها بعدين')],
    basir: [m(60 * 30, 'me', 'حلل لي أرقام أمس'), m(27, 'me', 'كيف مبيعات الأسبوع؟'), m(26, 'emp', 'زادت **12%** عن الأسبوع اللي قبله، بس الخميس نزل.', { charts: ['📈 مبيعات الأسبوع = 12,480 ريال | أحد 1840 | اثنين 1980 | ثلاثاء 1690 | أربعاء 2210 | خميس 1120! | جمعة 1560 | سبت 2080', '📊 الباقي من المخزون | المكعب الأسود 21/120! | المجهر 64/80 | ميزمودروب 45/100', '🔢 أمس | الطلبات 34 | الصرف 610 ريال | العائد 3.4'].map((x) => chart(x)!) }), m(25, 'emp', 'السبب: إعلان المكعب وقف الخميس، ورجّعته اليوم.'),
      m(6, 'emp', 'اكتب قدام كل دفعة وش هي، والمكتوب صح اضغط «صح».', { id: 'dform', form: form('📝 دفعات البنك من 1 ديسمبر | 1,500 ريال، 14 ديسمبر = حوالة لمؤسسة النور #a3f2 | 320.50 ريال، 13 ديسمبر #b1c4 | 2,000 ريال، 12 ديسمبر = مشتريات مخزون #c9d1 | وصلك 750 ريال، 11 ديسمبر = تحصيلات عملاء #d2e5 | 96 ريال، 10 ديسمبر #e7f8 | 410 ريال، 9 ديسمبر = شحن #f4a6 | 1,200 ريال، 8 ديسمبر #g5b7 | 60 ريال، 7 ديسمبر #h6c8' + Array.from({ length: 27 }, (_, i) => ` | ${(i * 37 + 45) % 900 + 12} ريال، ${6 - (i % 6)} ديسمبر${i % 3 ? ' = شحن' : ''} #m${String(i).padStart(3, '0')}`).join('')) })],
    taqni: [m(60 * 7, 'emp', 'التطبيق محدّث وشغال.', { id: 're-db' })],
  };
}

export const demoPhotos = (): Record<string, string> => ({
  demoshot: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#F2F2F2"/><rect width="640" height="44" fill="#131313"/><rect x="24" y="72" width="280" height="22" rx="6" fill="#131313"/><rect x="24" y="112" width="592" height="14" rx="5" fill="#C9C8C2"/><rect x="24" y="138" width="520" height="14" rx="5" fill="#C9C8C2"/><rect x="24" y="190" width="180" height="170" rx="14" fill="#DB342F"/><rect x="226" y="250" width="180" height="110" rx="14" fill="#9D9C98"/><rect x="428" y="290" width="180" height="70" rx="14" fill="#9D9C98"/></svg>'),
});
