import { Redirect, router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Pressable, View } from 'react-native';
import { Sky } from '@/components/sky';
import { Text } from '@/components/text';
import Animated, { FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Choices, PermitBubble, Picks, simple } from '@/components/ask';
import { Bubble, Typing } from '@/components/bubble';
import { CallBar, useSeconds } from '@/components/call-bar';
import { Composer } from '@/components/composer';
import { Asks, useVoice, VoicePill } from '@/components/dock';
import { Icon } from '@/components/icon';
import { Swipe } from '@/components/quote';
import { buzz, RoundButton, Soft, tock } from '@/components/tap';
import { TeamTray } from '@/components/team-tray';
import { Mark } from '@/components/mark';
import { Steps, type Doing } from '@/components/working';
import { Did, Room } from '@/components/room';
import { did } from '@/lib/steps';
import { attached, isCall, isSpoken, quoted, type Message, type Quote } from '@/lib/api';
import native, { FULL } from '@modules/employee-call';
import { readable, setAloud, useAloud } from '@/lib/aloud';
import { useCall, type Line } from '@/lib/call';
import { employee, type EmpId } from '@/lib/employees';
import { type Photo } from '@/lib/photo';
import { pending, useStore, visible } from '@/lib/store';
import { next, queued } from '@/lib/work';
import { DESK, MS, useHere, useLayout } from '@/lib/desk';
import { C, WHO } from '@/lib/theme';
import { day, length } from '@/lib/time';
import { goTo } from '@/lib/go';
import { Toast, toast } from '@/components/toast';

function Flash({ children, top }: { children: ReactNode; top: number }) {
  const on = useSharedValue(1);
  useEffect(() => { on.value = withDelay(500, withTiming(0, { duration: 1600 })); }, [on]);
  const style = useAnimatedStyle(() => ({ opacity: on.value }));
  return <View><Animated.View pointerEvents="none" style={[{ position: 'absolute', top, bottom: -5, start: -8, end: -8, borderRadius: 18, backgroundColor: 'rgba(38,30,48,0.13)' }, style]} />{children}</View>;
}

