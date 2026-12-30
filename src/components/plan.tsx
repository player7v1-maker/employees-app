import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { AppState, Pressable, ScrollView, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, LinearTransition, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { DESK, MS, useLayout } from '@/lib/desk';
import { employee, EMPLOYEES } from '@/lib/employees';
import * as P from '@/lib/plan';
import type { Shown, Task } from '@/lib/plan';
import { useRight } from '@/lib/right';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { span } from '@/lib/time';
import { More, Title } from './head';
import { Icon } from './icon';
import { buzz, RoundButton, tock, yay } from './tap';
import { toast } from './toast';
import { Text, TextInput } from './text';
import { goTo } from '@/lib/go';

type Press = { pressed: boolean; hovered?: boolean };
const SOFT = 'rgba(19,19,19,0.06)', MARK = 'app/plan';
const count = (n: number, one: string, two: string, many: string) => (n === 1 ? one : n === 2 ? two : n < 11 ? `${n} ${many}` : `${n} ${one}`);
const howMany = (n: number) => count(n, 'مهمة', 'مهمتين', 'مهام');

const did = (say: string, was: Task[], gone: string[] = []) => toast(say, was.length || gone.length ? () => { for (const id of gone) P.drop(id); if (was.length) P.restore(was); } : undefined);
export const Link = ({ label, onPress, red }: { label: string; onPress: () => void; red?: boolean }) => <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={12} onPress={() => { buzz(); onPress(); }} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}><Text style={{ color: red ? C.alert : C.text, fontSize: 13, lineHeight: 21, fontWeight: '500', textDecorationLine: 'underline' }}>{label}</Text></Pressable>;

const move = (id: string, d?: string) => { const t = P.tasks().find((x) => x.id === id); if (!t || t.d === d) return; P.edit(id, { d, ...(!d && { h: undefined, r: undefined }) }); did(d ? `صارت ${P.name(d)}` : 'صارت بدون يوم', [t]); };
const tick = (t: Task) => { const real = P.tasks().find((x) => x.id === t.id); if (!real) return; P.tick(real); if (!real.done) did(`خلصت: ${real.t}`, [real], real.r ? [`${real.id}-${real.d}`] : []); };

const due = new Map<string, () => void>(); AppState.addEventListener('change', (x) => { if (x !== 'active') for (const f of [...due.values()]) f(); });
function useDone(t: Shown) {
  const [going, set] = useState(false);
  const press = () => {
    if (due.has(t.id)) return;
    if (t.done) { buzz(); return tick(t); }
    yay(); set(true); due.set(t.id, () => { if (due.delete(t.id)) { tick(t); set(false); } }); setTimeout(() => due.get(t.id)?.(), MS(620) + 60);
  };
  return { on: !!t.done || going, going, press };
}
const remove = (t: Task) => { const was = P.drop(t.id); if (was) did('انحذفت', [was]); };

function useDrag(ref: RefObject<unknown>, id: string, on: boolean) {
  useEffect(() => { const n = ref.current as HTMLElement | null; if (!DESK || !on || !n?.addEventListener) return; const go = (x: DragEvent) => { x.dataTransfer!.setData(MARK, id); x.dataTransfer!.effectAllowed = 'move'; }; n.draggable = true; n.addEventListener('dragstart', go); return () => { n.draggable = false; n.removeEventListener('dragstart', go); }; }, [ref, id, on]);
}
function useDrop(ref: RefObject<unknown>, day?: string) {
  const [over, set] = useState(false);
  useEffect(() => {
    const n = ref.current as HTMLElement | null; if (!DESK || !n?.addEventListener) return; let depth = 0;
    const ours = (x: DragEvent) => x.dataTransfer?.types.includes(MARK), enter = (x: DragEvent) => { if (ours(x)) { depth++; set(true); } }, leave = (x: DragEvent) => { if (ours(x) && --depth <= 0) { depth = 0; set(false); } }, on = (x: DragEvent) => { if (ours(x)) x.preventDefault(); }, down = (x: DragEvent) => { if (!ours(x)) return; x.preventDefault(); depth = 0; set(false); move(x.dataTransfer!.getData(MARK), day); };
    n.addEventListener('dragenter', enter); n.addEventListener('dragleave', leave); n.addEventListener('dragover', on); n.addEventListener('drop', down);
    return () => { n.removeEventListener('dragenter', enter); n.removeEventListener('dragleave', leave); n.removeEventListener('dragover', on); n.removeEventListener('drop', down); };
  }, [ref, day]);
  return over;
}

