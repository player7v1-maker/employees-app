import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { AppState, Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { DESK, useLayout } from '@/lib/desk';
import { employee, type EmpId } from '@/lib/employees';
import * as P from '@/lib/plan';
import * as S from '@/lib/shop';
import type { First, Shop, Stock } from '@/lib/shop';
import { useStore } from '@/lib/store';
import { C, fill } from '@/lib/theme';
import { short } from '@/lib/time';
import { Icon } from './icon';
import { More, Title } from './head';
import { Mark } from './mark';
import { Link } from './plan';
import { buzz, RoundButton } from './tap';
import { Text } from './text';
import { goTo } from '@/lib/go';

type Press = { pressed: boolean; hovered?: boolean };
const FAINT = C.faint, MID = C.mine, SOFT = 'rgba(38,30,48,0.06)';
const ltr = (s: string) => `\u2066${s}\u2069`, num = (n: number) => ltr(Math.round(n).toLocaleString('en-US'));
const many = (n: number, one: string, two: string, few: string, more = one) => (n === 1 ? one : n === 2 ? two : n > 2 && n < 11 ? `${n} ${few}` : `${n} ${more}`);
const daysOf = (n: number) => (n <= 0 ? 'اليوم' : many(n, 'يوم', 'يومين', 'أيام', 'يوم')), after = (n: number) => (n <= 0 ? 'اليوم' : n === 1 ? 'بكرة' : `بعد ${daysOf(n)}`), orders = (n: number) => (n ? many(n, 'طلب واحد', 'طلبين', 'طلبات', 'طلب') : 'ولا طلب');
const dayName = (k: string) => `${P.date(k).getDate()} ${P.month(k)}`;

const Hide = createContext(false), useCash = () => { const off = use(Hide); return (n: number) => (off ? '•••' : num(n)); };

const Say = ({ children, strong, red, size = 13.5, lines }: { children: ReactNode; strong?: boolean; red?: boolean; size?: number; lines?: number }) => <Text numberOfLines={lines} style={{ color: red ? C.alert : strong ? C.text : C.sub, fontSize: size, lineHeight: size * 1.65, fontWeight: strong ? '500' : '400', textAlign: 'right' }}>{children}</Text>;

function Steady({ all, children, size = 13.5 }: { all: string[]; children: string; size?: number }) {
  const [tall, setTall] = useState<Record<number, number>>({}), long = [...new Set(all)].sort((a, b) => b.length - a.length).slice(0, 4);
  return (
    <View style={{ minHeight: Math.max(size * 1.65, ...long.map((_, i) => tall[i] ?? 0)) }}>
      <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, start: 0, end: 0, opacity: 0 }}>{long.map((t, i) => <View key={i} onLayout={(x) => { const h = x.nativeEvent.layout.height; setTall((o) => (o[i] === h ? o : { ...o, [i]: h })); }} style={{ position: 'absolute', top: 0, start: 0, end: 0 }}><Say strong size={size}>{t}</Say></View>)}</View>
      <Say strong size={size}>{children}</Say>
    </View>
  );
}
const Big = ({ value, unit }: { value: string; unit: string }) => <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: C.text, fontSize: 33, lineHeight: 50, fontWeight: '300', textAlign: 'right' }}>{value}<Text style={{ color: C.sub, fontSize: 14, fontWeight: '400' }}>{`  ${unit}`}</Text></Text>;

function useAsk() { const { send } = useStore(); return (emp: EmpId, text: string) => { send(emp, text); goTo(`/chat/${emp}`); }; }

function Tile({ title, ask, emp = 'basir', children, grow, base = 0 }: { title: string; ask?: string; emp?: EmpId; children: ReactNode; grow?: number; base?: number }) {
  const go = useAsk();
  return (
    <View style={{ borderRadius: 28, borderCurve: 'continuous', backgroundColor: C.card, padding: 18, gap: 10, ...(grow ? { flexGrow: grow, flexShrink: 1, flexBasis: base, minWidth: 0 } : {}) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}><Text accessibilityRole="header" style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '700' }}>{title}</Text>
        {!!ask && <Pressable accessibilityRole="button" accessibilityLabel={`اسأل ${employee(emp)!.name}: ${ask}`} hitSlop={12} onPress={() => { buzz(); go(emp, ask); }} style={({ pressed, hovered }: Press) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.6 : hovered ? 1 : 0.85 })}><Mark id={emp} size={22} /><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{`اسأل ${employee(emp)!.name}`}</Text></Pressable>}</View>
      {children}
    </View>
  );
}

function Plot({ h, n, label, at, children }: { h: number; n: number; label: string; at: (i?: number) => void; children: (w: number) => ReactNode }) {
  const [w, setW] = useState(0), pick = (x: number) => at(Math.min(n - 1, Math.max(0, Math.floor(((w - x) / w) * n))));
  const mouse = DESK ? { onPointerMove: (x: { nativeEvent: { offsetX?: number } }) => pick(x.nativeEvent.offsetX ?? 0), onPointerLeave: () => at(undefined) } : { onStartShouldSetResponder: () => true, onResponderGrant: (x: { nativeEvent: { locationX: number } }) => pick(x.nativeEvent.locationX), onResponderMove: (x: { nativeEvent: { locationX: number } }) => pick(x.nativeEvent.locationX) };
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} onLayout={(x) => setW(x.nativeEvent.layout.width)} style={{ height: h }}>
      {w > 0 && <><View pointerEvents="none">{children(w)}</View><View {...(mouse as object)} style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }} /></>}
    </View>
  );
}

