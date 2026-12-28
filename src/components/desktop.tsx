import { router, usePathname } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import native from '@modules/employee-call';
import { attached, gist, isCall, NO, YES } from '@/lib/api';
import { LABEL, useCall } from '@/lib/call';
import { command, desk, PAGE, PANEL, SIDE, togglePanel, useLayout } from '@/lib/desk';
import { employee, EMPLOYEES, type Employee, type EmpId } from '@/lib/employees';
import { KEYS } from '@/lib/keys';
import { MOST, type Photo } from '@/lib/photo';
import { useRight } from '@/lib/right';
import { flat } from '@/lib/rich';
import { around, search } from '@/lib/search';
import { add, files as held, offer } from '@/lib/share';
import { useDesk, useStore, visible } from '@/lib/store';
import { C } from '@/lib/theme';
import { length, short } from '@/lib/time';
import { Permit } from './ask';
import { useSeconds } from './call-bar';
import { FileCard } from './file';
import { Icon, type IconName } from './icon';
import { Card, Mark } from './mark';
import { Thumb } from './photo';
import { one } from './row';
import { RoundButton } from './tap';
import { Text, TextInput } from './text';
import { Pulse, Steps } from './working';

const BAR = 38;
type Node0 = ComponentRef<typeof View>;
const here = (path: string) => employee(/^\/chat\/([a-z]+)/.exec(path)?.[1] ?? '');

const go = (path: string, now: string) => { if (path === now) { command('focus'); return; } if (router.canDismiss()) router.dismissAll(); if (path !== '/') router.push(path as '/'); };
const hover = (on: boolean, hovered?: boolean, pressed?: boolean) => ({ backgroundColor: on ? C.card : hovered ? 'rgba(19,19,19,0.06)' : undefined, opacity: pressed ? 0.7 : 1 });
type Press = { pressed: boolean; hovered?: boolean };