export function Add({ day, onDay, focus }: { day?: string; onDay?: (d?: string) => void; focus?: boolean }) {
  const [text, setText] = useState(''), box = useRef<ComponentRef<typeof TextInput>>(null), list = P.usePlan();
  useEffect(() => { if (day && DESK) box.current?.focus(); }, [day]);

  const paste = useRef((_: string) => {}); useEffect(() => { paste.current = (x) => { const made = P.write([text, x].filter((y) => y.trim()).join('\n'), day); setText(''); onDay?.(undefined); if (made.length) did(`انحطت ${howMany(made.length)}`, [], made.map((t) => t.id)); }; });
  useEffect(() => { const n = box.current as unknown as HTMLElement | null; if (!DESK || !n?.addEventListener) return; const f = (x: ClipboardEvent) => { const s = x.clipboardData?.getData('text/plain') ?? ''; if (s.split('\n').filter((y) => y.trim()).length < 2) return; x.preventDefault(); paste.current(s); }; n.addEventListener('paste', f); return () => n.removeEventListener('paste', f); }, []);
  const lines = text.split('\n').filter((x) => x.trim()), got = lines.length === 1 ? P.parse(lines[0]) : undefined, at = got && { ...got, d: got.d ?? day }, away = !!day && P.off(list, day);
  const go = () => { if (!lines.length) return; buzz(); const made = P.write(text, day); setText(''); onDay?.(undefined); did(made.length > 1 ? `انحطت ${howMany(made.length)}` : made[0].d ? `انحطت ${P.when(made[0])}` : 'انحطت بدون يوم', [], made.map((t) => t.id)); };
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, borderRadius: 15, borderCurve: 'continuous', backgroundColor: SOFT, paddingStart: 14, paddingEnd: 5 }}>
        <TextInput ref={box} autoFocus={focus} accessibilityLabel="اكتب مهمة بكلامك" value={text} onChangeText={setText} onSubmitEditing={go} submitBehavior="submit" returnKeyType="done" placeholder={day ? `وش عليك ${P.name(day)}؟` : 'الخميس أكلم مصنع العلبة 4 العصر'} placeholderTextColor="#76746D" style={{ flex: 1, minWidth: 0, color: C.text, fontSize: 15, minHeight: 44, textAlign: 'right', writingDirection: 'rtl', ...(DESK && { outlineStyle: 'none' as never }) }} />
        {!!lines.length && <RoundButton label="حطها في أيامي" size={36} color={C.ink} onPress={go}><Icon name="check" size={18} color={C.onInk} bold /></RoundButton>}
      </View>
      {(!!at || !!day) && <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingHorizontal: 6 }}>
        {!!at && <Text accessibilityLiveRegion="polite" numberOfLines={1} style={{ flexShrink: 1, color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{`${[at.r ? P.REPEAT[at.r] : '', P.when(at) || 'بدون يوم'].filter(Boolean).join('، ')}: ${at.t}`}</Text>}
        {!at && !!day && <><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{P.name(day)}</Text><Link label={away ? 'مو إجازة' : 'خلّه إجازة'} onPress={() => { P.setOff(day, !away); onDay?.(undefined); }} />{!away && <Link label={`كل ${P.DAYS[P.date(day).getDay()]} إجازة`} onPress={() => { P.setOff(day, true, true); onDay?.(undefined); }} />}<Link label="إلغاء" onPress={() => onDay?.(undefined)} /></>}
      </View>}
    </View>
  );
}

const Stroke = Animated.createAnimatedComponent(Path);
function Tick({ t, on, press, size = 18 }: { t: Shown; on: boolean; press: () => void; size?: number }) {
  const draw = useSharedValue(on ? 0 : 20), pop = useSharedValue(1), was = useRef(on);
  useEffect(() => { if (was.current === on) return; was.current = on; draw.value = on ? withDelay(MS(90), withTiming(0, { duration: MS(260), easing: Easing.out(Easing.cubic) })) : 20; if (on) pop.value = withSequence(withTiming(0.8, { duration: MS(90) }), withSpring(1, { damping: 11, stiffness: 300 })); }, [on, draw, pop]);
  const line = useAnimatedProps(() => ({ strokeDashoffset: draw.value })), body = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!t.done }} accessibilityLabel={`${t.done ? 'رجّعها' : 'خلصت'}: ${t.t}`} hitSlop={DESK ? 6 : 13} onPress={press} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      {({ hovered }: Press) => <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: 1.6, borderColor: t.done ? C.mine : C.text, backgroundColor: t.done ? C.mine : on ? C.ink : hovered ? 'rgba(19,19,19,0.14)' : undefined, alignItems: 'center', justifyContent: 'center' }, body]}>
        {on && <Svg width={size * 0.72} height={size * 0.72} viewBox="0 0 24 24"><Stroke animatedProps={line} d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="20 20" /></Svg>}
      </Animated.View>}
    </Pressable>
  );
}