const Tag = ({ x, y, w, wide = 90, children, bold, red }: { x: number; y: number; w: number; wide?: number; children: string; bold?: boolean; red?: boolean }) => <View style={{ position: 'absolute', top: y, start: Math.min(Math.max(0, x - wide / 2), w - wide), width: wide, alignItems: x < wide / 2 ? 'flex-start' : x > w - wide / 2 ? 'flex-end' : 'center' }}><Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ color: red ? C.alert : bold ? C.text : C.sub, fontSize: 11.5, lineHeight: 18, fontWeight: bold || red ? '700' : '400' }}>{children}</Text></View>;

function Pulse({ s, grow, base }: { s: Shop; grow?: number; base?: number }) {
  const cash = useCash(), { day } = s, [i, at] = useState<number>(), n = day.days.length, one = day.days[i ?? n - 1], top = Math.max(...day.days.map((d) => d[1]), 1), H = grow ? 150 : 92, gap = day.sales - day.was.sales, name = P.DAYS[P.date(day.d).getDay()], told = (d: (typeof day.days)[number]) => `${orders(d[2])}، وربحك ${cash(d[3])}`;
  return (
    <Tile title={P.gap(P.today(), day.d) ? `نبض ${P.name(day.d)}` : 'نبض اليوم'} ask="كيف ماشي اليوم مقارنة بالعادة؟" grow={grow} base={base}>
      <View><Big value={cash(one[1])} unit={`ريال مبيعات${i == null || i === n - 1 ? '' : `، ${P.name(one[0])}`}`} /><Steady all={day.days.map(told)}>{told(one)}</Steady></View>
      <Plot h={H + 22} n={n} at={at} label={`مبيعات آخر ${n} يوم. ${day.days.map((d) => `${P.name(d[0])} ${cash(d[1])}`).join('، ')}`}>{(w) => { const cell = w / n; return <><Svg width={w} height={H}><Defs><LinearGradient id="pulse" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={H}><Stop offset="0" stopColor={C.data2} /><Stop offset="1" stopColor={C.data} /></LinearGradient></Defs>{day.days.map((d, j) => { const wide = Math.min(18, Math.max(3, cell * 0.58)), h = Math.max(wide, (d[1] / top) * (H - 4)); return <Rect key={d[0]} x={w - (j + 0.5) * cell - wide / 2} y={H - h} width={wide} height={h} rx={wide / 2} fill={j === (i ?? n - 1) ? 'url(#pulse)' : C.rest} />; })}</Svg><Tag x={0} y={H + 3} w={w}>{dayName(day.days[0][0])}</Tag><Tag x={w} y={H + 3} w={w} bold>{P.name(day.d)}</Tag></>; }}</Plot>
      <Say>{!day.was.orders && !day.orders ? `ما جاك طلب للحين، ومثل ${name} اللي راح` : gap === 0 ? `مثل ${name} اللي راح بالضبط` : `${gap > 0 ? 'أعلى' : 'أقل'} من ${name} اللي راح${day.live ? ' لين نفس الساعة' : ''} بـ${cash(Math.abs(gap))} ريال`}</Say>
    </Tile>
  );
}

