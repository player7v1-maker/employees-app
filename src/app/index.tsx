import { Link, router, type Href } from 'expo-router';
import { useEffect, useCallback, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FILES } from '@modules/employee-call';
import { Answer, Choices, Goes, Permit, Picks, simple } from '@/components/ask';
import { CallBar } from '@/components/call-bar';
import { ChartCard } from '@/components/chart';
import { Asks } from '@/components/dock';
import { FormCard } from '@/components/form';
import { Icon } from '@/components/icon';
import { Pulse } from '@/components/working';
import { Card, Mark } from '@/components/mark';
import { Nav, NAV } from '@/components/nav';
import { Remind } from '@/components/remind';
import { one, Row, slide } from '@/components/row';
import { buzz, RoundButton } from '@/components/tap';
import { Text } from '@/components/text';
import { gist } from '@/lib/api';
import { useCall } from '@/lib/call';
import { EMPLOYEES, type Employee } from '@/lib/employees';
import { ME } from '@/lib/me';
import { flat } from '@/lib/rich';
import { doing, useDesk, useStore, visible, type Item } from '@/lib/store';
import { C } from '@/lib/theme';
import { short } from '@/lib/time';

let moved = 0;
const moving = () => { moved = Date.now(); };
const slowTap = { onTapLost: (href: Href) => { setTimeout(() => { if (Date.now() - moved > 500) router.navigate(href); }, 60); } } as object;

function useMenu(e: Employee) {
  const { dial } = useCall();
  const { chats } = useStore();
  const last = chats[e.id]?.findLast((m) => m.from === 'emp' && m.call == null);
  return (
    <Link.Menu>
      <Link.MenuAction title="اتصل" icon="phone.fill" onPress={() => dial(e.id)} />
      <Link.MenuAction title="اكتب" icon="square.and.pencil" onPress={() => router.push({ pathname: '/chat/[id]', params: { id: e.id, write: '1' } })} />
      {last ? <Link.MenuAction title="اسمع آخر رد" icon="speaker.wave.2.fill" onPress={() => dial(e.id, last)} /> : null}
    </Link.Menu>
  );
}
const fade = { ...slide, entering: FadeIn.duration(240), exiting: FadeOut.duration(160) };