const bare = (t: string) => t.replace(/[\s\u{E0000}-\u{E007F}.,،!؟?…"«»:؛-]/gu, '');
const alike = (a: string, b: string) => { const x = bare(a), y = bare(b); return !!x && (x === y || (x.length > 8 && y.includes(x)) || (y.length > 8 && x.includes(y))); };

export default function Chat() {
  const { id, write, at, mic: speak } = useLocalSearchParams<{ id: string; mic?: string; write?: string; at?: string }>();
  const e = employee(id), focused = useIsFocused(), here = useHere(), front = focused && here, { wide, panel } = useLayout(), inset = useSafeAreaInsets();
  const { chats, thinking, working, work, works: done, jobs, photos, send, hurry, markSeen } = useStore();
  const [rushed, setRushed] = useState(0);
  const { call, lines, brief, dialing, fault, dial, end, mute, speaker, manual, tell } = useCall();
  const messages = e ? chats[e.id] : undefined, count = messages?.length ?? 0;
  const [asks, setAsks] = useState(false), [far, setFar] = useState(false), [kb, setKb] = useState(false);

  useEffect(() => {
    const a = Keyboard.addListener('keyboardWillShow', () => setKb(true)), b = Keyboard.addListener('keyboardWillHide', () => setKb(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  const [typing, setTyping] = useState(false), [tip, setTip] = useState(''), [team, setTeam] = useState(false), [, redraw] = useState(0);
  const [quote, setQuote] = useState<Quote>(), unquote = useCallback(() => setQuote(undefined), []);
  useEffect(() => { setQuote(undefined); setFar(false); setAsks(false); setTip(''); }, [id]);
  const flat = useRef<FlatList<Message>>(null);

  const busyLine = call.state !== 'idle', on = !!e && (busyLine ? call.emp === e.id : dialing === e.id), other = busyLine && !on;
  const live = on && !brief;
  const ready = busyLine && on && call.state !== 'connecting' && call.state !== 'held';
  const seconds = useSeconds(on ? call.startedAt : 0);

  const spoken = useMemo<Line[]>(() => {
    if (!e || !lines.length) return [];
    const shown = on ? lines : lines.filter((l) => l.emp === e.id);
    if (!shown.length) return [];
    const since = lines[0].at - 30, kept = new Map<string, Message[]>();
    const saved = (to: EmpId) => { let x = kept.get(to); if (!x) kept.set(to, (x = (chats[to] ?? []).filter((m) => isSpoken(m) && m.at >= since))); return x; };

    if (!busyLine && saved(e.id).some((m) => m.at >= shown.at(-1)!.at - 5)) return [];

    const used = new Set<string>();
    return shown.filter((l) => { const m = saved(l.emp).find((x) => !used.has(x.id) && x.from === l.from && alike(x.text, l.text)); if (m) used.add(m.id); return !m; });
  }, [e, lines, on, busyLine, chats]);

  const list = useMemo<Message[]>(() => {
    const old = visible(messages);
    return (spoken.length ? [...old, ...spoken].sort((a, b) => a.at - b.at) : old).reverse();
  }, [messages, spoken]);

  const from = live && call.startedAt ? list.findLastIndex((m) => m.at >= call.startedAt - 1) : -1;

  const busy = !!e && thinking.includes(e.id);
  const works = !!e && working(e.id), queue = useMemo<Doing[]>(() => (e ? jobs(e.id).map((j) => ({ ...j, work: work(j.id) })) : []), [e, jobs, work]), tasks = queue.length, waits = useMemo(() => queued(messages, busy), [messages, busy]);
  const mine = useMemo(() => messages?.findLast((m) => m.from === 'me' && !m.status?.match(/failed|waiting/))?.at ?? 0, [messages]);
  const after = useCallback((m: Message, newest: boolean) => (newest && busy && !m.need ? undefined : next(m, newest, mine > m.at, tasks)), [busy, mine, tasks]);

  useEffect(() => { if (e && front) markSeen(e.id); }, [e, count, front, markSeen]);

  const aloud = useAloud(), spoke = useRef('');

  const hear = useCallback((m: Message, auto?: boolean) => { if (!e) return; if (native?.speak) native.speak(e.id, m.text).catch(() => {}); else if (FULL || !auto) dial(e.id, m, FULL); }, [e, dial]);
  useEffect(() => {
    const last = messages?.findLast(readable); if (!e || !last) return;
    const was = spoke.current; spoke.current = `${e.id}:${last.id}`;
    if (!was.startsWith(`${e.id}:`) || was === spoke.current || !aloud || !front || busyLine || Date.now() / 1000 - last.at > 90) return;
    hear(last, true);
  }, [messages, e, aloud, front, busyLine, hear]);
  const loudly = () => { const v = !aloud; setAloud(v); if (!v) native?.quiet?.(); toast(v ? `الرد مسموع: ردود ${e?.name ?? ''} تنقرا بصوته أول ما توصل` : 'الرد مكتوب بس'); };
  const before = useRef({ id, count }), go = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const was = before.current.id === id ? before.current.count : 0, last = messages?.at(-1), fresh = was > 0 && count > was;
    before.current = { id, count };

    if (fresh && last?.to && last.to !== id && Date.now() / 1000 - last.at < 60) { clearTimeout(go.current); go.current = setTimeout(() => router.replace(`/chat/${last.to}` as '/chat/[id]'), 1300); }
  }, [count, messages, id]);

  useEffect(() => { if (!front) clearTimeout(go.current); }, [front]);
  useEffect(() => () => clearTimeout(go.current), []);

  const line1 = useRef('');
  useEffect(() => {
    const was = line1.current;
    line1.current = busyLine ? call.emp : '';
    if (front && was && was === id && busyLine && call.emp && call.emp !== id) router.setParams({ id: call.emp, at: undefined, write: undefined });
  }, [busyLine, call.emp, id, front]);
  const bottom = useCallback(() => { setFar(false); setTimeout(() => flat.current?.scrollToOffset({ offset: 0, animated: true }), 60); }, []);

  const mic = useRef(false), first = useRef(write === '1');
  const type = useCallback((yes: boolean) => {
    setTyping(yes);
    if (yes) { mic.current = !call.muted; if (mic.current) mute(true); } else if (mic.current) { mic.current = false; mute(false); }
  }, [call.muted, mute]);
  useEffect(() => () => { if (mic.current) mute(false); }, [mute]);
  useEffect(() => {
    if (live) { first.current = false; setAsks(false); bottom(); return; }
    if (mic.current && busyLine) mute(false);
    mic.current = false; setTyping(false); setTeam(false); setTip('');
  }, [live]);

  const mark = useRef(0); if (!far) mark.current = messages?.at(-1)?.at ?? 0; const unread = far ? (messages ?? []).filter((m) => m.from === 'emp' && m.call == null && m.at > mark.current).length : 0;
  const leap = useRef((_: string) => {});
  const row = useCallback(({ item: m, index: i }: { item: Message; index: number }) => {
    if (!e) return null;
    if (m.room) return <Room m={m} name={e.name} />;
    const who = employee(m.emp ?? '') ?? e, now = m.emp != null, start = i === from;
    const steps = m.from === 'emp' && !now && !m.card ? did(done, m.id) : [];
    const reply = !live && !now && !isCall(m) && !m.card ? () => { buzz(); setQuote(quoted(m)); } : undefined;
    const to = m.quote && list.slice(i + 1).find((x) => x.from === (m.quote!.mine ? 'me' : 'emp') && quoted(x).text === m.quote!.text);
    const b = m.card ? <PermitBubble e={who} m={m} />
      : <Bubble above={steps.length > 0 ? <Did steps={steps} name={who.name} /> : undefined} live={now} m={m} e={who} photos={photos} reply={reply} jump={to ? () => leap.current(to.id) : undefined} prev={list[i + 1]} next={list[i - 1]} waits={waits.has(m.id)} now={waits.has(m.id) && m.at > rushed ? () => { buzz(); setRushed(Date.now() / 1000); hurry(e.id); } : undefined} after={live || now ? undefined : after(m, !i)}
        listen={!busyLine && !now ? () => hear(m) : undefined} retry={() => send(e.id, m.text, { files: attached(m), quote: m.quote, again: m.id, ask: m.ask })} />;
    return (
      <Animated.View entering={now && Date.now() / 1000 - m.at < 2 ? FadeInDown.duration(MS(260)) : undefined}>
        {start && <View accessible accessibilityLabel="المكالمة الحين" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 18, paddingBottom: 2 }}><View style={{ flex: 1, height: 1, backgroundColor: C.line }} /><Icon name="phone" size={14} color={WHO[e.id].b} /><Text style={{ color: WHO[e.id].b, fontSize: 13, lineHeight: 21, fontWeight: '500' }}>المكالمة الحين</Text><View style={{ flex: 1, height: 1, backgroundColor: C.line }} /></View>}
        {reply ? <Swipe onReply={reply}>{m.id === at ? <Flash key={at} top={!list[i + 1] || day(list[i + 1].at) !== day(m.at) ? (m.from === 'me' ? 58 : 44) : 4}>{b}</Flash> : b}</Swipe> : b}
      </Animated.View>
    );
  }, [list, from, live, busyLine, waits, rushed, hurry, after, e, at, photos, hear, send, done]);
  const reveal = useCallback(() => setAsks(false), []);
  const submit = useCallback((v: string, files: Photo[] = []) => { if (e) { send(e.id, v, { files, quote }); setQuote(undefined); setAsks(false); bottom(); } }, [e, send, bottom, quote]);

  const talk = useCallback(async (v: string, files: Photo[] = []) => {
    bottom(); setAsks(false);
    if (!files.length) return tell(v);
    for (const [i, p] of files.entries()) {
      if (p.name) setTip('يوصل الملف…');
      await tell(i ? '' : v, p).then(() => { if (p.name) setTip(''); }, () => setTip('ما وصل، أرسله ثانية'));
    }
  }, [bottom, tell]);
  const v = useVoice(e ?? employee('wafi')!, tip, typing);

  const tries = useRef(0);
  const find = useCallback(() => { const i = at ? list.findIndex((m) => m.id === at) : -1; if (i > 0) flat.current?.scrollToIndex({ index: i, viewPosition: 0.5, animated: false }); }, [at, list]);
  useEffect(() => { if (!at) return; tries.current = 12; const t = setTimeout(find, 60); return () => clearTimeout(t); }, [at]);
  useEffect(() => { leap.current = (to) => { if (to !== at) return router.setParams({ at: to }); tries.current = 12; find(); }; });
  if (!e) return <Redirect href="/" />;

  const q = pending(messages, Infinity);
  const picks = q?.kind === 'ask' ? q.m.picks : undefined;

  const list1 = !picks ? undefined : simple(q!.m) ? <View style={{ alignSelf: 'stretch' }}><Picks picks={picks} onPick={(x) => submit(x)} /></View> : <Choices key={q!.m.id} picks={picks} many={q!.m.many} who={e.name} onPick={(x) => submit(x)} />;
  const problem = on ? call.error : fault?.emp === e.id ? fault.text : '';

  const status = !on ? (works ? 'يشتغل الحين' : e.role) : brief ? 'يقرا رده…' : call.startedAt ? `${length(seconds)}  ${v.text}` : v.text;
  const hot = on ? (live && v.alert ? C.alert : undefined) : works ? WHO[e.id].b : undefined;
  const auto = () => { const x = !call.manual; manual(x); setTip(''); setTimeout(() => setTip(x ? 'أرسل كلامك بضغطة على علامة الصوت' : 'أرسل لحالي أول ما تسكت'), 0); };
  const fresh = FULL && live && ready && call.state === 'listening' && !call.hearing && !lines.some((m) => m.from === 'me');

  const mineNow = busy ? messages?.find((m) => m.from === 'me' && m.at > mine - 900 && (on || m.call == null) && !!work(m.id) && !messages.some((x) => x.id === `re-${m.id}`)) : undefined;
  const small = mineNow && { id: mineNow.id, at: mineNow.at, work: work(mineNow.id) };
  const wants = q && (tasks > 0 || busy) && q.kind !== 'new' && q.m.id !== list[0]?.id ? q.m.text.split('\n')[0].slice(0, 110) : undefined;
  const steps = <>
    {tasks > 0 ? <Steps color={WHO[e.id].b} key={queue[0].id} jobs={queue} wants={wants} /> : small ? <Steps color={WHO[e.id].b} key={small.id} jobs={[small]} wants={wants} /> : null}
  </>;
  const idea = !live && !picks && !works && !panel && (asks || !count || Date.now() / 1000 - (visible(messages).at(-1)?.at ?? 0) > 3 * 3600);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/')), edge = other ? 4 : inset.top + 4;
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}><Sky id={e.id} />
      {other && <CallBar top={inset.top} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: edge, paddingBottom: 10, paddingStart: 6, paddingEnd: 14 }}>
        {wide ? <View style={{ width: 8 }} /> : <RoundButton label={live ? 'صغّر المكالمة، وهي تبقى شغالة' : 'رجوع'} onPress={back}><Icon name="back" size={24} color={C.text} /></RoundButton>}
        <Pressable accessibilityRole="button" accessibilityLabel={live ? `${e.name}، ${call.startedAt ? `${length(seconds)}، ` : ''}${v.text}` : `أسئلة جاهزة ل${e.name}`} accessibilityHint={live ? 'يحولك على موظف ثاني' : undefined} accessibilityState={live ? undefined : { expanded: idea }} disabled={live && !ready} onPress={() => { buzz(); if (live) setTeam(!team); else setAsks(!asks); }} style={({ pressed }) => ({ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 11, opacity: pressed ? 0.6 : 1 })}>
          <Mark id={e.id} size={50} on={works} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text accessibilityRole="header" numberOfLines={1} style={{ color: C.text, fontSize: 19, lineHeight: 30, fontWeight: '700', textAlign: 'right' }}>{e.name}</Text>
            <Text numberOfLines={1} accessibilityLiveRegion={live ? 'polite' : undefined} style={{ color: hot ?? C.sub, fontSize: 13, lineHeight: 20, fontWeight: hot ? '500' : '400', fontVariant: ['tabular-nums'], textAlign: 'right' }}>{status}</Text>
          </View>
        </Pressable>
        {}
        {!live && FULL && <RoundButton label={`أرشيف ${e.name}`} style={{ marginEnd: 6 }} onPress={() => goTo({ pathname: '/files', params: { emp: e.id } })}><Icon name="folder" size={23} color={C.text} /></RoundButton>}
        {!live && <RoundButton label={aloud ? 'الرد مسموع: شغّال. اضغط عشان يصير مكتوب بس' : 'خلّ الرد يطلع مسموع بصوته'} selected={aloud} color={aloud ? C.ink : undefined} style={{ marginEnd: 6 }} onPress={loudly}><Icon name="speaker" size={23} color={aloud ? C.onInk : C.text} /></RoundButton>}
        {on ? <VoicePill v={v} reading={brief} onStop={end} /> : <RoundButton label={`اتصل على ${e.name}`} size={46} color={C.ink} onPress={() => dial(e.id)}><Icon name="phone" size={21} color={C.onInk} /></RoundButton>}
      </View>
      {live && team && ready && <View style={{ paddingTop: 10 }}><TeamTray now={e.id} onPick={(to) => { setTeam(false); dial(to); }} manual={FULL ? { on: !!call.manual, flip: () => { setTeam(false); auto(); } } : undefined} /></View>}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          {(list.length > 0 || works ? (
            <Animated.View key={`chat-${id}`} entering={DESK ? undefined : FadeIn.duration(250)} style={{ flex: 1 }}>
              <FlatList ref={flat} inverted bounces={false} alwaysBounceVertical={false} overScrollMode="never" data={list} renderItem={row} keyExtractor={(m) => m.id} onScroll={(x) => setFar(x.nativeEvent.contentOffset.y > 160)} scrollEventThrottle={100} onScrollToIndexFailed={(x) => { if (tries.current-- > 0) { flat.current?.scrollToOffset({ offset: x.averageItemLength * x.index, animated: false }); setTimeout(find, 90); } }}
                maintainVisibleContentPosition={far ? { minIndexForVisible: 0 } : undefined}
                keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" initialNumToRender={14} maxToRenderPerBatch={12} windowSize={9}
                contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14 }}
                ListHeaderComponent={live ? (tasks > 0 || small ? steps : undefined) : works || list1 ? <>{list1 && <View style={{ paddingTop: 10 }}>{list1}</View>}{steps}{busy && <Typing e={e} />}</> : undefined} />
              {far && <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} pointerEvents="box-none" style={{ position: 'absolute', bottom: 10, end: 14 }}><Soft accessibilityLabel="انزل لآخر الكلام" onPress={() => { tock(); flat.current?.scrollToOffset({ offset: 0, animated: true }); }} style={{ height: 44, minWidth: 44, borderRadius: 22, paddingHorizontal: unread ? 15 : 0, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ink }}>{unread > 0 && <Text style={{ color: C.onInk, fontSize: 13.5, lineHeight: 22, fontWeight: '700' }}>{unread > 1 ? `${unread} جديدة` : 'رد جديد'}</Text>}<Icon name="down" size={20} color={C.onInk} /></Soft></Animated.View>}
            </Animated.View>
          ) : (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, padding: 30 }}><Mark id={e.id} size={104} /><Text style={{ color: C.text, fontSize: 17, lineHeight: 30, textAlign: 'center' }}>{e.hint}</Text></View>
          ))}
          {!!problem && <Text selectable accessibilityRole="alert" style={{ color: C.alert, fontSize: 15.5, lineHeight: 26, fontWeight: '500', textAlign: 'center', padding: 14 }}>{problem}</Text>}
        </View>
        {(idea || fresh) && <Animated.View entering={fresh ? FadeIn.delay(500).duration(260) : FadeIn.duration(MS(260))} exiting={fresh ? FadeOut.duration(120) : undefined} style={{ paddingTop: 6 }}><Asks e={e} onAsk={live && FULL ? (x) => talk(x) : submit} /></Animated.View>}
        <Composer key={e.id} e={e} bottom={kb ? 8 : Math.max(12, inset.bottom - 6)} focus={first.current} speak={speak === '1'} quote={live ? undefined : quote} unquote={unquote} onOpen={reveal} onSend={live && FULL ? talk : submit}
          line={live ? { muted: typing ? !mic.current : !!call.muted, mute: () => { if (typing) { mic.current = !mic.current; redraw((n) => n + 1); } else mute(!call.muted); }, end, onType: type, speaker: DESK ? undefined : { on: call.speaker, flip: speaker } } : undefined} reading={on && brief ? end : undefined} />
      </KeyboardAvoidingView>
      {!DESK && <Toast bottom={inset.bottom + 96} />}
    </View>
  );
}