function Strike({ go, top }: { go: boolean; top: number }) {
  const w = useSharedValue(0); useEffect(() => { w.value = go ? withDelay(MS(140), withTiming(1, { duration: MS(300), easing: Easing.out(Easing.cubic) })) : 0; }, [go, w]);
  const style = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', start: 0, top, height: 1.6, borderRadius: 1, backgroundColor: C.text }, style]} />;
}

const flow = DESK ? {} : { layout: LinearTransition.duration(300).easing(Easing.out(Easing.cubic)), exiting: FadeOut.duration(170) };

const side = (t: Shown) => [t.h != null ? P.at(t.h) : '', t.r ? P.REPEAT[t.r] : '', t.e ? `عند ${employee(t.e)?.name}` : ''].filter(Boolean).join(' · ');
const menu = (t: Task, open: () => void) => () => [[t.done ? 'رجّعها' : 'خلصت', () => tick(t)], ['عدّلها…', open], ...(t.d === P.today() ? [] : [['انقلها لليوم', () => move(t.id, P.today())]]), ...(t.d === P.plus(P.today(), 1) ? [] : [['انقلها لبكرة', () => move(t.id, P.plus(P.today(), 1))]]), ...(t.d ? [['بدون يوم', () => move(t.id)]] : []), ['احذفها', () => remove(t)]] as [string, () => void][];

