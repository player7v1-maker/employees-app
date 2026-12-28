import { Redirect, router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/text';
import Animated, { FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Choices, PermitBubble, Picks, simple } from '@/components/ask';
import { Bubble, Typing } from '@/components/bubble';
import { CallBar, useSeconds } from '@/components/call-bar';
import { Control, Typing as TypeInCall } from '@/components/call-tools';
import { Composer } from '@/components/composer';
import { Asks, Dock } from '@/components/dock';
import { Icon } from '@/components/icon';
import { Swipe } from '@/components/quote';
import { buzz, RoundButton } from '@/components/tap';
import { TeamTray } from '@/components/team-tray';
import { Mark } from '@/components/mark';
import { Steps, type Doing } from '@/components/working';
import { attached, isCall, isSpoken, quoted, type Message, type Quote } from '@/lib/api';
import { FULL } from '@modules/employee-call';
import { useCall } from '@/lib/call';
import { employee, EMPLOYEES } from '@/lib/employees';
import { pick, type Photo } from '@/lib/photo';
import { openCard, pending, useStore, visible } from '@/lib/store';
import { next, queued } from '@/lib/work';
import { DESK, useHere, useLayout } from '@/lib/desk';
import { C } from '@/lib/theme';
import { length } from '@/lib/time';

function Flash({ children }: { children: ReactNode }) {
  const on = useSharedValue(1);
  useEffect(() => { on.value = withDelay(500, withTiming(0, { duration: 1600 })); }, [on]);
  const style = useAnimatedStyle(() => ({ opacity: on.value }));
  return <View><Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: -6, start: -10, end: -10, borderRadius: 14, backgroundColor: 'rgba(230,61,58,0.22)' }, style]} />{children}</View>;
}