function Need({ e, kind, m, onDone }: Item & { e: Employee; onDone: () => void }) {
  const { send } = useStore();
  const long = kind === 'ask' && (m.text.length > 280 || m.text.split('\n').length > 7);
  const rich = !long && !!m.picks && !simple(m);
  const chat = (more: object) => router.push({ pathname: '/chat/[id]', params: { id: e.id, ...more } });
  return (
    <Animated.View entering={FadeInDown.duration(260)}>
      <Card style={{ paddingTop: 8, paddingHorizontal: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingEnd: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${e.name} ينتظرك: ${m.text}`} onPress={() => chat({})} style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 48, paddingStart: 18, flexDirection: 'row', alignItems: 'center', gap: 9, opacity: pressed ? 0.6 : 1 })}>
            <Icon name={e.id} size={20} color={C.onInk} />
            <Text numberOfLines={1} style={{ flex: 1, color: C.onInk, fontSize: 14.5, lineHeight: 24, textAlign: 'right' }}>{`${e.name} ${kind === 'card' ? 'يستأذنك' : 'يسألك'}`}</Text>
            <Text style={{ color: C.mine, fontSize: 13, lineHeight: 21 }}>{short(m.at)}</Text>
          </Pressable>
          <RoundButton label={`شفت طلب ${e.name}، نزّله تحت`} onPress={onDone}><Icon name="check" size={21} color={C.dim} /></RoundButton>
        </View>
        <View style={{ paddingHorizontal: 18, gap: 14 }}>
          {kind === 'card' ? <Permit key={m.id} e={e} m={m} /> : <>
            <Text numberOfLines={long ? 5 : undefined} style={{ color: C.onInk, fontSize: long || m.text.length > 90 ? 16 : 19, lineHeight: long || m.text.length > 90 ? 28 : 31, fontWeight: m.text.length > 90 ? '500' : '700', writingDirection: 'rtl', textAlign: 'right' }}>{flat(m.text || gist(m))}</Text>
            {m.charts?.map((c, i) => <View key={i} style={{ marginHorizontal: -18 }}><ChartCard c={c} /></View>)}
            {m.form && <View style={{ marginHorizontal: -18 }}><FormCard f={m.form} id={m.id} e={e} /></View>}
            {!!m.links && <Goes links={m.links} />}
            {rich && <Choices picks={m.picks!} many={m.many} who={e.name} onPick={(x) => send(e.id, x)} />}
            {!rich && !long && !m.form && <Picks picks={m.picks ?? ['تمام', 'لا']} say={(x) => `جاوب ${e.name}: ${x}`} onPick={(x) => send(e.id, x)} />}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: rich || long ? 0 : -6 }}>
              {long && <Answer main label="شوفه كامل" onPress={() => chat({})} />}
              <Answer label="اكتب له" say={`اكتب جوابك ل${e.name}`} onPress={() => chat({ write: '1' })} />
            </View>
          </>}
        </View>
      </Card>
    </Animated.View>
  );
}

function Boss({ e }: { e: Employee }) {
  const { chats, thinking, working, send } = useStore();
  const last = visible(chats[e.id]).findLast((m) => m.from === 'emp' && m.call == null && !m.card);
  return (
    <Animated.View {...fade}>
      <Card style={{ padding: 0, paddingBottom: 18 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${e.name}: افتح محادثته`} onPress={() => router.push(`/chat/${e.id}`)} style={({ pressed }) => ({ padding: 18, paddingBottom: 14, gap: 6, opacity: pressed ? 0.7 : 1 })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}><Icon name={e.id} size={20} color={C.onInk} /><Text style={{ flex: 1, color: C.onInk, fontSize: 14.5, lineHeight: 24, textAlign: 'right' }}>{e.name}</Text>{!!last && <Text style={{ color: C.mine, fontSize: 13, lineHeight: 21 }}>{short(last.at)}</Text>}</View>
          <Text numberOfLines={3} style={{ color: C.onInk, fontSize: 17, lineHeight: 29, fontWeight: '500', writingDirection: 'rtl', textAlign: 'right' }}>{thinking.includes(e.id) ? 'يكتب…' : working(e.id) ? 'يشتغل الحين على طلبك' : last ? one(gist(last)) : e.hint}</Text>
        </Pressable>
        <Asks ink e={e} pad={18} onAsk={(text) => { send(e.id, text); router.push(`/chat/${e.id}`); }} />
      </Card>
    </Animated.View>
  );
}

function Mate({ e }: { e: Employee }) {
  const on = useStore().working(e.id), menu = useMenu(e);
  return (
    <Link href={`/chat/${e.id}`} asChild {...slowTap}>
      <Link.Trigger>
        <Pressable accessibilityRole="button" accessibilityLabel={`محادثة ${e.name}، ${e.role}${on ? '، يشتغل الحين' : ''}`} style={({ pressed }) => ({ width: 62, alignItems: 'center', gap: 5, opacity: pressed ? 0.6 : 1 })}>
          <Mark id={e.id} size={56} round on={on} />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ width: 62, color: C.text, fontSize: 12.5, lineHeight: 20, textAlign: 'center' }}>{e.name.split(' ')[0]}</Text>
        </Pressable>
      </Link.Trigger>
      {menu}
    </Link>
  );
}

const Title = ({ children }: { children: string }) => <Text accessibilityRole="header" style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '700', paddingHorizontal: 20, textAlign: 'right' }}>{children}</Text>;