function Item({ t, on, open, big, note, rule }: { t: Shown; on?: boolean; open: () => void; big?: boolean; note?: string; rule?: boolean }) {
  const { on: done, going, press } = useDone(t), [tall, setTall] = useState(0);
  const ref = useRef<ComponentRef<typeof View>>(null), more = [note, side(t)].filter(Boolean).join(' · '); useDrag(ref, t.id, !t.ghost && !t.done); useRight(ref, t.ghost ? () => [['عدّلها…', open]] : menu(t, open));
  const lh = big ? 26 : 20;
  return (
    <Animated.View {...flow}>
    {rule && <View style={{ height: 1, marginStart: 34, backgroundColor: 'rgba(19,19,19,0.09)' }} />}
    <View ref={ref} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: big ? 12 : 7, minHeight: big ? 46 : undefined, paddingVertical: big ? 10 : 4, paddingHorizontal: big ? 0 : 5, borderRadius: 10, backgroundColor: on ? SOFT : undefined, opacity: t.ghost ? 0.5 : 1 }}>
      <View style={{ paddingTop: 2 }}>{t.ghost ? <View style={{ width: big ? 22 : 15, height: big ? 22 : 15, borderRadius: 11, borderWidth: 1.4, borderStyle: 'dashed', borderColor: C.sub }} /> : <Tick t={t} on={done} press={press} size={big ? 22 : 15} />}</View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t.t}${more && `، ${more}`}، عدّلها`} onPress={open} style={({ pressed }) => ({ flex: 1, minWidth: 0, opacity: pressed ? 0.6 : 1 })}>
        <View onLayout={(x) => setTall(x.nativeEvent.layout.height)} style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
          <Text numberOfLines={big ? 3 : 2} style={{ color: done ? C.sub : C.text, fontSize: big ? 15.5 : 12.5, lineHeight: lh, fontWeight: '500', writingDirection: 'rtl', textAlign: 'right', ...((t.done || (going && tall > lh * 1.6)) && { textDecorationLine: 'line-through' }) }}>{t.t}</Text>
          {going && tall <= lh * 1.6 && <Strike go top={lh * 0.52} />}
        </View>
        {!!more && !t.done && <Text numberOfLines={1} style={{ color: C.sub, fontSize: big ? 13 : 11, lineHeight: big ? 21 : 17, textAlign: 'right' }}>{more}</Text>}
      </Pressable>
    </View>
    </Animated.View>
  );
}

const Chip = ({ label, on, onPress, say }: { label: string; on?: boolean; onPress: () => void; say?: string }) => <Pressable accessibilityRole="button" accessibilityLabel={say ?? label} accessibilityState={{ selected: !!on }} onPress={() => { buzz(); onPress(); }} style={({ pressed, hovered }: Press) => ({ height: DESK ? 34 : 42, borderRadius: DESK ? 11 : 13, borderCurve: 'continuous', paddingHorizontal: 13, justifyContent: 'center', backgroundColor: on ? C.ink : hovered ? 'rgba(19,19,19,0.12)' : SOFT, opacity: pressed ? 0.6 : 1 })}><Text style={{ color: on ? C.onInk : C.text, fontSize: 13, lineHeight: 21, fontWeight: '500' }}>{label}</Text></Pressable>;
const Line = ({ name, children }: { name: string; children: ReactNode }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text style={{ width: 52, color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{name}</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>{children}</ScrollView></View>;

export function Edit({ id, close, card }: { id: string; close: () => void; card?: boolean }) {
  const t = P.usePlan().find((x) => x.id === id), { send } = useStore(), [text, setText] = useState(t?.t ?? ''), latest = useRef(text); useEffect(() => { latest.current = text; });
  const mine = useRef(false);
  useEffect(() => { if (!mine.current && t) setText(t.t); }, [t?.t]);
  const keep = () => { if (!mine.current) return; mine.current = false; const s = latest.current.trim(); if (s && s !== P.tasks().find((x) => x.id === id)?.t) P.edit(id, { t: s.slice(0, 300) }); };
  useEffect(() => keep, []); useEffect(() => { if (!t) close(); }, [t, close]);
  if (!t) return null;
  const k = P.today(), days = Array.from({ length: 8 }, (_, i) => P.plus(k, i)), far = t.d && !days.includes(t.d) ? t.d : undefined, step = (n: number) => P.edit(id, { d: t.d ?? k, h: Math.max(0, Math.min(1425, (t.h ?? 960) + n)) });
  const give = (e: (typeof EMPLOYEES)[number]) => { keep(); const on = t.e === e.id; P.edit(id, { e: on ? undefined : e.id }); if (!on) { send(e.id, `هذي من خطة أيامي، سوّها لي: ${latest.current.trim() || t.t}${t.d ? `\nموعدها: ${P.when(t)}` : ''}`); did(`راحت ل${e.name}`, []); } };
  return (
    <View style={{ gap: 10, padding: 14, borderRadius: 18, borderCurve: 'continuous', backgroundColor: card ? C.card : '#fff' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <TextInput accessibilityLabel="المهمة" value={text} onChangeText={(x) => { mine.current = true; setText(x); }} onBlur={keep} onSubmitEditing={() => { keep(); close(); }} submitBehavior="blurAndSubmit" returnKeyType="done" style={{ flex: 1, minWidth: 0, color: C.text, fontSize: 16, minHeight: 40, textAlign: 'right', writingDirection: 'rtl', ...(DESK && { outlineStyle: 'none' as never }) }} />
        <Link label="احذفها" red onPress={() => { close(); remove(t); }} /><RoundButton label="تم التعديل" size={38} onPress={() => { keep(); close(); }}><Icon name="x" size={17} color={C.sub} /></RoundButton>
      </View>
      <Line name="اليوم">{far && <Chip label={P.name(far)} on onPress={() => {}} />}{days.map((d) => <Chip key={d} label={P.name(d)} on={t.d === d} onPress={() => P.edit(id, { d })} />)}<Chip label="+ أسبوع" say="أسبوع زيادة" onPress={() => P.edit(id, { d: P.plus(t.d ?? k, 7) })} /><Chip label="بدون يوم" on={!t.d} onPress={() => P.edit(id, { d: undefined, h: undefined, r: undefined })} /></Line>
      <Line name="الوقت">{t.h != null && <><Chip label="−" say="قدّم ربع ساعة" onPress={() => step(-15)} /><Text accessibilityLiveRegion="polite" style={{ color: C.text, fontSize: 14, lineHeight: 23, fontWeight: '700', minWidth: 62, textAlign: 'center' }}>{P.at(t.h)}</Text><Chip label="+" say="أخّر ربع ساعة" onPress={() => step(15)} /></>}<Chip label="بدون وقت" on={t.h == null} onPress={() => P.edit(id, { h: undefined })} />{[600, 780, 960, 1200].map((h) => <Chip key={h} label={P.at(h)} on={t.h === h} onPress={() => P.edit(id, { h, d: t.d ?? k })} />)}</Line>
      <Line name="تتكرر"><Chip label="مرة" on={!t.r} onPress={() => P.edit(id, { r: undefined })} />{[1, 7, 30].map((r) => <Chip key={r} label={P.REPEAT[r]} on={t.r === r} onPress={() => P.edit(id, { r, d: t.d ?? k })} />)}</Line>
      <Line name="عطها">{EMPLOYEES.map((e) => <Chip key={e.id} label={e.name} say={`عط المهمة ل${e.name}`} on={t.e === e.id} onPress={() => give(e)} />)}</Line>
    </View>
  );
}

export function useNow() { const [now, set] = useState(() => new Date()); useEffect(() => { const t = setInterval(() => set(new Date()), 30_000); return () => clearInterval(t); }, []); return now; }
const until = (m: number) => (m < 1 ? 'الحين' : `بعد ${span(m < 90 ? m : Math.round(m / 30) * 30)}`);
const soon = (list: Task[], now: Date) => { const c = P.coming(list, now); return c ? `${c.t.t}، ${c.in < 360 ? until(c.in) : P.when(c.t)}` : ''; };

function Column({ k, list, first, sel, setSel, edit, setEdit }: { k: string; list: Task[]; first: boolean; sel?: string; setSel: (d?: string) => void; edit?: string; setEdit: (id?: string) => void }) {
  const ref = useRef<ComponentRef<typeof View>>(null), over = useDrop(ref, k), tight = useLayout().room < 880, here = k === P.today(), all = P.dayOf(list, k), away = P.off(list, k), [more, setMore] = useState(false), show = more ? all : all.slice(0, 5), open = all.filter((t) => !t.done).length;
  useRight(ref, () => [['حط مهمة هنا', () => setSel(k)], [away ? 'مو إجازة' : 'خلّه إجازة', () => P.setOff(k, !away)], [`كل ${P.DAYS[P.date(k).getDay()]} إجازة`, () => P.setOff(k, true, true)]]);
  return (
    <View ref={ref} style={{ flex: here ? 1.45 : 1, minWidth: 0, gap: 6, paddingHorizontal: 5, paddingVertical: 8, borderRadius: here || over ? 16 : 0, borderStartWidth: first || here ? 0 : 1, borderColor: 'rgba(19,19,19,0.07)', backgroundColor: over ? 'rgba(19,19,19,0.10)' : here ? '#fff' : undefined }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${P.name(k)}، ${away ? 'إجازة' : open ? howMany(open) : 'فاضي'}، حط فيه مهمة`} accessibilityState={{ selected: sel === k }} onPress={() => setSel(sel === k ? undefined : k)} style={({ pressed, hovered }: Press) => ({ flexDirection: 'row', alignItems: 'center', gap: tight ? 2 : 7, minHeight: 38, paddingHorizontal: tight ? 0 : 5, borderRadius: 11, backgroundColor: sel === k ? 'rgba(19,19,19,0.10)' : hovered ? SOFT : undefined, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ minWidth: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: here ? C.ink : undefined }}><Text style={{ color: here ? C.onInk : away ? C.sub : C.text, fontSize: 15, lineHeight: 24, fontWeight: '700' }}>{P.date(k).getDate()}</Text></View>
        <Text numberOfLines={1} style={{ flex: 1, color: here ? C.text : C.sub, fontSize: tight ? 11.5 : 12.5, lineHeight: 20, fontWeight: here ? '700' : '500', textAlign: 'right' }}>{here ? 'اليوم' : k === P.plus(P.today(), 1) ? 'بكرة' : P.DAYS[P.date(k).getDay()].slice(tight ? 2 : 0)}</Text>
      </Pressable>
      {show.map((t) => <Item key={t.id + (t.ghost ? k : '')} t={t} on={edit === t.id} open={() => setEdit(edit === t.id ? undefined : t.id)} />)}
      {all.length > 5 && <View style={{ paddingHorizontal: 5 }}><Link label={more ? 'أقل' : `و${howMany(all.length - 5)} بعد`} onPress={() => setMore(!more)} /></View>}
      {!all.length && (away || here) && <Text style={{ color: C.sub, fontSize: 12, lineHeight: 20, paddingHorizontal: 5, textAlign: 'right' }}>{away ? 'إجازة' : 'ما عليك شي'}</Text>}
    </View>
  );
}