export default function Chat() {
  const { id, write, at } = useLocalSearchParams<{ id: string; write?: string; at?: string }>();
  const e = employee(id), focused = useIsFocused(), here = useHere(), front = focused && here, { wide, panel } = useLayout(), inset = useSafeAreaInsets();
  const { chats, thinking, working, work, jobs, photos, keepPhoto, send, markSeen } = useStore();
  const { call, lines, dialing, fault, dial, end, mute, speaker, manual, tell } = useCall();
  const messages = e ? chats[e.id] : undefined, count = messages?.length ?? 0;
  const [asks, setAsks] = useState(false), [past, setPast] = useState(false), [far, setFar] = useState(false), [kb, setKb] = useState(false);

  useEffect(() => {
    const a = Keyboard.addListener('keyboardWillShow', () => setKb(true)), b = Keyboard.addListener('keyboardWillHide', () => setKb(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  const [typing, setTyping] = useState(false), [tip, setTip] = useState(''), [team, setTeam] = useState(false);
  const [quote, setQuote] = useState<Quote>(), unquote = useCallback(() => setQuote(undefined), []);
  useEffect(() => setQuote(undefined), [id]);
  const flat = useRef<FlatList<Message>>(null);

  const busyLine = call.state !== 'idle', on = !!e && (busyLine ? call.emp === e.id : dialing === e.id), other = busyLine && !on;
  const ready = busyLine && on && call.state !== 'connecting' && call.state !== 'held';
  const seconds = useSeconds(on ? call.startedAt : 0);

  const spoken = useMemo(() => {
    if (!e || !lines.length) return [];
    if (on) {
      if (!call.startedAt) return busyLine ? lines : [];

      const who = new Set<string>([call.emp, ...lines.map((l) => l.emp)]);
      const notes = EMPLOYEES.filter((x) => who.has(x.id)).flatMap((x) => visible(chats[x.id]).filter((m) => m.from === 'emp' && m.call == null && m.at > call.startedAt - 1).map((m) => ({ ...m, emp: x.id })));
      return notes.length ? [...lines, ...notes].sort((a, b) => a.at - b.at) : lines;
    }
    const mine = lines.filter((l) => l.emp === e.id);
    return mine.length && !messages?.some((m) => (isCall(m) || isSpoken(m)) && m.at > mine[0].at - 2) ? mine : [];
  }, [e, lines, on, busyLine, call.startedAt, call.emp, chats, messages]);
  const now = on ? spoken.length : 0;

  const list = useMemo<Message[]>(() => {
    const old = visible(messages);
    if (on) return [...(past ? old.filter((m) => m.at < call.startedAt - 1) : []), ...spoken].reverse();
    return (spoken.length ? [...old, ...spoken].sort((a, b) => a.at - b.at) : old).reverse();
  }, [messages, spoken, on, past, call.startedAt]);

  const busy = !!e && thinking.includes(e.id);
  const works = !!e && working(e.id), queue = useMemo<Doing[]>(() => (e ? jobs(e.id).map((j) => ({ ...j, work: work(j.id) })) : []), [e, jobs, work]), tasks = queue.length, waits = useMemo(() => queued(messages, busy), [messages, busy]);
  const mine = useMemo(() => messages?.findLast((m) => m.from === 'me' && !m.status?.match(/failed|waiting/))?.at ?? 0, [messages]);
  const after = useCallback((m: Message, newest: boolean) => (newest && busy && !m.need ? undefined : next(m, newest, mine > m.at, tasks)), [busy, mine, tasks]);

  useEffect(() => { if (e && front) markSeen(e.id); }, [e, count, front, markSeen]);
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

  const mic = useRef(false), first = useRef(write === '1');
  const type = useCallback((yes: boolean) => {
    setTyping(yes);
    if (yes) { mic.current = !call.muted; if (mic.current) mute(true); } else if (mic.current) { mic.current = false; mute(false); }
  }, [call.muted, mute]);
  useEffect(() => () => { if (mic.current) mute(false); }, [mute]);
  useEffect(() => {
    if (on) { first.current = false; Keyboard.dismiss(); setFar(false); setAsks(false); return; }
    if (mic.current && busyLine) mute(false);
    mic.current = false; setTyping(false); setTeam(false); setTip(''); setPast(false);
  }, [on]);

  const bottom = useCallback(() => { setFar(false); setTimeout(() => flat.current?.scrollToOffset({ offset: 0, animated: true }), 60); }, []);
  const leap = useRef((_: string) => {});
  const row = useCallback(({ item: m, index: i }: { item: Message; index: number }) => {
    if (!e) return null;
    const who = employee(m.emp ?? '') ?? e, live = i < now, start = i === now - 1;
    const reply = !on && !live && !isCall(m) && !m.card ? () => { buzz(); setQuote(quoted(m)); } : undefined;
    const to = m.quote && list.slice(i + 1).find((x) => x.from === (m.quote!.mine ? 'me' : 'emp') && quoted(x).text === m.quote!.text);
    const b = m.card ? <PermitBubble e={who} m={m} />
      : <Bubble live={live} big={live && m.from === 'emp' && !m.photo && !m.links && !m.charts && !m.form && m.text.length < 260 && i === list.findIndex((x) => x.from === 'emp')} m={m} e={who} photos={photos} reply={reply} jump={to ? () => leap.current(to.id) : undefined} prev={start ? undefined : list[i + 1]} next={i === now ? undefined : list[i - 1]} waits={waits.has(m.id)} after={on || m.emp ? undefined : after(m, !i)}
        listen={!on && (FULL || !busyLine || call.emp !== e.id) && m.emp == null ? () => dial(e.id, m) : undefined} retry={() => send(e.id, m.text, { files: attached(m), quote: m.quote, again: m.id, ask: m.ask })} />;
    return (
      <Animated.View entering={live && Date.now() / 1000 - m.at < 2 ? FadeInDown.duration(260) : undefined}>
        {start && list.length > now && <Text style={{ textAlign: 'center', color: C.alert, fontSize: 13, lineHeight: 21, fontWeight: '500', paddingTop: 20, paddingBottom: 4 }}>المكالمة الحين</Text>}
        {reply ? <Swipe onReply={reply}>{m.id === at ? <Flash key={at}>{b}</Flash> : b}</Swipe> : b}
      </Animated.View>
    );
  }, [list, now, on, busyLine, call.emp, waits, after, e, at, photos, dial, send]);
  const reveal = useCallback(() => setAsks(false), []);
  const submit = useCallback((v: string, files: Photo[] = []) => { if (e) { send(e.id, v, { files, quote }); setQuote(undefined); setAsks(false); bottom(); } }, [e, send, bottom, quote]);

  const tries = useRef(0);
  const find = useCallback(() => { const i = at ? list.findIndex((m) => m.id === at) : -1; if (i > 0) flat.current?.scrollToIndex({ index: i, viewPosition: 0.5, animated: false }); }, [at, list]);
  useEffect(() => { if (!at) return; tries.current = 12; const t = setTimeout(find, 60); return () => clearTimeout(t); }, [at]);
  useEffect(() => { leap.current = (to) => { if (to !== at) return router.setParams({ at: to }); tries.current = 12; find(); }; });
  if (!e) return <Redirect href="/" />;

  const q = pending(messages, Infinity);
  const picks = q?.kind === 'ask' ? q.m.picks : undefined;

  const list1 = !picks ? undefined : simple(q!.m) ? <View style={{ alignSelf: 'stretch' }}><Picks picks={picks} onPick={(x) => submit(x)} /></View> : <Choices key={q!.m.id} picks={picks} many={q!.m.many} who={e.name} onPick={(x) => submit(x)} />;
  const problem = on ? call.error : fault?.emp === e.id ? fault.text : '';
  const status = !on ? (works ? 'يشتغل الحين' : e.role) : call.state === 'held' ? 'واقفة مؤقتًا' : !call.startedAt ? e.role : `${call.muted && !typing ? 'مكتوم  ' : ''}${length(seconds)}`;
  const file = async () => {
    const [p] = await pick(1);
    if (!p) return;
    keepPhoto(p);
    if (p.name) setTip('يوصل الملف…');
    await tell('', p).then(() => { if (p.name) setTip(''); }, () => setTip('ما وصل، أرسله ثانية'));
  };
  const auto = () => { const v = !call.manual; manual(v); setTip(''); setTimeout(() => setTip(v ? 'ما أرسل كلامك إلا بزر أرسل' : 'أرسل لحالي أول ما تسكت'), 0); };
  const fresh = FULL && ready && call.state === 'listening' && !call.hearing && !lines.some((m) => m.from === 'me');
  const loud = <Control label="السماعة" say="السماعة الخارجية" icon="speaker" on={call.speaker} disabled={!busyLine} onPress={speaker} />;

  const mineNow = busy ? messages?.find((m) => m.from === 'me' && m.at > mine - 900 && (on || m.call == null) && !!work(m.id) && !messages.some((x) => x.id === `re-${m.id}`)) : undefined;
  const small = mineNow && { id: mineNow.id, at: mineNow.at, work: work(mineNow.id) };
  const over = !works && list[0]?.from === 'emp' && list[0].id.startsWith('re-') ? work(list[0].id.slice(3)) : undefined;
  const wants = q && (tasks > 0 || busy) && q.kind !== 'new' && q.m.id !== list[0]?.id ? q.m.text.split('\n')[0].slice(0, 110) : undefined;
  const steps = <>
    {tasks > 0 ? <Steps key={queue[0].id} jobs={queue} wants={wants} /> : small ? <Steps key={small.id} jobs={[small]} wants={wants} /> : null}
    {over && <Steps key={list[0].id} jobs={[{ id: list[0].id, at: over.at, work: over }]} done />}
  </>;
  const older = on && !past && now > 0 && visible(messages).some((m) => m.at < call.startedAt - 1);
  const idea = !on && !picks && !works && !panel && (asks || !count || Date.now() / 1000 - (visible(messages).at(-1)?.at ?? 0) > 3 * 3600);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/')), edge = other ? 4 : inset.top + 4;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {other && <CallBar top={inset.top} />}
      {on ? <>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: edge, paddingStart: 20, paddingEnd: 8, minHeight: edge + 50, borderBottomWidth: 1, borderColor: C.line }}>
          <Text style={{ flex: 1, color: C.sub, fontSize: 17, lineHeight: 28, fontVariant: ['tabular-nums'], textAlign: 'right' }}>{call.startedAt ? status : call.state === 'held' ? 'واقفة مؤقتًا' : 'مكالمة'}</Text>
          {ready && FULL && <RoundButton selected={!!call.manual} label={call.manual ? 'خلّه يرسل كلامي لحاله' : 'لا ترسل كلامي إلا بزر أرسل'} color={call.manual ? C.ink : undefined} onPress={auto}><Icon name={call.manual ? 'finger' : 'wave'} size={23} color={call.manual ? C.onInk : C.text} /></RoundButton>}
          <RoundButton label="صغّر المكالمة، وهي تبقى شغالة" onPress={back}><Icon name="down" size={25} color={C.text} /></RoundButton>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`${e.name}، ${status}`} accessibilityHint="يحولك على موظف ثاني" disabled={!ready} onPress={() => { buzz(); setTeam(!team); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 12, opacity: pressed ? 0.6 : 1 })}>
          <Text accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, color: C.text, fontSize: 36, lineHeight: 56, fontWeight: '700' }}>{e.name}</Text>
          <Text numberOfLines={1} style={{ color: C.sub, fontSize: 16, lineHeight: 27 }}>{e.role}</Text>
          {ready && <View style={{ alignSelf: 'center' }}><Icon name="down" size={17} color={C.sub} /></View>}
        </Pressable>
        {team && ready && <TeamTray now={e.id} onPick={(to) => { setTeam(false); dial(to); }} />}
        {!typing && <Dock e={e} tip={tip} />}
      </> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: edge, paddingBottom: 10, paddingStart: 6, paddingEnd: 14, borderBottomWidth: 1, borderColor: C.line }}>
          {wide ? <View style={{ width: 8 }} /> : <RoundButton label="رجوع" onPress={back}><Icon name="back" size={24} color={C.text} /></RoundButton>}
          <Pressable accessibilityRole="button" accessibilityLabel={`أسئلة جاهزة ل${e.name}`} accessibilityState={{ expanded: idea }} onPress={() => { buzz(); setAsks(!asks); }} style={({ pressed }) => ({ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 11, opacity: pressed ? 0.6 : 1 })}>
            <Mark id={e.id} on={works} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text accessibilityRole="header" numberOfLines={1} style={{ color: C.text, fontSize: 19, lineHeight: 30, fontWeight: '700', textAlign: 'right' }}>{e.name}</Text>
              <Text numberOfLines={1} style={{ color: works ? C.alert : C.sub, fontSize: 13, lineHeight: 20, fontWeight: works ? '500' : '400', textAlign: 'right' }}>{status}</Text>
            </View>
          </Pressable>
          {FULL && <RoundButton label={`أرشيف ${e.name}`} style={{ marginEnd: 6 }} onPress={() => router.push({ pathname: '/files', params: { emp: e.id } })}><Icon name="folder" size={23} color={C.text} /></RoundButton>}
          <RoundButton label={`اتصل على ${e.name}`} size={46} color={C.ink} onPress={() => dial(e.id)}><Icon name="phone" size={21} color={C.onInk} /></RoundButton>
        </View>
      )}
      <KeyboardAvoidingView behavior="padding" enabled={!on || typing} style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          {(!on || now > 0) && (list.length > 0 || works ? (
            <Animated.View key={on ? 'call' : 'chat'} entering={FadeIn.duration(250)} style={{ flex: 1 }}>
              <FlatList ref={flat} inverted bounces={false} alwaysBounceVertical={false} overScrollMode="never" data={list} renderItem={row} keyExtractor={(m) => m.id} onScroll={(x) => setFar(x.nativeEvent.contentOffset.y > 160)} scrollEventThrottle={100} onScrollToIndexFailed={(x) => { if (tries.current-- > 0) { flat.current?.scrollToOffset({ offset: x.averageItemLength * x.index, animated: false }); setTimeout(find, 90); } }}
                maintainVisibleContentPosition={far ? { minIndexForVisible: 0 } : undefined}
                keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={!on} initialNumToRender={14} maxToRenderPerBatch={12} windowSize={9}
                contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14, ...(on ? { flexGrow: 1, justifyContent: 'flex-end' as const } : {}) }}
                ListFooterComponent={older ? <Pressable accessibilityRole="button" onPress={() => setPast(true)} hitSlop={8} style={({ pressed }) => ({ alignSelf: 'center', paddingVertical: 6, opacity: pressed ? 0.6 : 1 })}><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textDecorationLine: 'underline' }}>اعرض اللي قبل المكالمة</Text></Pressable> : undefined}
                ListHeaderComponent={on ? (tasks > 0 || small || over ? steps : undefined) : works || list1 || over ? <>{list1 && <View style={{ paddingTop: 10 }}>{list1}</View>}{steps}{busy && <Typing e={e} />}</> : undefined} />
              {far && <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} pointerEvents="box-none" style={{ position: 'absolute', bottom: 10, start: 0, end: 0, alignItems: 'center' }}><RoundButton label="انزل لآخر الكلام" color={C.ink} onPress={() => flat.current?.scrollToOffset({ offset: 0, animated: true })}><Icon name="down" size={20} color={C.onInk} /></RoundButton></Animated.View>}
            </Animated.View>
          ) : (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, padding: 30 }}><Mark id={e.id} size={84} round /><Text style={{ color: C.text, fontSize: 17, lineHeight: 30, textAlign: 'center' }}>{e.hint}</Text></View>
          ))}
          {!!problem && <Text selectable accessibilityRole="alert" style={{ color: C.alert, fontSize: 15.5, lineHeight: 26, fontWeight: '500', textAlign: 'center', padding: 14, marginTop: on && !now ? 'auto' : 0 }}>{problem}</Text>}
        </View>
        {!on ? (
          <>
            {idea && <Animated.View entering={FadeIn.duration(260)} style={{ paddingTop: 6 }}><Asks e={e} onAsk={submit} /></Animated.View>}
            <Composer key={e.id} e={e} bottom={kb ? 8 : Math.max(12, inset.bottom - 6)} focus={first.current} quote={quote} unquote={unquote} onOpen={reveal} onSend={submit} />
          </>
        ) : typing ? <TypeInCall e={e} onSend={(v) => { tell(v); bottom(); }} onClose={() => type(false)} /> : (
          <>
            {fresh && <Animated.View entering={FadeIn.delay(500).duration(260)} exiting={FadeOut.duration(120)} style={{ paddingBottom: 12 }}><Asks e={e} onAsk={(v) => tell(v)} /></Animated.View>}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: Math.max(inset.bottom, 12), paddingTop: 8 }}>
              <View style={{ flex: 1, height: 78, borderRadius: 39, backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
                <Control label={call.muted ? 'مكتوم' : 'كتم'} say="كتم المايك" icon={call.muted ? 'micOff' : 'mic'} on={call.muted} disabled={!busyLine} onPress={() => mute(!call.muted)} />
                {FULL && <Control label="اكتب" say="اكتب وسط المكالمة" icon="keys" disabled={!ready} onPress={() => type(true)} />}
                {FULL && <Control label="ملفات" say="أرسل ملف أو صورة" icon="plus" disabled={!ready} onPress={file} />}
                {!DESK && loud}
              </View>
              <RoundButton label="إنهاء المكالمة" size={78} color={C.red} onPress={end}><Icon name="hangup" size={33} color="#fff" /></RoundButton>
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}