const path = (list: number[], x: (i: number) => number, y: (v: number) => number) => list.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
function Race({ s, goal, grow, base }: { s: Shop; goal?: number; grow?: number; base?: number }) {
  const cash = useCash(), m = s.month, [i, at] = useState<number>(), [set, setSet] = useState(false), prev = P.month(P.plus(m.a, -1)), mine = P.month(m.a), len = P.gap(m.a, `${P.plus(m.a, 32).slice(0, 8)}01`), n = Math.max(len, m.was.length), d = m.now.length;
  const end = m.expect ?? m.net, all = [...m.now, ...m.was, end, ...(goal ? [goal] : []), 0], hi = Math.max(...all), lo = Math.min(...all), H = 150, y = (v: number) => 10 + (1 - (v - lo) / (hi - lo || 1)) * (H - 20);
  const same = m.was[Math.min(d, m.was.length) - 1], ahead = same == null ? undefined : m.net - same, left = len - d, need = goal ? goal - m.net : 0, round = (v: number) => Math.max(500, Math.round(v / 500) * 500);
  const on = (i: number) => `${i + 1} بالشهر: ${[i < d && `${mine} ${cash(m.now[i])}`, m.was[i] != null && `${prev} ${cash(m.was[i])}`].filter(Boolean).join('، ') || 'ما وصلناه'}`;
  const rest = ahead == null ? `${orders(m.orders)} للحين` : `${ahead >= 0 ? 'متقدم على' : 'ورا'} ${prev} بـ${cash(Math.abs(ahead))} عند نفس اليوم`, say = i != null ? on(i) : rest;
  return (
    <Tile title={`سباق ${mine}`} ask="وش أكثر شي رفع ربح هالشهر ووش نزّله؟" grow={grow} base={base}>
      <View><Big value={cash(m.net)} unit="ريال ربح" /><Steady all={[rest, ...Array.from({ length: n }, (_, j) => on(j))]}>{say}</Steady></View>
      <Plot h={H + 20} n={n} at={at} label={`ربح ${mine} ${cash(m.net)} ريال. ${say}`}>{(w) => {
        const x = (j: number) => w - 6 - (j / (n - 1)) * (w - 12), ex = w - x(len - 1), ey = y(end);
        return <>
          <Svg width={w} height={H}>
            <Line x1={0} x2={w} y1={y(0)} y2={y(0)} stroke={FAINT} strokeWidth={1} />
            {!!goal && <Line x1={0} x2={w} y1={y(goal)} y2={y(goal)} stroke={C.text} strokeWidth={1.5} strokeDasharray="2 5" strokeLinecap="round" />}
            {i != null && <Line x1={x(i)} x2={x(i)} y1={0} y2={H} stroke={MID} strokeWidth={1} />}
            <Path d={path(m.was, x, y)} fill="none" stroke={MID} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {left > 0 && m.expect != null && <Path d={`M${x(d - 1)} ${y(m.net)}L${x(len - 1)} ${ey}`} stroke={C.data} strokeWidth={2} strokeDasharray="1 5" strokeLinecap="round" />}
            <Path d={path(m.now, x, y)} fill="none" stroke={C.data} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
            <Circle cx={x(d - 1)} cy={y(m.net)} r={6} fill={C.data} stroke={C.solid} strokeWidth={2} />
            {left > 0 && m.expect != null && <Circle cx={x(len - 1)} cy={ey} r={4} fill={C.solid} stroke={C.data} strokeWidth={2} />}
          </Svg>
          <Tag x={0} y={H + 1} w={w}>{`1 ${mine}`}</Tag><Tag x={ex} y={H + 1} w={w}>{`${len} ${mine}`}</Tag>
          {m.was.length > 0 && <Tag x={w - x(m.was.length - 1)} y={Math.min(H - 20, Math.max(0, y(m.was.at(-1)!) - 22))} w={w}>{prev}</Tag>}
          {!!goal && <Tag x={0} y={y(goal) < 22 ? y(goal) + 2 : y(goal) - 20} w={w} bold>هدفك</Tag>}
        </>; }}</Plot>
      {left > 0 && m.expect != null && <Say>{`لو مشى على عادته يقفل على ${cash(m.expect)} تقريبًا`}</Say>}
      {set ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <RoundButton label="نزّل الهدف 500" size={DESK ? 36 : 44} color={SOFT} onPress={() => S.goal(Math.max(500, (goal ?? 1000) - 500))}><Icon name="minus" size={17} color={C.text} /></RoundButton><Text accessibilityLiveRegion="polite" style={{ minWidth: 76, textAlign: 'center', color: C.text, fontSize: 17, lineHeight: 28, fontWeight: '700' }}>{num(goal ?? 0)}</Text><RoundButton label="ارفع الهدف 500" size={DESK ? 36 : 44} color={SOFT} onPress={() => S.goal((goal ?? 0) + 500)}><Icon name="plus" size={17} color={C.text} /></RoundButton>
        <View style={{ flex: 1 }} /><Link label="شيله" onPress={() => { S.goal(undefined); setSet(false); }} /><View style={{ width: 8 }} /><Link label="تم" onPress={() => setSet(false)} /></View>
        : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ flex: 1, minWidth: 0 }}><Say strong={!!goal}>{!goal ? 'كم ودك تربح بالشهر؟' : need <= 0 ? `وصلت هدفك ${cash(goal)}، وزدت ${cash(-need)}` : left > 0 ? `باقي ${cash(need)} على هدفك، يعني ${cash(need / left)} كل يوم` : `ناقصك ${cash(need)} عن هدفك`}</Say></View><Link label={goal ? 'غيّر الهدف' : 'حط هدف'} onPress={() => { if (!goal) S.goal(round(Math.max(end, m.was.at(-1) ?? 0) * 1.1)); setSet(true); }} /></View>}
      {!!s.hole?.length && <Say size={12.5}>{`صرف إعلانات ${s.hole.join(' و')} ما وصلنا هالأسبوع، فالربح الحقيقي أقل`}</Say>}
    </Tile>
  );
}

const SPAN = 45;