function Pill({ t, open, on, red }: { t: Task; open: () => void; on: boolean; red?: boolean }) {
  const { on: done, press } = useDone(t);
  const ref = useRef<ComponentRef<typeof View>>(null); useDrag(ref, t.id, true); useRight(ref, menu(t, open));
  return (
    <View ref={ref} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, maxWidth: 320, borderRadius: 12, paddingHorizontal: 11, backgroundColor: on ? 'rgba(19,19,19,0.13)' : SOFT }}>
      <Tick t={t} on={done} press={press} size={15} />
      <Pressable accessibilityRole="button" accessibilityLabel={`${t.t}${t.d ? `، من ${P.name(t.d)}` : ''}، عدّلها`} onPress={open} style={({ pressed }) => ({ flexShrink: 1, flexDirection: 'row', gap: 7, opacity: pressed ? 0.6 : 1 })}><Text numberOfLines={1} style={{ flexShrink: 1, color: done ? C.sub : C.text, fontSize: 13, lineHeight: 21, fontWeight: '500', textAlign: 'right', ...(done && { textDecorationLine: 'line-through' }) }}>{t.t}</Text>{red && <Text style={{ color: C.alert, fontSize: 12, lineHeight: 21 }}>{P.name(t.d!)}</Text>}</Pressable>
    </View>
  );
}
const Spread = ({ list }: { list: Task[] }) => <Link label="وزّعها على أيامي" onPress={() => { const was = P.spread(list); did(`توزعت ${howMany(was.length)}`, was); }} />;