export default function Home() {
  const inset = useSafeAreaInsets(), { height } = useWindowDimensions();
  const { online, pc, chats, working, markSeen, park } = useStore(), { need, parked, news } = useDesk(), { call } = useCall();
  const [ask, setAsk] = useState<{ e: Employee; id: string }>(), hush = useCallback(() => setAsk(undefined), []);

  const [front, setFront] = useState<string>(), top = need.find((n) => n.e.id === front) ?? need[0], rest = need.filter((n) => n !== top);
  if (top && top.e.id !== front) setFront(top.e.id);

  const lost = need.find((n) => chats[n.e.id]?.some((m) => m.status === 'failed' && !!m.ask && m.ask === n.m.ask))?.e.id;
  useEffect(() => { if (lost) setFront(lost); }, [lost]);
  const busy = EMPLOYEES.filter((e) => working(e.id));
  const mind = parked.find((n) => n.e === ask?.e && n.m.id === ask.id);
  const told = new Set([...busy, ...news.map((n) => n.e), ...need.map((n) => n.e), ...parked.map((n) => n.e)].map((e) => e.id));
  const old = EMPLOYEES.flatMap((e) => { const m = visible(chats[e.id]).findLast((x) => x.from === 'emp' && x.call == null && !x.card); return m && !told.has(e.id) && (e.id !== 'wafi' || need.length) ? [{ e, m }] : []; }).sort((a, b) => b.m.at - a.m.at).slice(0, Math.max(0, 5 - busy.length - news.length));
  const warn = !online ? 'ما فيه اتصال بالإنترنت' : !pc ? 'جهازك مطفي، يردون أول ما يشتغل' : '';
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <CallBar top={inset.top} />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingStart: 20, paddingEnd: 10, paddingTop: (call.state === 'idle' ? Math.max(inset.top, 20) : 0) + 4, paddingBottom: 8, borderBottomWidth: 1, borderColor: C.line }}>
        <Text accessibilityRole="header" style={{ flex: 1, color: C.sub, fontSize: 19, lineHeight: 32, textAlign: 'right' }}>هلا، <Text style={{ color: C.text, fontWeight: '700' }}>{ME}</Text></Text>
        <RoundButton label="التنبيهات والتذكيرات" onPress={() => router.push('/alerts')}><Icon name="bell" size={25} color={C.text} />{(parked.length > 0 || news.length > 0) && <View style={{ position: 'absolute', top: 9, end: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: C.red, borderWidth: 1.5, borderColor: C.bg }} />}</RoundButton>
      </View>
      <ScrollView onScrollBeginDrag={moving} onScrollEndDrag={moving} onMomentumScrollEnd={moving} showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: height * 0.8, paddingTop: 10, paddingBottom: inset.bottom + NAV + 16, gap: 22 }}>
        {!!warn && <Text accessibilityRole="alert" style={{ color: C.alert, fontSize: 14.5, lineHeight: 24, fontWeight: '500', paddingHorizontal: 20, textAlign: 'right' }}>{warn}</Text>}
        <Animated.View {...slide} style={{ gap: 8 }}>
          <View accessible accessibilityLabel={need.length ? `${need.length} ينتظرون قرارك` : 'ما فيه شي ينتظرك'} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingHorizontal: 20 }}>
            {need.length > 0 && <Text style={{ color: C.text, fontSize: 44, lineHeight: 60, fontWeight: '700' }}>{need.length}</Text>}
            <Text style={{ color: C.sub, fontSize: 17, lineHeight: need.length ? 28 : 40 }}>{need.length > 1 ? 'ينتظرون قرارك' : need.length ? 'ينتظر قرارك' : 'ما فيه شي ينتظرك'}</Text>
          </View>
          <View style={{ paddingHorizontal: 12 }}>
            {top ? <Need key={top.m.id} e={top.e} kind={top.kind} m={top.m} onDone={() => { park(top.e.id, top.m); setAsk({ e: top.e, id: top.m.id }); }} /> : <Boss e={EMPLOYEES[0]} />}
            {rest.length > 0 && (
              <View style={{ zIndex: -1, marginTop: -24, marginHorizontal: 12, paddingTop: 32, paddingBottom: 9, backgroundColor: C.mine, borderBottomStartRadius: 22, borderBottomEndRadius: 22, borderCurve: 'continuous' }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, gap: 8, alignItems: 'center' }}>
                  <Text style={{ color: C.text, fontSize: 13, lineHeight: 21 }}>وراه</Text>
                  {rest.map((n) => <Pressable key={n.m.id} accessibilityRole="button" accessibilityLabel={`اعرض طلب ${n.e.name}`} hitSlop={{ top: 4, bottom: 8 }} onPress={() => { buzz(); setFront(n.e.id); }} style={({ pressed }) => ({ height: 36, borderRadius: 12, borderCurve: 'continuous', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(19,19,19,0.12)', opacity: pressed ? 0.6 : 1 })}><Icon name={n.e.id} size={17} color={C.text} /><Text style={{ color: C.text, fontSize: 13, lineHeight: 21, fontWeight: '500' }}>{n.e.name}</Text></Pressable>)}
                </ScrollView>
              </View>
            )}
          </View>
        </Animated.View>
        <Animated.View {...slide} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingEnd: 20 }}><Title>فريقك</Title>
            <Pressable accessibilityRole="button" accessibilityLabel={busy.length ? `شغل الفريق، ${busy.length} يشتغلون الحين` : 'شغل الفريق'} hitSlop={12} onPress={() => { buzz(); router.push('/work'); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? 0.6 : 1 })}>{busy.length > 0 && <Pulse size={8} />}<Text style={{ color: busy.length ? C.alert : C.sub, fontSize: 13.5, lineHeight: 22, fontWeight: '500' }}>{busy.length ? `شغلهم الحين (${busy.length})` : 'شغل الفريق'}</Text></Pressable></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} onScrollBeginDrag={moving} onScrollEndDrag={moving} contentContainerStyle={{ gap: 8, paddingHorizontal: 17 }}>{EMPLOYEES.map((e) => <Mate key={e.id} e={e} />)}</ScrollView>
        </Animated.View>
        {parked.length > 0 && <Animated.View {...fade} style={{ gap: 4 }}><Title>شفتها، وترجع لها</Title><View style={{ paddingHorizontal: 20 }}>{parked.map(({ e, m, kind, seen: l }) => <Row key={e.id} e={e} text={gist(m)} note={l!.at ? `أذكرك ${short(l!.at)}` : `${kind === 'card' ? 'يستأذنك' : 'يسألك'}، ${short(m.at)}`} bell={FILES ? () => setAsk({ e, id: m.id }) : undefined} drop={() => park(e.id, m, { off: true })} />)}</View></Animated.View>}
        {busy.length + news.length + old.length > 0 && <Animated.View {...slide} style={{ gap: 4 }}>
          <Title>آخر الأخبار</Title>
          <View style={{ paddingHorizontal: 20 }}>
            {news.map(({ e, m }) => <Row key={e.id} e={e} text={gist(m)} note={short(m.at)} done={() => markSeen(e.id)} />)}
            {busy.filter((e) => !news.some((n) => n.e === e)).map((e) => <Row key={e.id} e={e} hot text={doing(chats[e.id]) || e.role} note="يشتغل الحين" />)}
            {old.map(({ e, m }) => <Row key={e.id} e={e} text={gist(m)} note={short(m.at)} />)}
          </View>
        </Animated.View>}
      </ScrollView>
      <Nav now="home" />
      {mind && <Remind key={mind.e.id} e={mind.e} at={mind.seen!.at} bottom={Math.max(12, inset.bottom)} onClose={hush} onPick={(at) => { park(mind.e.id, mind.m, { at }); hush(); }} />}
    </View>
  );
}