function Put({ text, day }: { text: string; day?: string }) {
  const list = P.usePlan(), there = list.some((t) => !t.done && !t.x && t.t === text);
  return there ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="check" size={14} color={C.sub} bold /><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>في أيامك</Text></View> : <Link label="حطها في أيامي" onPress={() => P.put({ id: P.newId(), t: text, d: day && day > P.today() ? day : P.today() })} />;
}
function Shelf({ s, grow, base }: { s: Shop; grow?: number; base?: number }) {
  const k = P.today(), [sel, setSel] = useState<string>(), rows = s.stock.slice(0, 6), pos = (d: string) => Math.min(100, Math.max(0, (P.gap(k, d) / SPAN) * 100));
  const come = (i: Stock) => s.coming.find((c) => c.t === i.t), chosen = rows.find((i) => i.c === sel), tap = 'اضغط أي منتج وتطلع تفاصيله هنا.';
  const about = (i: Stock) => { const c = come(i); return `عندك ${num(i.have)}، وينباع ${ltr(String(i.rate))} باليوم. ${i.have <= 0 ? 'خلص.' : `يخلص ${dayName(i.out)}.`}${c ? ` ${num(c.qty)} حبة توصل ${dayName(c.to)} تقريبًا.` : i.by ? ` آخر يوم تطلب فيه ${dayName(i.by)}${i.qty ? `، والمقترح ${num(i.qty)}` : ''}.` : ''}`; };
  const put = (i: Stock) => !come(i) && <Put text={`أطلب ${i.t}${i.qty ? ` (${i.qty} حبة)` : ''}`} day={i.by ?? undefined} />;
  const row = (i: Stock) => {
    const come = s.coming.find((c) => c.t === i.t), gone = i.have <= 0, out = gone ? 0 : pos(i.out), hole = !!come && (gone || come.to > i.out), by = i.by && !come ? P.gap(k, i.by) : undefined, now = by != null && by <= 0, left = gone ? 0 : P.gap(k, i.out), open = sel === i.c;
    return (
      <Pressable key={i.c} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${i.t}، ${gone ? 'خلص' : `يكفي ${daysOf(left)}`}${hole ? `، ودفعته توصل ${after(P.gap(k, come!.to))}` : now ? '، وقت طلبه الحين' : ''}`} onPress={() => { buzz(); setSel(open ? undefined : i.c); }} style={({ pressed, hovered }: Press) => ({ gap: 5, marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12, backgroundColor: open || hovered ? SOFT : undefined, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1, minWidth: 0 }}><Say strong lines={1}>{i.t}</Say></View><Say red={gone || hole || now}>{gone ? 'خلص' : hole ? `يخلص ${after(left)}` : now ? 'وقت طلبه الحين' : left > SPAN ? `أكثر من ${SPAN} يوم` : daysOf(left)}</Say></View>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: C.line, overflow: 'hidden', flexDirection: 'row' }}>
          <View style={{ width: `${Math.max(1.5, out)}%`, ...fill(), borderRadius: 5 }} />
          {hole && <View style={{ width: `${Math.max(2, pos(come!.to) - out)}%`, backgroundColor: C.red, marginStart: 2, borderRadius: 5 }} />}
          {!!come && <View style={{ flex: 1, backgroundColor: C.rest, marginStart: 2, borderRadius: 5 }} />}
          {by != null && by > 0 && by < SPAN && by < left && <View style={{ position: 'absolute', start: `${(by / SPAN) * 100}%`, top: 2, width: 6, height: 6, borderRadius: 3, backgroundColor: C.card }} />}
        </View>
        {open && !DESK && <View style={{ gap: 4 }}><Say>{about(i)}</Say>{put(i)}</View>}
      </Pressable>
    );
  };
  const red = rows.some((i) => { const c = s.coming.find((x) => x.t === i.t); return c && c.to > i.out; }), dot = rows.some((i) => i.by && i.by > k && P.gap(k, i.by) < SPAN);
  return (
    <Tile title="يكفيك لين متى" emp="khazen" ask="وش اللي لازم أطلبه هالأسبوع وكم؟" grow={grow} base={base}>
      <View style={{ gap: 6 }}>{rows.map(row)}</View>
      <View style={{ height: 18 }}>{[0, 15, 30].map((d) => <View key={d} style={{ position: 'absolute', start: `${(d / SPAN) * 100}%` }}><Text style={{ color: C.sub, fontSize: 11.5, lineHeight: 18 }}>{d ? dayName(P.plus(k, d)) : 'اليوم'}</Text></View>)}</View>
      {(red || dot) && <Say size={12.5}>{[red && 'الأحمر: أيام بدون بضاعة، وبعده الدفعة الجاية', dot && 'النقطة: آخر يوم تطلب فيه'].filter(Boolean).join('. ')}</Say>}
      {}
      {DESK && rows.length > 0 && <View style={{ gap: 4, borderTopWidth: 1, borderColor: FAINT, paddingTop: 10 }}><Steady all={[tap, ...rows.map(about)]}>{chosen ? about(chosen) : tap}</Steady><View style={{ minHeight: 26, justifyContent: 'center', alignItems: 'flex-start' }}>{chosen && put(chosen)}</View></View>}
      {s.coming.map((c) => <Way key={c.t + c.to} c={c} />)}
      {!rows.length && <Say>ما فيه منتج يحتاج متابعة.</Say>}
    </Tile>
  );
}

function Sell({ s, grow, base }: { s: Shop; grow?: number; base?: number }) {
  const rows = s.sell ?? []; if (!rows.length) return null;
  const top = Math.max(...rows.map((r) => r.n), 1);
  return (
    <Tile title="المتاح للبيع" emp="khazen" ask="كم المتاح للبيع من كل منتج، ووش يوقفه؟" grow={grow} base={base}>
      <Say>كم تقدر تبيع الحين، بعد الكرتون والطلبات اللي ما انشحنت.</Say>
      <View style={{ gap: 12 }}>{rows.map((r) => { const out = r.n <= 0; return (
        <View key={r.t} accessible accessibilityLabel={`${r.t}: ${out ? 'خلص' : `${num(r.n)} حبة`}`} style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}><View style={{ flex: 1, minWidth: 0 }}><Say strong lines={1}>{r.t}</Say></View><Text style={{ color: out ? C.alert : C.text, fontSize: 17, lineHeight: 28, fontWeight: '700' }}>{out ? 'خلص' : num(r.n)}</Text></View>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: C.line }}>{!out && <View style={{ width: `${Math.max(1.5, (r.n / top) * 100)}%`, height: 10, borderRadius: 5, ...fill() }} />}</View>
        </View>); })}</View>
    </Tile>
  );
}

function Way({ c }: { c: Shop['coming'][number] }) {
  const k = P.today(), all = c.from ? Math.max(1, P.gap(c.from, c.to)) : 0, part = all ? Math.min(0.94, Math.max(0.04, P.gap(c.from!, k) / all)) : 0.5, left = P.gap(k, c.to);
  return (
    <View accessible accessibilityLabel={`${num(c.qty)} حبة من ${c.t} في الطريق، توصل ${after(left)}`} style={{ gap: 6, borderTopWidth: 1, borderColor: FAINT, paddingTop: 12 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1, minWidth: 0 }}><Say strong lines={1}>{`في الطريق: ${num(c.qty)} ${c.t}`}</Say></View><Say red={c.late || left < 0}>{left < 0 ? `متأخرة ${daysOf(-left)}` : `توصل ${after(left)} تقريبًا`}</Say></View>
      <View style={{ height: 26, justifyContent: 'center' }}>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: C.line }}><View style={{ width: `${part * 100}%`, height: 4, borderRadius: 2, ...fill() }} /></View>
        <View style={{ position: 'absolute', start: `${part * 100}%`, marginStart: -13, width: 26, height: 26, borderRadius: 13, backgroundColor: C.data, alignItems: 'center', justifyContent: 'center' }}><Icon name="truck" size={14} color={C.onInk} /></View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Say size={12}>{[c.who.replace(/\s*\(.*\)/, ''), c.from && dayName(c.from)].filter(Boolean).join('، ')}</Say><Say size={12}>{[c.by, dayName(c.to)].filter(Boolean).join('، ')}</Say></View>
    </View>
  );
}

const Sum = ({ children, red }: { children: string; red?: boolean }) => <View style={{ minWidth: 52, alignItems: 'flex-end' }}><Text style={{ color: red ? C.alert : C.text, fontSize: 13.5, lineHeight: 22, fontWeight: '500' }}>{children}</Text></View>;

function Money({ s, grow, base }: { s: Shop; grow?: number; base?: number }) {
  const cash = useCash(), m = s.money, [i, at] = useState<number>(), n = m.line.length, all = m.line.map((l) => l[1]), hi = Math.max(...all, 1), lo = Math.min(...all, 0), H = 92, y = (v: number) => 6 + (1 - (v - lo) / (hi - lo || 1)) * (H - 14), late = m.late.reduce((a, b) => a + b.a, 0), low = m.line.findIndex((l) => l[0] === m.low?.[0]);
  const pays = new Map<number, number>(); for (const p of m.next) { const j = P.gap(m.line[0]?.[0] ?? p.d, p.d); if (j >= 0 && j < n) pays.set(j, (pays.get(j) ?? 0) + p.a); }
  const big = Math.max(...pays.values(), 1);
  const on = (l: (typeof m.line)[number]) => { const due = m.next.filter((p) => p.d === l[0]); return `${dayName(l[0])}: حول ${cash(l[1])}${due.length > 2 ? `، وعليك ${due.length} دفعات بـ${cash(due.reduce((a, p) => a + p.a, 0))}` : due.length ? `، وعليك ${due.map((p) => `${p.t} ${cash(p.a)}`).join(' و')}` : ''}`; };
  const rest = m.low ? `أقل شي يوصله ${cash(m.low[1])}، ${P.name(m.low[0])}` : 'التوقع ما وصل';
  return (
    <Tile title="فلوسك الجاية" ask="وش علي أدفع هالشهر، ويكفيني اللي بالبنك؟" grow={grow} base={base}>
      <View><Big value={cash(m.bal)} unit="ريال في البنك" /><Steady all={[rest, ...m.line.map(on)]}>{i == null || !m.line[i] ? rest : on(m.line[i])}</Steady></View>
      {n > 1 && <Plot h={H + 34} n={n} at={at} label={`الرصيد المتوقع لـ${n} يوم. ${m.next.map((p) => `${p.t} ${cash(p.a)} ${P.name(p.d)}`).join('، ')}`}>{(w) => { const x = (j: number) => w - 6 - (j / (n - 1)) * (w - 12), d = path(all, x, y); return <><Svg width={w} height={H + 16}>
        <Path d={`${d}L${x(n - 1)} ${H}L${x(0)} ${H}Z`} fill={C.data} opacity={0.1} /><Path d={d} fill="none" stroke={C.data} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        <Line x1={0} x2={w} y1={H} y2={H} stroke={FAINT} strokeWidth={1} />{i != null && <Line x1={x(i)} x2={x(i)} y1={0} y2={H} stroke={MID} strokeWidth={1} />}
        {low >= 0 && <Circle cx={x(low)} cy={y(all[low])} r={5} fill={C.solid} stroke={all[low] < 0 ? C.red : C.data} strokeWidth={3} />}
        {[...pays].map(([j, a]) => <Circle key={j} cx={x(j)} cy={H} r={3 + 6 * Math.sqrt(a / big)} fill={C.data} stroke={C.solid} strokeWidth={2} />)}
      </Svg><Tag x={0} y={H + 14} w={w}>اليوم</Tag><Tag x={w} y={H + 14} w={w}>{dayName(m.line[n - 1][0])}</Tag></>; }}</Plot>}
      <View style={{ gap: 3 }}>
        {m.late.length > 0 && <View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1, minWidth: 0 }}><Say red>{`${many(m.late.length, 'دفعة', 'دفعتين', 'دفعات', 'دفعة')} فات موعدها وما بانت`}</Say></View><Sum red>{cash(late)}</Sum></View>}
        {[...m.next].sort((a, b) => b.a - a.a).slice(0, 4).sort((a, b) => (a.d < b.d ? -1 : 1)).map((p) => <View key={p.t + p.d} style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1, minWidth: 0 }}><Say strong lines={1}>{p.t}</Say></View><Say>{dayName(p.d)}</Say><Sum>{cash(p.a)}</Sum></View>)}
      </View>
      <Say size={12.5}>{`رصيد البنك من كشف ${dayName(m.d)}. الخط توقع بصير، والدواير دفعات عليك: الأكبر أكثر.`}</Say>
    </Tile>
  );
}

const HOURS = ['12 الليل', '3 الفجر', '6 الصبح', '9 الصبح', '12 الظهر', '3 العصر', '6 المغرب', '9 الليل'];
const shade = (v: number) => { const mix = (a: number, b: number) => Math.round(a + (b - a) * v); return `rgb(${mix(240, 84)},${mix(236, 60)},${mix(250, 178)})`; };
function When({ s, grow, base }: { s: Shop; grow?: number; base?: number }) {
  const { grid, n } = s.hours, [i, at] = useState<[number, number]>(), top = Math.max(...grid.flat(), 1), now = new Date(), byHour = HOURS.map((_, h) => grid.reduce((a, r) => a + r[h], 0)), byDay = grid.map((r) => r.reduce((a, b) => a + b, 0)), h = byHour.indexOf(Math.max(...byHour)), d = byDay.indexOf(Math.max(...byDay)), here = [now.getDay(), Math.floor(now.getHours() / 3)];
  const on = (a: number, b: number) => `${P.DAYS[a]} من ${HOURS[b]}: ${orders(grid[a][b])}`, rest = n ? `أكثر الطلبات من ${HOURS[h]} لين ${HOURS[(h + 1) % 8]}، وأقوى يوم ${P.DAYS[d]}` : 'ما فيه طلبات تكفي للحين';
  return (
    <Tile title="متى يشترون" ask="وش أفضل وقت أنشر وأزيد الإعلان حسب وقت الطلبات؟" grow={grow} base={base}>
      <Steady size={14.5} all={[rest, ...grid.flatMap((r, a) => r.map((_, b) => on(a, b)))]}>{i ? on(...i) : rest}</Steady>
      <View {...((DESK ? { onPointerLeave: () => at(undefined) } : {}) as object)} accessible={!DESK} accessibilityLabel={`وقت الطلبات. أكثرها من ${HOURS[h]}`} style={{ gap: 3 }}>
        {grid.map((r, a) => <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><View style={{ width: 54 }}><Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ color: a === here[0] ? C.text : C.sub, fontSize: 12, lineHeight: 19, fontWeight: a === here[0] ? '700' : '400', textAlign: 'right' }}>{P.DAYS[a]}</Text></View>
          {r.map((v, b) => <View key={b} {...((DESK ? { onPointerEnter: () => at([a, b]) } : { onTouchStart: () => at([a, b]) }) as object)} style={{ flex: 1, height: 24, borderRadius: 6, backgroundColor: shade(v / top), borderWidth: a === here[0] && b === here[1] ? 2 : 0, borderColor: C.ink }} />)}</View>)}
        <View style={{ flexDirection: 'row', gap: 3, paddingStart: 57 }}>{['12', '3', '6', '9', '12', '3', '6', '9'].map((x, b) => <View key={b} style={{ flex: 1 }}><Text maxFontSizeMultiplier={1} style={{ color: C.sub, fontSize: 11.5, lineHeight: 18, textAlign: 'right' }}>{b === 0 || b === 4 ? `${x} ${b ? 'ظ' : 'ل'}` : x}</Text></View>)}</View>
      </View>
      <Say size={12.5}>{`${orders(n)} في آخر 60 يوم. الأغمق أكثر، واللي حوله إطار هو الحين.`}</Say>
    </Tile>
  );
}

function Ads({ s, grow, base }: { s: Shop; grow?: number; base?: number }) {
  const cash = useCash(), rows = s.ads.rows, top = Math.max(...rows.map((r) => Math.max(r.back, (r.need ?? 0) * 1.3)), 1);
  return (
    <Tile title="ريال الإعلان" ask="وش الإعلان اللي أزيده ووش اللي أوقفه؟" grow={grow} base={base}>
      {rows.length ? <Say>كل ريال صرفته آخر 7 أيام، كم رجّع لك مبيعات.</Say> : <Say>ما فيه إعلان صرف هالأسبوع.</Say>}
      <View style={{ gap: 14 }}>{rows.slice(0, 5).map((r) => { const bad = r.v === 'bad'; return (
        <View key={r.p + r.t} accessible accessibilityLabel={`${r.p}، ${r.t}: كل ريال رجّع ${r.back.toFixed(1)}. ${orders(r.orders)}`} style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}><View style={{ flex: 1, minWidth: 0 }}><Say strong lines={1}>{r.t}</Say></View><Text style={{ color: bad ? C.alert : C.text, fontSize: 17, lineHeight: 28, fontWeight: '700' }}>{ltr(r.back.toFixed(1))}</Text></View>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: C.line }}><View style={{ width: `${Math.max(1.5, (r.back / top) * 100)}%`, height: 10, borderRadius: 5, ...(r.v === 'small' ? { backgroundColor: C.rest } : fill(bad)) }} />{!!r.need && <View style={{ position: 'absolute', start: `${(r.need / top) * 100}%`, top: -3, width: 2, height: 16, borderRadius: 1, backgroundColor: r.back > r.need ? C.card : C.text }} />}</View>
          <Say size={12.5}>{`${r.p}، صرف ${cash(r.spend)}، ${orders(r.orders)}${r.v === 'small' ? '، والعدد قليل ما ينحكم عليه' : r.after == null ? '' : r.after >= 0 ? `، وكسّبك ${cash(r.after)}` : `، وخسّرك ${cash(-r.after)}`}`}</Say>
        </View>); })}</View>
      {rows.some((r) => r.need) && <Say size={12.5}>الخط الواقف: التعادل. بعده ربح، وقبله خسارة.</Say>}
    </Tile>
  );
}

function Goods({ s, grow, base }: { s: Shop; grow?: number; base?: number }) {
  const cash = useCash(), rows = s.goods.rows.slice(0, 5), top = Math.max(...rows.map((r) => Math.abs(r.net)), 1);
  return (
    <Tile title="وش يكسّبك" ask="وش المنتج اللي يستاهل أركز عليه الشهر الجاي؟" grow={grow} base={base}>
      <Say>ربح كل منتج آخر 30 يوم، بعد تكلفته وإعلانه.</Say>
      <View style={{ gap: 14 }}>{rows.map((r) => <View key={r.t} accessible accessibilityLabel={`${r.t}: ربح ${cash(r.net)}، ${cash(r.each)} بالحبة`} style={{ gap: 5 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}><View style={{ flex: 1, minWidth: 0 }}><Say strong lines={1}>{r.t}</Say></View><Text style={{ color: r.net < 0 ? C.alert : C.text, fontSize: 17, lineHeight: 28, fontWeight: '700' }}>{cash(r.net)}</Text></View>
        <View style={{ width: `${Math.max(1.5, (Math.abs(r.net) / top) * 100)}%`, height: 10, borderRadius: 5, ...fill(r.net < 0) }} />
        <Say size={12.5}>{`${cash(r.each)} ريال بالحبة، وانباع ${num(r.units)}`}</Say></View>)}</View>
      {!rows.length && <Say>ما انباع شي هالشهر.</Say>}
    </Tile>
  );
}

function Do({ f, rule, stack }: { f: First; rule: boolean; stack: boolean }) {
  const go = useAsk(), who = employee(f.emp)!;
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 11 }}>{rule && <View style={{ position: 'absolute', top: 0, start: 46, end: 8, height: 1, backgroundColor: C.line }} />}
      <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }}><Mark id={f.emp} size={34} /></View>
      <View style={{ flex: 1, minWidth: 0, flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'stretch' : 'center', columnGap: 18, rowGap: 3, minHeight: 34 }}>
        <View style={stack ? {} : { flex: 1, minWidth: 0 }}><Say strong size={14.5}>{f.t}</Say></View>
        <View style={{ flexDirection: 'row', gap: 18 }}>{!!f.plan && <Put text={f.plan} day={f.d} />}{!!f.ask && <Link label={`اسأل ${who.name}`} onPress={() => go(f.emp, f.ask!)} />}</View>
      </View>
      <RoundButton label={`أخفها 3 أيام: ${f.t}`} size={34} onPress={() => S.dismiss(f.k)}><Icon name="x" size={14} color={C.sub} /></RoundButton>
    </View>
  );
}

export function Top({ most = 3, flush = true, half }: { most?: number; flush?: boolean; half?: boolean }) {
  const { wide, room } = useLayout(), stack = half || !wide || room < 700, x = S.useShop(), all = S.firsts(x), [more, setMore] = useState(false); if (!x.s || !all.length) return null;
  return (
    <View style={{ gap: 10, ...(half && { flex: 1 }) }}>
      <Title flush={flush} more={all.length > most && <More plain label={more ? 'أقل' : `و${all.length - most} بعد`} onPress={() => setMore(!more)} />}>الأهم الحين</Title>
      <View style={{ marginHorizontal: flush ? 0 : 16, borderRadius: 28, borderCurve: 'continuous', backgroundColor: C.card, paddingStart: 14, paddingEnd: 6, ...(half && { flex: 1 }) }}>{(more ? all : all.slice(0, most)).map((f, i) => <Do key={f.k} f={f} rule={i > 0} stack={stack} />)}</View>
    </View>
  );
}

export function useShopNear() {
  const { pc, online, paired } = useStore();
  useEffect(() => { if (!pc || !online || !paired) return; const go = () => { S.refresh(); }; go(); const t = setInterval(go, 60_000), s = AppState.addEventListener('change', (x) => { if (x === 'active') go(); }); return () => { clearInterval(t); s.remove(); }; }, [pc, online, paired]);
}
const Fresh = () => { const { s, busy, bad, hide } = S.useShop(), { pc, online } = useStore(), ok = pc && online; return (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{busy ? 'أحدّثها…' : s ? `${bad && ok ? 'ما تحدثت، ' : ''}${short(s.at)}` : ''}</Text>
    {ok && <RoundButton label="حدّث أرقام المتجر" size={36} disabled={busy} onPress={() => { S.refresh(true); }}><Icon name="spin" size={16} color={C.sub} /></RoundButton>}
    <RoundButton label={hide ? 'أظهر المبالغ' : 'أخفِ المبالغ'} selected={hide} size={36} onPress={() => S.hide(!hide)}><Icon name={hide ? 'eyeOff' : 'eye'} size={18} color={C.sub} /></RoundButton></View>); };
const Wait = () => { const { busy } = S.useShop(), { pc, online } = useStore(); return <Say>{!online ? 'تطلع أول ما يرجع النت.' : !pc ? 'تطلع أول ما يشتغل جهاز البيت.' : busy ? 'أجيب أرقام متجرك…' : 'ما وصلت الأرقام للحين. اضغط زر التحديث فوق.'}</Say>; };

export function Store({ two, title = 'متجرك' }: { two?: boolean; title?: string }) {
  const { s, mine, hide } = S.useShop(), row = (a: ReactNode) => <View style={{ flexDirection: two ? 'row' : 'column', gap: 14 }}>{a}</View>, g = (n: number) => (two ? { grow: n } : {});
  return (
    <Hide value={hide}><View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 }}><Text accessibilityRole="header" style={{ color: C.text, fontSize: 17, lineHeight: 28, fontWeight: '700' }}>{title}</Text><Fresh /></View>
      {!s ? <Wait /> : <>
        {row(<><Pulse s={s} {...g(5)} /><Race s={s} goal={mine.goal} {...g(7)} /></>)}
        {row(<><Shelf s={s} {...g(7)} /><Money s={s} {...g(5)} /></>)}
        {!!s.sell?.length && <Sell s={s} />}
        {row(<><When s={s} {...g(1)} /><Ads s={s} {...g(1)} /><Goods s={s} {...g(1)} /></>)}
      </>}
    </View></Hide>
  );
}

export function Numbers({ row }: { row?: boolean }) {
  const { s, hide, mine } = S.useShop(); if (!s) return null;
  const v = (n: number) => (hide ? '•••' : num(n)), open = () => { buzz(); goTo('/store'); }, k = P.today(), m = s.month, item = s.stock[0], left = item ? P.gap(k, item.out) : 0, pay = s.money.next.find((p) => p.d >= k), ad = s.ads.rows[0];
  const all = [
    [`مبيعات ${P.name(s.day.d)}`, v(s.day.sales), `${orders(s.day.orders)}، وربحك ${v(s.day.net)}`],
    [`ربح ${P.month(m.a)}`, v(m.net), mine.goal ? (mine.goal > m.net ? `باقي ${v(mine.goal - m.net)} على هدفك` : 'وصلت هدفك') : m.expect ? `متوقع يقفل على ${v(m.expect)}` : orders(m.orders)],
    pay && ['أقرب دفعة عليك', v(pay.a), `${pay.t}، ${P.name(pay.d)}`],
    ad && ['كل ريال إعلان رجّع', ltr(ad.back.toFixed(1)), ad.t],
    item && (item.have <= 0 ? ['منتج خلص', 'خلص', item.t] : ['أقرب منتج يخلص', left <= 0 ? 'اليوم' : `بعد ${daysOf(left)}`, item.t]),
  ].filter((x) => !!x).slice(0, 4) as [string, string, string][];
  const cell = ([title, value, note]: [string, string, string], i: number) => (
    <Pressable key={title} accessibilityRole="button" accessibilityLabel={`${title}: ${value}، ${note}. افتح متجري`} onPress={open} style={({ pressed }) => ({ flex: 1, minWidth: 0, paddingHorizontal: 16, paddingVertical: 14, borderColor: C.line, borderStartWidth: i ? 1 : 0, opacity: pressed ? 0.6 : 1 })}>
      <Say size={13} lines={1}>{title}</Say><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: C.text, fontSize: 23, lineHeight: 37, fontWeight: '400', textAlign: 'right' }}>{value}</Text><Say size={13} lines={1}>{note}</Say>
    </Pressable>);
  const n = row ? 4 : 2, lines = Array.from({ length: Math.ceil(all.length / n) }, (_, i) => all.slice(i * n, i * n + n));
  return (
    <View style={{ gap: 10 }}>
      <Title flush={row} more={<More label="كله" say="متجري كله" onPress={() => goTo('/store')} />}>متجرك</Title>
      <View style={{ marginHorizontal: row ? 0 : 16, borderRadius: 28, borderCurve: 'continuous', backgroundColor: C.card, overflow: 'hidden' }}>{lines.map((x, i) => <View key={i} style={{ flexDirection: 'row', borderColor: C.line, borderTopWidth: i ? 1 : 0 }}>{x.map(cell)}</View>)}</View>
    </View>
  );
}