export function Board() {
  const list = P.usePlan(), now = useNow(), [week, setWeek] = useState(0), [sel, setSel] = useState<string>(), [edit, setEdit] = useState<string>(), free = useRef<ComponentRef<typeof View>>(null), over = useDrop(free);
  const k = P.today(), days = Array.from({ length: 7 }, (_, i) => P.plus(k, week * 7 + i)), late = P.late(list), loose = P.loose(list), next = soon(list, now), [a, b] = [days[0], days[6]];
  useEffect(() => { if (!edit && !sel) return; const f = (x: KeyboardEvent) => { if (x.key === 'Escape') { x.stopPropagation(); setEdit(undefined); setSel(undefined); } }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, [edit, sel]);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 32 }}>
        <Text accessibilityRole="header" style={{ color: C.text, fontSize: 17, lineHeight: 28, fontWeight: '700' }}>أيامي</Text>
        <View style={{ flex: 1, minWidth: 0 }}>{!!next && <Text numberOfLines={1} style={{ color: C.sub, fontSize: 13.5, lineHeight: 22, textAlign: 'right' }}>{`الجاي: ${next}`}</Text>}</View>
        <Bar all={P.dayOf(list, k)} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}><RoundButton label="الأسبوع اللي قبل" size={34} onPress={() => setWeek(week - 1)}><Icon name="back" size={17} color={C.text} /></RoundButton><Pressable accessibilityRole="button" accessibilityLabel="ارجع لهالأسبوع" disabled={!week} onPress={() => setWeek(0)}><Text style={{ minWidth: 96, textAlign: 'center', color: week ? C.text : C.sub, fontSize: 12.5, lineHeight: 20, fontWeight: week ? '700' : '500' }}>{`${P.date(a).getDate()}${P.month(a) === P.month(b) ? '' : ` ${P.month(a)}`} - ${P.date(b).getDate()} ${P.month(b)}`}</Text></Pressable><RoundButton label="الأسبوع الجاي" size={34} onPress={() => setWeek(week + 1)}><View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="back" size={17} color={C.text} /></View></RoundButton></View>
      </View>
      <View style={{ borderRadius: 22, borderCurve: 'continuous', backgroundColor: C.card, padding: 14, gap: 12 }}>
      <Add day={sel} onDay={setSel} />
      {late.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}><Text style={{ color: C.alert, fontSize: 13.5, lineHeight: 22, fontWeight: '700' }}>{`متأخر ${late.length}`}</Text>{late.slice(0, 6).map((t) => <Pill key={t.id} t={t} red on={edit === t.id} open={() => setEdit(edit === t.id ? undefined : t.id)} />)}{late.length > 6 && <Link label={`و${late.length - 6} بعد`} onPress={() => goTo('/plan')} />}<Spread list={list} /></View>}
      <View style={{ flexDirection: 'row', minHeight: 138 }}>{days.map((d, i) => <Column key={d} k={d} list={list} first={!i || days[i - 1] === k} sel={sel} setSel={setSel} edit={edit} setEdit={setEdit} />)}</View>
      {!!edit && <Edit key={edit} id={edit} close={() => setEdit(undefined)} />}
      <View ref={free} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, minHeight: 36, borderRadius: 12, backgroundColor: over ? 'rgba(19,19,19,0.10)' : undefined }}><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, fontWeight: '500' }}>بدون يوم</Text>{loose.slice(0, 8).map((t) => <Pill key={t.id} t={t} on={edit === t.id} open={() => setEdit(edit === t.id ? undefined : t.id)} />)}{loose.length > 8 && <Link label={`و${loose.length - 8} بعد`} onPress={() => goTo('/plan')} />}{!loose.length && <Text style={{ color: '#76746D', fontSize: 13, lineHeight: 21 }}>اللي ما حددت يومها تجي هنا، واسحبها لأي يوم.</Text>}</View>
      </View>
    </View>
  );
}