if (desk && typeof document !== 'undefined') {
  const s = document.createElement('style');
  s.textContent = `[data-drag]{-webkit-app-region:drag}[data-tap]{-webkit-app-region:no-drag}textarea{field-sizing:content}html,body{overflow:hidden;background:${C.bg}}
html,html *{scrollbar-width:thin;scrollbar-color:#b5b4ae transparent}:focus-visible{outline:2px solid ${C.red};outline-offset:2px}input:focus,textarea:focus{outline:none}::selection{background:#e9b7b4}
[role=button]:not([aria-disabled=true]):hover{box-shadow:inset 0 0 0 999px rgba(127,127,127,.13)}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;
  document.head.append(s);

  document.addEventListener('pointerover', (x) => { const b = (x.target as Element | null)?.closest?.('[role=button][aria-label]'); if (b && !b.textContent?.trim()) b.setAttribute('title', b.getAttribute('aria-label')!); });
}

function Person({ e, n, now, path }: { e: Employee; n: number; now: boolean; path: string }) {
  const { chats, seen, thinking, working, markSeen } = useStore(), { need } = useDesk(), { dial, call } = useCall(), ref = useRef<Node0>(null);
  const list = chats[e.id], last = useMemo(() => visible(list).findLast((m) => !isCall(m)), [list]), reply = useMemo(() => list?.findLast((m) => m.from === 'emp' && m.call == null && !m.card), [list]);
  const wants = need.some((x) => x.e.id === e.id), from = seen[e.id] ?? 0, news = now ? 0 : (list ?? []).filter((m) => m.from === 'emp' && m.call == null && !m.quiet && m.at > from).length;
  const works = working(e.id), line = call.state !== 'idle' && call.emp === e.id;
  useRight(ref, () => [['افتح المحادثة', () => go(`/chat/${e.id}`, path)], line ? ['أنهِ المكالمة', () => native?.end()] : ['اتصل', () => dial(e.id)], reply && ['اسمع آخر رد', () => dial(e.id, reply)], ['ملفاته', () => router.push({ pathname: '/files', params: { emp: e.id } })], news > 0 && ['علّمها مقروءة', () => markSeen(e.id)]]);
  const text = thinking.includes(e.id) ? 'يكتب…' : works ? 'يشتغل الحين' : last ? `${last.from === 'me' ? 'أنت: ' : ''}${one(gist(last))}` : e.role;
  return (
    <Pressable ref={ref} accessibilityRole="button" accessibilityState={{ selected: now }} accessibilityLabel={`${e.name}، ${wants ? 'ينتظرك، ' : ''}${news ? `${news} جديدة، ` : ''}${text}`} onPress={() => go(`/chat/${e.id}`, path)}
      style={({ pressed, hovered }: Press) => [{ flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 10, height: 60, borderRadius: 16 }, hover(now, hovered, pressed)]}>
      <Mark id={e.id} size={42} on={works || line} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}><Text numberOfLines={1} style={{ flex: 1, color: C.text, fontSize: 14.5, lineHeight: 24, fontWeight: news || wants ? '700' : '500', textAlign: 'right' }}>{e.name}</Text>{!!last && <Text style={{ color: C.sub, fontSize: 11.5, lineHeight: 20 }}>{short(last.at)}</Text>}</View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text numberOfLines={1} style={{ flex: 1, color: works ? C.alert : news ? C.text : C.sub, fontSize: 12.5, lineHeight: 21, writingDirection: 'rtl', textAlign: 'right' }}>{text}</Text>
          {wants ? <View style={{ height: 20, borderRadius: 10, paddingHorizontal: 8, backgroundColor: C.red, justifyContent: 'center' }}><Text style={{ color: C.onRed, fontSize: 11, lineHeight: 18, fontWeight: '700' }}>ينتظرك</Text></View> : news ? <View style={{ height: 20, minWidth: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.onInk, fontSize: 11, lineHeight: 18, fontWeight: '700' }}>{news > 99 ? '+99' : news}</Text></View> : now ? null : <Text style={{ color: '#8B8A85', fontSize: 11, lineHeight: 18 }}>{`Ctrl ${n}`}</Text>}</View>
      </View>
    </Pressable>
  );
}

function OnLine({ path }: { path: string }) {
  const { call, mute, end } = useCall(), s = useSeconds(call.startedAt), e = employee(call.emp);
  if (call.state === 'idle' || !e || here(path) === e) return null;
  return (
    <View style={{ backgroundColor: C.ink, borderRadius: 20, padding: 12, gap: 10 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`ارجع لمكالمة ${e.name}`} onPress={() => go(`/chat/${e.id}`, path)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Pulse size={8} /><Text style={{ flex: 1, color: C.onInk, fontSize: 14.5, lineHeight: 24, fontWeight: '700', textAlign: 'right' }}>{e.name}</Text><Text style={{ color: C.dim, fontSize: 13, lineHeight: 21, fontVariant: ['tabular-nums'] }}>{call.startedAt ? `${length(s)}  ${call.muted ? 'مكتوم' : LABEL[call.state]}` : LABEL[call.state]}</Text></Pressable>
      <View style={{ flexDirection: 'row', gap: 8 }}>{([[call.muted ? 'فك الكتم' : 'كتم', call.muted ? 'micOff' : 'mic', () => mute(!call.muted), C.key], ['إنهاء', 'hangup', end, C.red]] as [string, IconName, () => void, string][]).map(([label, icon, f, color]) => <Pressable key={label} accessibilityRole="button" onPress={f} style={({ pressed }) => ({ flex: 1, height: 40, borderRadius: 13, backgroundColor: color, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}><Icon name={icon} size={18} color="#fff" /><Text style={{ color: '#fff', fontSize: 13.5, lineHeight: 22, fontWeight: '500' }}>{label}</Text></Pressable>)}</View>
    </View>
  );
}

function Side({ path }: { path: string }) {
  const { need, news, parked } = useDesk(), now = here(path);
  const pages: [string, string, IconName, number][] = [['/', 'الرئيسية', 'home', need.length], ['/work', 'شغل الفريق', 'list', 0], ['/files', 'الملفات', 'folder', 0], ['/alerts', 'التنبيهات', 'bell', news.length + parked.length]];
  return (
    <View accessibilityRole="menu" style={{ width: SIDE, paddingHorizontal: 12, paddingBottom: 12, gap: 8, borderColor: C.line, borderEndWidth: 1 }}>
      <View style={{ gap: 2 }}>{pages.map(([to, name, icon, n]) => { const on = path === to; return (
        <Pressable key={to} accessibilityRole="menuitem" accessibilityState={{ selected: on }} onPress={() => go(to, path)} style={({ pressed, hovered }: Press) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 40, borderRadius: 13, paddingHorizontal: 12 }, hover(on, hovered, pressed)]}>
          <Icon name={icon} size={20} color={C.text} /><Text style={{ flex: 1, color: C.text, fontSize: 14.5, lineHeight: 24, fontWeight: on ? '700' : '500', textAlign: 'right' }}>{name}</Text>{n > 0 && <Text style={{ color: to === '/' ? C.alert : C.sub, fontSize: 13, lineHeight: 21, fontWeight: '700' }}>{n}</Text>}
        </Pressable>); })}</View>
      <View style={{ height: 1, backgroundColor: C.line, marginHorizontal: 8 }} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 2 }}>{EMPLOYEES.map((e, i) => <Person key={e.id} e={e} n={i + 1} now={now === e} path={path} />)}</ScrollView>
      <OnLine path={path} />
      <Pressable accessibilityRole="menuitem" accessibilityState={{ selected: path === '/settings' }} onPress={() => go('/settings', path)} style={({ pressed, hovered }: Press) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 40, borderRadius: 13, paddingHorizontal: 12 }, hover(path === '/settings', hovered, pressed)]}><Icon name="gear" size={20} color={C.text} /><Text style={{ color: C.text, fontSize: 14.5, lineHeight: 24, fontWeight: '500' }}>الإعدادات</Text></Pressable>
    </View>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => <View style={{ gap: 8 }}><Text accessibilityRole="header" style={{ color: C.sub, fontSize: 13, lineHeight: 21, fontWeight: '500', textAlign: 'right' }}>{title}</Text>{children}</View>;

function Panel({ e }: { e: Employee }) {
  const { chats, photos, jobs, work, send } = useStore(), { need } = useDesk(), { call, tell } = useCall();
  const want = need.find((n) => n.e.id === e.id && n.kind === 'card'), all = useMemo(() => (chats[e.id] ?? []).flatMap((m) => attached(m).map((f) => ({ ...f, at: m.at }))).reverse(), [chats, e.id]);
  const pics = all.filter((f) => !f.name && photos[f.id]).slice(0, 6), docs = all.filter((f) => f.name).slice(0, 4), queue = jobs(e.id).map((j) => ({ ...j, work: work(j.id) })), on = call.state !== 'idle' && call.emp === e.id;
  return (
    <ScrollView style={{ width: PANEL, flexGrow: 0, borderColor: C.line, borderStartWidth: 1 }} contentContainerStyle={{ padding: 18, gap: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text style={{ flex: 1, color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '700', textAlign: 'right' }}>{e.role}</Text><RoundButton label="أخفِ اللوحة (Ctrl I)" size={36} onPress={() => togglePanel()}><Icon name="x" size={16} color={C.sub} /></RoundButton></View>
      {want && <Card style={{ padding: 16 }}><Permit key={want.m.id} e={e} m={want.m} /></Card>}
      {queue.length > 0 && <Part title="يشتغل عليه"><Steps jobs={queue} wide /></Part>}
      <Part title="اسأله بضغطة">{e.asks.map(([label, text]) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={text} onPress={() => { if (on) tell(text); else send(e.id, text); }} style={({ pressed, hovered }: Press) => ({ minHeight: 42, borderRadius: 13, paddingHorizontal: 14, paddingVertical: 8, justifyContent: 'center', backgroundColor: hovered ? '#fff' : C.card, opacity: pressed ? 0.6 : 1 })}><Text style={{ color: C.text, fontSize: 13.5, lineHeight: 22, fontWeight: '500', textAlign: 'right' }}>{label}</Text></Pressable>)}</Part>
      {(pics.length > 0 || docs.length > 0) && <Part title="آخر ملفاتكم">
        {pics.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{pics.map((f) => <Thumb key={f.id} id={f.id} uri={photos[f.id]} size={90} />)}</View>}
        {docs.map((f) => <FileCard key={f.id} name={f.name!} id={f.id} here={!!photos[f.id]} />)}
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/files', params: { emp: e.id } })}><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textDecorationLine: 'underline', textAlign: 'right' }}>كل ملفاته</Text></Pressable>
      </Part>}
    </ScrollView>
  );
}

function Board() {
  const { chats, photos, jobs, work, working } = useStore(), busy = EMPLOYEES.filter((e) => working(e.id));
  const docs = useMemo(() => EMPLOYEES.flatMap((e) => (chats[e.id] ?? []).flatMap((m) => attached(m).filter((f) => f.name).map((f) => ({ ...f, at: m.at, e })))).sort((a, b) => b.at - a.at).filter((f, i, all) => all.findIndex((x) => x.id === f.id) === i).slice(0, 5), [chats]);
  const tools: [string, string, IconName, 'ask' | 'snip'][] = [['سؤال سريع', 'Ctrl Alt A', 'chat', 'ask'], ['صوّر الشاشة وأرسلها', 'Ctrl Alt S', 'screen', 'snip']];
  return (
    <ScrollView style={{ width: PANEL, flexGrow: 0, borderColor: C.line, borderStartWidth: 1 }} contentContainerStyle={{ padding: 18, gap: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text style={{ flex: 1, color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '700', textAlign: 'right' }}>{busy.length ? 'يشتغلون الحين' : 'الفريق فاضي لك'}</Text><RoundButton label="أخفِ اللوحة (Ctrl I)" size={36} onPress={() => togglePanel()}><Icon name="x" size={16} color={C.sub} /></RoundButton></View>
      {busy.map((e) => { const all = jobs(e.id).map((j) => ({ ...j, work: work(j.id) })); return <Part key={e.id} title={e.name}>{all.length ? <Steps jobs={all} wide /> : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Pulse size={8} /><Text style={{ color: C.text, fontSize: 14, lineHeight: 23 }}>يكتب لك…</Text></View>}</Part>; })}
      {docs.length > 0 && <Part title="آخر الملفات">{docs.map((f) => <FileCard key={f.id} name={f.name!} id={f.id} here={!!photos[f.id]} />)}</Part>}
      <Part title="من أي برنامج">{tools.map(([label, k, icon, what]) => <Pressable key={what} accessibilityRole="button" onPress={() => { desk!.tool(what); }} style={({ pressed, hovered }: Press) => ({ flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 46, borderRadius: 13, paddingHorizontal: 14, backgroundColor: hovered ? '#fff' : C.card, opacity: pressed ? 0.6 : 1 })}><Icon name={icon} size={18} color={C.text} /><Text style={{ flex: 1, color: C.text, fontSize: 13.5, lineHeight: 22, fontWeight: '500', textAlign: 'right' }}>{label}</Text><Text style={{ color: C.sub, fontSize: 11.5, lineHeight: 19 }}>{k}</Text></Pressable>)}</Part>
    </ScrollView>
  );
}

type Order = { key: string; name: string; note?: string; icon: IconName; run: () => void };
function Palette({ path, close }: { path: string; close: () => void }) {
  const { chats } = useStore(), { dial, call, end, mute } = useCall(), [q, setQ] = useState(''), [at, setAt] = useState(0), list = useRef<ComponentRef<typeof ScrollView>>(null), now = here(path);
  const orders = useMemo<Order[]>(() => {
    const to = (p: string) => () => go(p, path), busy = call.state !== 'idle', on = employee(call.emp);
    const all: Order[] = [
      ...EMPLOYEES.map((e): Order => ({ key: e.id, name: e.name, note: e.role, icon: e.id, run: to(`/chat/${e.id}`) })),
      ...(busy ? [{ key: 'end', name: `أنهِ مكالمة ${on?.name ?? ''}`, icon: 'hangup', run: end }, { key: 'mute', name: call.muted ? 'فك كتم المايك' : 'اكتم المايك', icon: 'mic', run: () => mute(!call.muted) }] as Order[] : []),
      ...EMPLOYEES.map((e): Order => ({ key: `call:${e.id}`, name: `اتصل على ${e.name}`, icon: 'phone', run: () => dial(e.id) })),
      { key: 'home', name: 'الرئيسية', icon: 'home', run: to('/') }, { key: 'work', name: 'شغل الفريق', icon: 'list', run: to('/work') }, { key: 'files', name: 'الملفات', icon: 'folder', run: to('/files') }, { key: 'alerts', name: 'التنبيهات والتذكيرات', icon: 'bell', run: to('/alerts') }, { key: 'settings', name: 'الإعدادات والمايك والأجهزة', icon: 'gear', run: to('/settings') },
      ...(now ? [{ key: 'attach', name: `أرفق ملف ل${now.name}`, icon: 'plus', run: () => command('attach') }, { key: 'dictate', name: 'تكلم وينكتب كلامك', icon: 'mic', run: () => command('mic') }, { key: 'panel', name: 'لوحة الموظف: أظهرها أو أخفها', icon: 'screen', run: () => togglePanel() }] as Order[] : []),
    ];
    const s = q.trim(); if (!s) return all.slice(0, 8);
    const plain = (x: string) => x.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase(), words = plain(s).split(/\s+/);
    const hits = search(chats, s, 12).map(({ e, m }): Order => ({ key: m.id, name: around(flat(gist(m)), s).join('').slice(0, 90), note: `${m.from === 'me' ? `أنت ل${e.name}` : e.name}، ${short(m.at)}`, icon: 'chat', run: () => router.push({ pathname: '/chat/[id]', params: { id: e.id, at: m.id } }) }));
    return [...all.filter((o) => words.every((w) => plain(`${o.name} ${o.note ?? ''}`).includes(w))).slice(0, 8), ...hits];
  }, [q, chats, path, call.state, call.emp, call.muted, dial, end, mute, now]);
  useEffect(() => setAt(0), [q]);
  const run = (o?: Order) => { if (!o) return; close(); setTimeout(o.run, 0); };
  const key = (x: { nativeEvent: { key: string }; preventDefault(): void }) => {
    const k = x.nativeEvent.key, step = k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0;
    if (step) { x.preventDefault(); const n = (at + step + orders.length) % Math.max(1, orders.length); setAt(n); list.current?.scrollTo({ y: Math.max(0, n * 50 - 200), animated: false }); } else if (k === 'Enter') { x.preventDefault(); run(orders[at]); }
  };
  return (
    <Sheet close={close} width={620} top>
      <TextInput autoFocus value={q} onChangeText={setQ} onKeyPress={key as never} placeholder="ابحث في كلامك، أو اكتب اسم موظف أو أمر" placeholderTextColor={C.sub} accessibilityLabel="ابحث أو نفّذ أمر" style={{ height: 58, paddingHorizontal: 20, color: C.text, fontSize: 17, textAlign: 'right', writingDirection: 'rtl' }} />
      <View style={{ height: 1, backgroundColor: C.line }} />
      <ScrollView ref={list} style={{ maxHeight: 440 }} contentContainerStyle={{ padding: 8 }}>
        {orders.map((o, i) => <Pressable key={o.key} accessibilityRole="menuitem" accessibilityState={{ selected: i === at }} {...{ onPointerMove: () => { if (i !== at) setAt(i); } } } onPress={() => run(o)} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, height: 50, borderRadius: 13, paddingHorizontal: 14, backgroundColor: i === at ? C.ink : undefined }}><Icon name={o.icon} size={19} color={i === at ? C.onInk : C.text} /><Text numberOfLines={1} style={{ flex: 1, color: i === at ? C.onInk : C.text, fontSize: 14.5, lineHeight: 24, fontWeight: '500', writingDirection: 'rtl', textAlign: 'right' }}>{o.name}</Text>{!!o.note && <Text numberOfLines={1} style={{ maxWidth: 170, color: i === at ? C.dim : C.sub, fontSize: 12.5, lineHeight: 21 }}>{o.note}</Text>}</Pressable>)}
        {!orders.length && <Text style={{ color: C.sub, fontSize: 14.5, lineHeight: 24, textAlign: 'center', padding: 24 }}>ما لقيت شي بهالكلام</Text>}
      </ScrollView>
    </Sheet>
  );
}

function Sheet({ children, close, width, top }: { children: ReactNode; close: () => void; width: number; top?: boolean }) {
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 20, alignItems: 'center', justifyContent: top ? 'flex-start' : 'center', paddingTop: top ? 90 : 0, padding: 20 }}>
      <Pressable accessibilityLabel="إغلاق" onPress={close} style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, backgroundColor: 'rgba(19,19,19,0.34)' }} />
      <View style={{ width: '100%', maxWidth: width, maxHeight: '88%', backgroundColor: C.card, borderRadius: 22, overflow: 'hidden', boxShadow: '0 24px 70px rgba(0,0,0,0.35)' }}>{children}</View>
    </View>
  );
}
export const Keys = ({ k }: { k: string }) => <View style={{ flexDirection: 'row-reverse', gap: 4 }}>{(/[\u0600-\u06ff]{2}/.test(k) ? [k] : k.split(' ')).map((x, i) => (/^[A-Za-z0-9↑↓+−,-]+$/.test(x) ? <View key={i} style={{ minWidth: 26, height: 26, borderRadius: 7, paddingHorizontal: 7, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.text, fontSize: 12, lineHeight: 20, fontWeight: '500' }}>{x}</Text></View> : <Text key={i} style={{ color: C.sub, fontSize: 12.5, lineHeight: 26 }}>{x}</Text>))}</View>;
const Help = ({ close }: { close: () => void }) => (
  <Sheet close={close} width={760}><ScrollView contentContainerStyle={{ padding: 26, gap: 20 }}>
    <Text accessibilityRole="header" style={{ color: C.text, fontSize: 21, lineHeight: 34, fontWeight: '700', textAlign: 'right' }}>الاختصارات</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 28 }}>{KEYS.map(([title, rows]) => <View key={title} style={{ flexGrow: 1, flexBasis: 300, gap: 8 }}><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{title}</Text>{rows.map(([k, what]) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 30 }}><Text style={{ flex: 1, color: C.text, fontSize: 14, lineHeight: 23, textAlign: 'right' }}>{what}</Text><Keys k={k} /></View>)}</View>)}</View>
    <Text style={{ color: C.sub, fontSize: 13, lineHeight: 22, textAlign: 'right' }}>والاختصارات اللي تشتغل من أي برنامج في الإعدادات.</Text>
  </ScrollView></Sheet>
);

function Locked() {
  const [busy, setBusy] = useState(false), open = useCallback(() => { setBusy(true); desk!.unlock().finally(() => setBusy(false)); }, []);

  useEffect(() => { let asked = document.hasFocus(); if (asked) open(); const back = () => { if (asked) return; asked = true; open(); }; window.addEventListener('focus', back); return () => window.removeEventListener('focus', back); }, [open]);
  return (
    <View style={{ position: 'absolute', top: BAR, bottom: 0, start: 0, end: 0, zIndex: 40, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 20 }}>
      <Icon name="lock" size={54} color={C.text} /><Text style={{ color: C.text, fontSize: 18, lineHeight: 30, fontWeight: '700' }}>التطبيق مقفول</Text>
      <Pressable accessibilityRole="button" disabled={busy} onPress={open} style={{ height: 50, borderRadius: 15, paddingHorizontal: 34, backgroundColor: C.ink, justifyContent: 'center', opacity: busy ? 0.5 : 1 }}><Text style={{ color: C.onInk, fontSize: 15.5, lineHeight: 25, fontWeight: '700' }}>افتحه</Text></Pressable>
    </View>
  );
}

type Bar = { getTitlebarAreaRect(): DOMRect; addEventListener(n: string, f: () => void): void; removeEventListener(n: string, f: () => void): void };

function useEdge() {
  const [edge, setEdge] = useState({ start: 146, end: 14 });
  useEffect(() => {
    const bar = (navigator as unknown as { windowControlsOverlay?: Bar }).windowControlsOverlay; if (!bar) return;
    const read = () => { const r = bar.getTitlebarAreaRect(); if (r.width > 0) setEdge({ start: Math.max(14, Math.round(window.innerWidth - r.right) + 8), end: Math.max(14, Math.round(r.left) + 8) }); };
    read(); bar.addEventListener('geometrychange', read); window.addEventListener('resize', read);
    return () => { bar.removeEventListener('geometrychange', read); window.removeEventListener('resize', read); };
  }, []);
  return edge;
}

const typing = () => { const a = document.activeElement; return a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement; };

export function Desktop({ up, children }: { up: boolean; children: ReactNode }) {
  const path = usePathname(), now = here(path), { wide, panel } = useLayout(), edge = useEdge();
  const { chats, seen, online, pc, paired, thinking, working, send, markSeen } = useStore(), { need } = useDesk(), { call, dial, end, mute, sendNow, tell } = useCall();
  const [open, setOpen] = useState<'' | 'find' | 'help'>(''), [drop, setDrop] = useState(false), [locked, setLocked] = useState(true), [update, setUpdate] = useState(false), [note, setNote] = useState('');
  const at = useRef({ path, now, open, call, need, locked }); useEffect(() => { at.current = { path, now, open, call, need, locked }; });

  useEffect(() => { desk!.settings().then((s) => { if (s.update === 'ready') setUpdate(true); }, () => {}); desk!.lockState().then((x) => setLocked(x.locked), () => setLocked(false)); const a = desk!.on('lock', (v: boolean) => { setLocked(v); if (v) setOpen(''); }), b = desk!.on('update', () => setUpdate(true)); return () => { a(); b(); }; }, []);
  useEffect(() => { if (up || !paired) desk!.ready(); }, [up, paired]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 5000); return () => clearTimeout(t); }, [note]);

  const said = useMemo(() => EMPLOYEES.map((e) => {
    const list = chats[e.id] ?? [], from = seen[e.id] ?? 0, last = list.findLast((m) => m.from === 'emp' && m.call == null && !m.card && !m.quiet);
    return { id: e.id, name: e.name, role: e.role, unread: list.filter((m) => m.from === 'emp' && m.call == null && !m.quiet && m.at > from).length, need: need.some((n) => n.e.id === e.id), busy: working(e.id), thinking: thinking.includes(e.id), last: last && { id: last.id, at: last.at, text: flat(gist(last)).slice(0, 1500) } };
  }), [chats, seen, need.map((n) => n.m.id).join(), working, thinking]);
  useEffect(() => { desk!.tell({ emps: up ? said : [], paired: up, online, pc }); }, [said, up, online, pc]);
  useEffect(() => { desk!.tell({ call: { state: call.state, emp: call.emp, name: employee(call.emp)?.name ?? '', muted: call.muted, startedAt: call.startedAt, doing: call.doing ?? '' } }); }, [call.state, call.emp, call.muted, call.startedAt, call.doing]);

  const act = useRef({ send, markSeen }); useEffect(() => { act.current = { send, markSeen }; });
  useEffect(() => {
    if (!up) return;
    const a = native?.addListener('onReply', (x) => { const e = employee(x.emp); if (!e) return; if (x.ask) act.current.send(e.id, x.yes ? YES : NO, { ask: x.ask }); else act.current.send(e.id, x.text); act.current.markSeen(e.id); });
    const b = native?.addListener('onGo', (x) => { if (x.emp !== at.current.path) go(x.emp, at.current.path); });
    return () => { a?.remove(); b?.remove(); };
  }, [up]);

  const take = useCallback(async (list: File[]) => {
    if (at.current.locked) return;
    const { now: e, call: c } = at.current, out: Photo[] = []; if (!list.length || !native?.add) return;
    for (const f of list.slice(0, 10)) try { out.push(await native.add(f, f.name)); } catch (x) { setNote(`${f.name}: ${x instanceof Error && /[\u0600-\u06ff]/.test(x.message) ? x.message : 'ما قدرت أقراه.'}`); }
    if (list.length > 10) setNote('أكثر شي 10 مرة وحدة، فأخذت أولها.');
    if (!out.length) return;
    if (e && c.state !== 'idle' && c.emp === e.id) { for (const p of out) await tell('', p).catch(() => setNote('ما وصل، أرسله ثانية.')); return; }
    if (e) { const room = MOST - (held.get(e.id)?.length ?? 0); if (room < out.length) setNote(`أكثر شي ${MOST} مرفقات في الرسالة، فأخذت ${room > 0 ? `أول ${room}` : 'اللي قبل بس'}.`); for (const x of out.slice(Math.max(0, room))) native.forget(x.id).catch(() => {}); add(e.id, out.slice(0, Math.max(0, room))); command('focus'); } else { offer({ text: '', file: out[0], more: out.slice(1) }); if (at.current.path === '/share') router.replace('/share'); else router.push('/share'); }
  }, [tell]);
  useEffect(() => {
    if (!up) return;
    let depth = 0; const has = (x: DragEvent) => !!x.dataTransfer?.types.includes('Files');
    const enter = (x: DragEvent) => { if (!has(x)) return; x.preventDefault(); depth++; setDrop(true); }, leave = (x: DragEvent) => { if (has(x) && --depth <= 0) { depth = 0; setDrop(false); } }, words = (x: DragEvent) => !has(x) && (x.target instanceof HTMLTextAreaElement || x.target instanceof HTMLInputElement), over = (x: DragEvent) => { if (!words(x)) x.preventDefault(); };
    const down = (x: DragEvent) => { if (words(x)) return; x.preventDefault(); depth = 0; setDrop(false); if (has(x)) take([...x.dataTransfer!.files]); };
    const paste = (x: ClipboardEvent) => { const f = [...(x.clipboardData?.files ?? [])]; if (!f.length || x.clipboardData?.getData('text/plain')) return; x.preventDefault(); take(f); };
    window.addEventListener('dragenter', enter); window.addEventListener('dragleave', leave); window.addEventListener('dragover', over); window.addEventListener('drop', down); window.addEventListener('paste', paste);
    return () => { window.removeEventListener('dragenter', enter); window.removeEventListener('dragleave', leave); window.removeEventListener('dragover', over); window.removeEventListener('drop', down); window.removeEventListener('paste', paste); };
  }, [up, take]);

  const calls = useRef({ dial, end, mute, sendNow }); useEffect(() => { calls.current = { dial, end, mute, sendNow }; });
  useEffect(() => {
    if (!up || locked) return;
    const key = (x: KeyboardEvent) => {
      const { path: p, now: e, open: o, call: c, need: n } = at.current, busy = c.state !== 'idle', k = x.code, ctrl = x.ctrlKey && !x.altKey && !x.metaKey;
      const done = (f: () => void) => { x.preventDefault(); x.stopPropagation(); if (!x.repeat || /^Arrow|^Equal|^Minus|Add$|Subtract$/.test(k)) f(); };
      if (k === 'Escape') { if (o) return done(() => setOpen('')); const modal = !!document.querySelector('[aria-modal=true]'); if (modal) return; if (command('back')) return done(() => {}); if (typing() && (document.activeElement as HTMLInputElement).value) return; if (p !== '/') return done(() => (router.canGoBack() ? router.back() : router.replace('/'))); return; }
      if (k === 'F1') return done(() => setOpen(o === 'help' ? '' : 'help'));
      if (!ctrl) {

        if (!o && e && !document.querySelector('[aria-modal=true]') && !typing() && !x.altKey && !x.metaKey && !x.ctrlKey && x.key.length === 1 && x.key !== ' ' && !(busy && c.emp === e.id)) command('focus');
        return;
      }
      if (x.shiftKey) { if (k === 'KeyF') return done(() => go('/files', p)); if (k === 'KeyM' && busy) return done(() => calls.current.mute(!c.muted)); if (k === 'Equal') return done(() => desk!.zoom(0.1)); return; }
      const to = (q: string) => done(() => { setOpen(''); go(q, p); }), digit = /^(?:Digit|Numpad)(\d)$/.exec(k)?.[1], i = EMPLOYEES.findIndex((y) => y === e);
      if (digit === '0') return to('/'); if (digit && EMPLOYEES[+digit - 1]) return to(`/chat/${EMPLOYEES[+digit - 1].id}`);
      if (k === 'KeyK') return done(() => setOpen(o === 'find' ? '' : 'find')); if (k === 'KeyF') return to('/search'); if (k === 'Comma') return to('/settings'); if (k === 'Slash') return done(() => setOpen('help'));
      if (k === 'ArrowDown' || k === 'ArrowUp') return to(`/chat/${EMPLOYEES[(i < 0 ? (k === 'ArrowDown' ? 0 : EMPLOYEES.length - 1) : i + (k === 'ArrowDown' ? 1 : -1) + EMPLOYEES.length) % EMPLOYEES.length].id}`);
      if (k === 'KeyJ') return done(() => { if (n[0]) go(`/chat/${n[0].e.id}`, p); else setNote('ما فيه أحد ينتظرك.'); });
      if (k === 'KeyD') return done(() => { if (busy) calls.current.end(); else calls.current.dial((e?.id ?? 'wafi') as EmpId); });
      if (k === 'KeyM') return done(() => (busy ? calls.current.mute(!c.muted) : command('mic'))); if (k === 'KeyO') return done(() => command('attach')); if (k === 'KeyI') return done(() => togglePanel());
      if (k === 'Enter' && busy) return done(() => calls.current.sendNow());
      if (k === 'Equal' || k === 'NumpadAdd') return done(() => desk!.zoom(0.1)); if (k === 'Minus' || k === 'NumpadSubtract') return done(() => desk!.zoom(-0.1));
    };
    window.addEventListener('keydown', key, true); return () => window.removeEventListener('keydown', key, true);
  }, [up, locked]);

  const warn = !up ? '' : !online ? 'ما فيه إنترنت' : !pc ? 'جهاز البيت مطفي' : '';
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View {...{ dataSet: { drag: '1' } }} style={{ height: BAR, flexDirection: 'row', alignItems: 'center', paddingStart: edge.start, paddingEnd: edge.end, gap: 12 }}>
        {up && wide && !locked && <Pressable {...{ dataSet: { tap: '1' } }} accessibilityRole="search" accessibilityLabel="ابحث أو نفّذ أمر" onPress={() => setOpen('find')} style={({ hovered }: Press) => ({ position: 'absolute', start: '50%', marginStart: -170, width: 340, height: 28, borderRadius: 9, backgroundColor: hovered ? '#fff' : C.card, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 })}><Icon name="search" size={14} color={C.sub} /><Text style={{ flex: 1, color: C.sub, fontSize: 12.5, lineHeight: 20, textAlign: 'right' }}>ابحث أو نفّذ أمر</Text><Text style={{ color: C.sub, fontSize: 11.5, lineHeight: 19 }}>Ctrl K</Text></Pressable>}
        <View style={{ flex: 1 }} />
        {!!warn && <Text accessibilityRole="alert" style={{ color: C.alert, fontSize: 12.5, lineHeight: 21, fontWeight: '500' }}>{warn}</Text>}
        {update && <Pressable {...{ dataSet: { tap: '1' } }} accessibilityRole="button" onPress={() => { if (call.state !== 'idle') setNote('يتركب بعد ما تخلص مكالمتك.'); else desk!.updateNow(); }} style={{ height: 26, borderRadius: 9, backgroundColor: C.ink, paddingHorizontal: 12, justifyContent: 'center' }}><Text style={{ color: C.onInk, fontSize: 12, lineHeight: 20, fontWeight: '500' }}>فيه تحديث، ركّبه</Text></Pressable>}
      </View>
      <View style={{ flex: 1, flexDirection: 'row', minHeight: 0, display: up && locked ? 'none' : 'flex'  }}>
        {up && wide && <Side path={path} />}
        <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}><View style={{ flex: 1, width: '100%', maxWidth: wide ? PAGE : undefined }}>{children}</View></View>
        {up && panel && (now ? <Panel key={now.id} e={now} /> : <Board />)}
      </View>
      {!!note && <View pointerEvents="none" style={{ position: 'absolute', bottom: 26, start: 0, end: 0, alignItems: 'center', zIndex: 30 }}><Text accessibilityRole="alert" style={{ backgroundColor: C.ink, color: C.onInk, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 12, fontSize: 14, lineHeight: 23 }}>{note}</Text></View>}
      {drop && !locked && <View pointerEvents="none" style={{ position: 'absolute', top: BAR, bottom: 0, start: 0, end: 0, zIndex: 25, padding: 18, backgroundColor: 'rgba(218,217,212,0.9)' }}><View style={{ flex: 1, borderRadius: 26, borderWidth: 2, borderStyle: 'dashed', borderColor: C.ink, alignItems: 'center', justifyContent: 'center', gap: 14 }}><Icon name="plus" size={44} color={C.text} /><Text style={{ color: C.text, fontSize: 20, lineHeight: 33, fontWeight: '700' }}>{now ? `اتركه هنا، ويروح ل${now.name}` : 'اتركه هنا، وتختار لمين'}</Text></View></View>}
      {open === 'find' && up && !locked && <Palette path={path} close={() => setOpen('')} />}
      {open === 'help' && <Help close={() => setOpen('')} />}
      {up && locked && <Locked />}
    </View>
  );
}