function Bar({ all, wide }: { all: Shown[]; wide?: boolean }) {
  const real = all.filter((t) => !t.ghost), n = real.filter((t) => t.done).length, go = useSharedValue(n / Math.max(1, real.length)), part = n / Math.max(1, real.length);
  useEffect(() => { go.value = withTiming(part, { duration: MS(480), easing: Easing.out(Easing.cubic) }); }, [part, go]);
  const style = useAnimatedStyle(() => ({ width: `${go.value * 100}%` })); if (!n) return null;
  return (
    <View accessible accessibilityLabel={`خلصت ${n} من ${real.length}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ ...(wide ? { flex: 1 } : { width: 90 }), height: 6, borderRadius: 3, backgroundColor: '#DFDED9', overflow: 'hidden' }}><Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: C.ink }, style]} /></View>
      <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, fontVariant: ['tabular-nums'] }}>{n === real.length ? 'خلصت كلها' : `${n} من ${real.length}`}</Text>
    </View>
  );
}

export function Week() {
  const list = P.usePlan(), now = useNow(), k = P.today(), [sel, setSel] = useState<string>(), day = sel && sel >= k ? sel : k, all = P.dayOf(list, day), show = all.slice(0, 4), open = all.filter((t) => !t.done), late = P.late(list), next = day === k ? P.coming(list, now) : undefined, here = !!next && show.some((t) => t.id === next.t.id);
  const page = (more = {}) => { buzz(); goTo({ pathname: '/plan', params: more }); };
  const [wide, setWide] = useState(0), i = P.gap(k, day), x = useSharedValue(i); useEffect(() => { x.value = withSpring(i, { damping: 24, stiffness: 260 }); }, [i, x]);
  const spot = useAnimatedStyle(() => ({ transform: [{ translateX: (-x.value * wide) / 7 }] }));
  return (
    <View style={{ gap: 10 }}>
      <Title more={<More label={late.length ? `متأخر ${late.length}` : 'كلها'} say={late.length ? `كل أيامي، ${howMany(late.length)} متأخرة` : 'كل أيامي'} red={!!late.length} onPress={() => page()} />}>أيامي</Title>
      <Animated.View {...flow} style={{ marginHorizontal: 14, padding: 14, borderRadius: 24, borderCurve: 'continuous', backgroundColor: C.card, gap: 8 }}>
        <View onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={{ flexDirection: 'row' }}>
          {wide > 0 && <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 21, start: (wide / 7 - 38) / 2, width: 38, height: 38, borderRadius: 19, backgroundColor: C.ink }, spot]} />}
          {Array.from({ length: 7 }, (_, j) => P.plus(k, j)).map((d) => { const on = d === day, n = P.dayOf(list, d).filter((t) => !t.done).length, away = P.off(list, d); return (
          <Pressable key={d} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${P.name(d)}، ${away ? 'إجازة' : n ? howMany(n) : 'فاضي'}`} onPress={() => { tock(); setSel(d); }} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 3, minHeight: 72, opacity: pressed ? 0.6 : 1 })}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ color: on ? C.text : C.sub, fontSize: 11, lineHeight: 18, fontWeight: on ? '700' : '400' }}>{d === k ? 'اليوم' : P.DAYS[P.date(d).getDay()].slice(2)}</Text>
            <View style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}><Text maxFontSizeMultiplier={1.1} style={{ color: on ? C.onInk : away ? '#76746D' : C.text, fontSize: 16, lineHeight: 26, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{P.date(d).getDate()}</Text></View>
            <View style={{ flexDirection: 'row', gap: 3, height: 5 }}>{Array.from({ length: Math.min(3, n) }, (_, j) => <View key={j} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: on ? C.text : C.mine }} />)}</View>
          </Pressable>); })}</View>
        <Animated.View key={day} entering={FadeIn.duration(MS(220))} style={{ gap: 6 }}>
          <Bar wide all={all} />
          <View>{show.map((t, j) => <Item key={t.id + (t.ghost ? day : '')} big rule={j > 0} t={t} note={here && next!.t.id === t.id && next!.in < 360 ? until(next!.in) : undefined} open={() => page({ id: t.id })} />)}</View>
          {all.length > 4 && <Link label={`و${howMany(all.length - 4)} بعد`} onPress={() => page()} />}
          {!open.length && !all.length && <Text style={{ color: C.sub, fontSize: 14, lineHeight: 24, textAlign: 'right' }}>{P.off(list, day) ? 'إجازة' : `ما عليك شي ${P.name(day)}`}</Text>}
          {!!next && !here && <Text numberOfLines={1} style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{`الجاي: ${soon(list, now)}`}</Text>}
        </Animated.View>
        <Pressable accessibilityRole="button" accessibilityLabel={`حط مهمة ${P.name(day)}`} onPress={() => page({ day })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingHorizontal: 14, borderRadius: 15, borderCurve: 'continuous', backgroundColor: SOFT, opacity: pressed ? 0.6 : 1 })}><Icon name="plus" size={17} color={C.text} /><Text style={{ color: C.sub, fontSize: 14, lineHeight: 23 }}>{`وش عليك ${P.name(day)}؟`}</Text></Pressable>
      </Animated.View>
    </View>
  );
}

export function Agenda({ day, id }: { day?: string; id?: string }) {
  const list = P.usePlan(), [edit, setEdit] = useState(id), [sel, setSel] = useState(day), [old, setOld] = useState(false), k = P.today(), late = P.late(list), loose = P.loose(list);
  const near = Array.from({ length: 14 }, (_, i) => P.plus(k, i)), days = [...near, ...new Set(list.filter((t) => t.d && t.d > near[13] && !t.done).map((t) => t.d!).sort())].map((d) => ({ d, all: P.dayOf(list, d).filter((t) => !(t.ghost && t.r === 1)) })).filter((x) => x.d === k || x.all.length || P.off(list, x.d)), done = list.filter((t) => t.done && (!t.d || t.d < k)).sort((a, b) => b.done! - a.done!).slice(0, 40);
  const rows = (all: Shown[], note?: (t: Shown) => string) => all.map((t, i) => <View key={t.id + (t.ghost ? t.d : '')}><Item big rule={i > 0} t={t} note={note?.(t)} on={edit === t.id && !t.ghost} open={() => setEdit(edit === t.id ? undefined : t.id)} />{edit === t.id && !t.ghost && <Edit id={t.id} card close={() => setEdit(undefined)} />}</View>);
  const head = (d: string) => <Pressable accessibilityRole="button" accessibilityLabel={`${P.name(d)}، حط فيه مهمة`} onPress={() => { buzz(); setSel(sel === d ? undefined : d); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'baseline', gap: 9, minHeight: 34, opacity: pressed ? 0.6 : 1 })}><Text style={{ color: C.text, fontSize: 17, lineHeight: 28, fontWeight: '700' }}>{P.name(d)}</Text><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{[P.name(d) !== `${P.DAYS[P.date(d).getDay()]} ${P.date(d).getDate()} ${P.month(d)}` && `${P.date(d).getDate()} ${P.month(d)}`, P.off(list, d) && 'إجازة'].filter(Boolean).join(' · ')}</Text></Pressable>;
  return (
    <View style={{ gap: 24, paddingHorizontal: 20 }}>
      <View style={{ marginHorizontal: -6, backgroundColor: C.card, borderRadius: 20, borderCurve: 'continuous', padding: 6 }}><Add day={sel} onDay={setSel} focus={!!day} /></View>
      {late.length > 0 && <View style={{ gap: 4 }}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: C.alert, fontSize: 17, lineHeight: 28, fontWeight: '700' }}>{`متأخر ${late.length}`}</Text><Spread list={list} /></View>{rows(late, (t) => P.name(t.d!))}</View>}
      {days.map(({ d, all }) => <View key={d} style={{ gap: 4 }}>{head(d)}{rows(all)}{!all.length && !P.off(list, d) && <Text style={{ color: C.sub, fontSize: 14, lineHeight: 24, textAlign: 'right' }}>ما عليك شي اليوم.</Text>}</View>)}
      {loose.length > 0 && <View style={{ gap: 4 }}><Text style={{ color: C.text, fontSize: 17, lineHeight: 28, fontWeight: '700', textAlign: 'right' }}>بدون يوم</Text>{rows(loose)}</View>}
      {done.length > 0 && <View style={{ gap: 4 }}><Link label={old ? 'أخف اللي خلصت' : `اللي خلصت (${done.length})`} onPress={() => setOld(!old)} />{old && rows(done, (t) => (t.d ? P.name(t.d) : ''))}</View>}
    </View>
  );
}
