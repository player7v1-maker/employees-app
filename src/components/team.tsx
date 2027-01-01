import { Link, router, type Href } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { gist, isCall } from '@/lib/api';
import { useCall } from '@/lib/call';
import { MS } from '@/lib/desk';
import { FULL } from '@modules/employee-call';
import { EMPLOYEES, type Employee } from '@/lib/employees';
import { pick } from '@/lib/photo';
import { add } from '@/lib/share';
import { about } from '@/lib/steps';
import { useDesk, useStore, visible } from '@/lib/store';
import { C, WHO } from '@/lib/theme';
import { short } from '@/lib/time';
import { More, Title } from './head';
import { Icon } from './icon';
import { Mark } from './mark';
import { one, slide } from './row';
import { buzz, RoundButton, Soft } from './tap';
import { Text } from './text';
import { Pulse } from './working';
import { goTo } from '@/lib/go';

export function useChat(e: Employee) {
  const { chats, seen, thinking, working, jobs, work } = useStore(), { need } = useDesk(), list = chats[e.id];
  const last = useMemo(() => visible(list).findLast((m) => !isCall(m) && !m.room), [list]), from = seen[e.id] ?? 0;
  const news = useMemo(() => (list ?? []).filter((m) => m.from === 'emp' && m.call == null && !m.quiet && m.at > from).length, [list, from]);
  const writes = thinking.includes(e.id), works = working(e.id), wants = need.some((x) => x.e.id === e.id);
  const job = works && !writes ? about(work(jobs(e.id)[0]?.id)) : '';
  const text = writes ? 'يكتب…' : works ? (one(job) || 'يشتغل الحين') : last ? `${last.from === 'me' ? 'أنت: ' : ''}${one(gist(last))}` : e.role;
  return { last, news, wants, works: works || writes, text };
}
export const Count = ({ n }: { n: number }) => <View style={{ height: 21, minWidth: 21, borderRadius: 11, paddingHorizontal: 6, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.onInk, fontSize: 11.5, lineHeight: 18, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{n > 99 ? '+99' : n}</Text></View>;
export const Waits = () => <View style={{ height: 21, borderRadius: 11, paddingHorizontal: 9, backgroundColor: C.turn, justifyContent: 'center' }}><Text style={{ color: C.onTurn, fontSize: 11.5, lineHeight: 18, fontWeight: '700' }}>ينتظرك</Text></View>;

let moved = 0;
export const moving = () => { moved = Date.now(); };
const slowTap = { onTapLost: (href: Href) => { setTimeout(() => { if (Date.now() - moved > 500) router.navigate(href); }, 60); } } as object;

function Open({ e, children }: { e: Employee; children: ReactNode }) {
  const { dial } = useCall(), { chats, markSeen } = useStore(), { news } = useDesk(), last = chats[e.id]?.findLast((m) => m.from === 'emp' && m.call == null);
  return (
    <Link href={`/chat/${e.id}`} asChild {...slowTap}>
      <Link.Trigger>{children}</Link.Trigger>
      <Link.Menu>
        <Link.MenuAction title="اتصل" icon="phone.fill" onPress={() => dial(e.id)} />
        <Link.MenuAction title="اكتب" icon="square.and.pencil" onPress={() => goTo({ pathname: '/chat/[id]', params: { id: e.id, write: '1' } })} />
        <Link.MenuAction title="صوّر وأرسل" icon="camera.fill" onPress={() => { pick(1, 'camera').then((p) => { if (!p.length) return; add(e.id, p); goTo({ pathname: '/chat/[id]', params: { id: e.id, write: '1' } }); }); }} />
        {last ? <Link.MenuAction title="اسمع آخر رد" icon="speaker.wave.2.fill" onPress={() => dial(e.id, last)} /> : null}
        {news.some((n) => n.e === e) ? <Link.MenuAction title="علّمها مقروءة" icon="checkmark" onPress={() => markSeen(e.id)} /> : null}
      </Link.Menu>
    </Link>
  );
}
const say = (e: Employee, c: ReturnType<typeof useChat>) => `محادثة ${e.name}، ${e.role}${c.works ? '، يشتغل الحين' : ''}${c.wants ? '، ينتظرك' : ''}${c.news ? `، ${c.news} جديدة` : ''}${c.last || c.works ? `: ${c.text}` : ''}`;

function Lines({ e, c, big }: { e: Employee; c: ReturnType<typeof useChat>; big?: boolean }) {
  const fresh = c.news > 0 || c.wants;
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text numberOfLines={1} style={{ flex: 1, color: C.text, fontSize: 16, lineHeight: 27, fontWeight: '700', textAlign: 'right' }}>{e.name}</Text>
        {!!c.last && <Text style={{ color: fresh ? C.text : C.sub, fontSize: 12.5, lineHeight: 21, fontWeight: fresh ? '500' : '400', fontVariant: ['tabular-nums'] }}>{short(c.last.at)}</Text>}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {c.works && <Pulse size={7} color={WHO[e.id].b} />}
        <Text numberOfLines={1} style={{ flex: 1, color: fresh || c.works ? C.text : C.sub, fontSize: 14, lineHeight: 23, fontWeight: fresh ? '500' : '400', writingDirection: 'rtl', textAlign: 'right' }}>{c.text}</Text>
        {c.wants ? <Waits /> : c.news > 0 ? <Count n={c.news} /> : null}
      </View>
    </View>
  );
}

export function Hero({ hello, say: wait }: { hello: string; say: string }) {
  const [e] = EMPLOYEES, c = useChat(e);
  return (
    <Open e={e}><Soft accessibilityLabel={say(e, c)} style={{ alignItems: 'center', paddingHorizontal: 24, marginTop: -26 }}>
      <Mark id={e.id} size={108} on={c.works} />
      <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: C.text, fontSize: 30, lineHeight: 48, fontWeight: '300', marginTop: 8, textAlign: 'center' }}>{hello}</Text>
      <Text style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '500', textAlign: 'center' }}>{wait}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, maxWidth: '100%', marginTop: 2 }}>
        {c.works && <Pulse size={7} color={WHO[e.id].b} />}
        <Text numberOfLines={1} style={{ flexShrink: 1, color: c.news > 0 ? C.text : C.sub, fontSize: 14, lineHeight: 24, writingDirection: 'rtl', textAlign: 'center' }}>{`${e.name}: ${c.text}`}</Text>
        {!!c.last && <Text style={{ color: C.sub, fontSize: 13, lineHeight: 24, fontVariant: ['tabular-nums'] }}>{short(c.last.at)}</Text>}
        {c.wants ? <Waits /> : c.news > 0 ? <Count n={c.news} /> : null}
      </View>
    </Soft></Open>
  );
}

export function Tell() {
  const [e] = EMPLOYEES, { a, b } = WHO[e.id], go = (more: object) => goTo({ pathname: '/chat/[id]', params: { id: e.id, ...more } });
  return (
    <View style={{ marginHorizontal: 16, padding: 1.5, borderRadius: 30, backgroundColor: a, backgroundImage: `linear-gradient(100deg, #F9B78E, ${b})` }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 28.5, backgroundColor: C.solid, paddingEnd: 6 }}>
        <Soft accessibilityLabel={`اكتب ل${e.name}`} onPress={() => { buzz(); go({ write: '1' }); }} containerStyle={{ flex: 1, minWidth: 0 }} style={{ height: 57, justifyContent: 'center', paddingStart: 22 }}><Text numberOfLines={1} style={{ color: C.sub, fontSize: 15, lineHeight: 26, textAlign: 'right' }}>{`قل ل${e.name} وش تبي`}</Text></Soft>
        {FULL && <RoundButton label={`تكلم مع ${e.name} وينكتب كلامك`} size={46} onPress={() => go({ mic: '1' })}><Icon name="mic" size={23} color={C.text} /></RoundButton>}
      </View>
    </View>
  );
}

export function Boss() {
  const [e] = EMPLOYEES, c = useChat(e);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, borderRadius: 30, borderCurve: 'continuous', backgroundColor: C.solid, boxShadow: '0 10px 30px -8px rgba(70,50,90,0.20)' }}>
      <View style={{ flex: 1, minWidth: 0 }}><Open e={e}><Soft accessibilityLabel={say(e, c)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingStart: 13, paddingEnd: 10 }}><Mark id={e.id} size={48} on={c.works} /><Lines e={e} c={c} big /></Soft></Open></View>
      <RoundButton label={`اكتب ل${e.name}`} size={46} color={C.wash} style={{ marginEnd: 11 }} onPress={() => goTo({ pathname: '/chat/[id]', params: { id: e.id, write: '1' } })}><Icon name="pen" size={21} color={C.text} /></RoundButton>
    </View>
  );
}

function Line({ e, top }: { e: Employee; top: boolean }) {
  const c = useChat(e);
  return (
    <View>
      {!top && <View style={{ height: 1, marginStart: 76, marginEnd: 14, backgroundColor: C.line }} />}
      <Open e={e}><Soft accessibilityLabel={say(e, c)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 70, paddingHorizontal: 14, paddingVertical: 8 }}><Mark id={e.id} size={50} on={c.works} /><Lines e={e} c={c} /></Soft></Open>
    </View>
  );
}

export function Team() {
  const { chats, working, markSeen } = useStore(), { need, news } = useDesk(), at = useMemo(() => Object.fromEntries(EMPLOYEES.map((e) => [e.id, visible(chats[e.id]).findLast((m) => !isCall(m))?.at ?? 0])), [chats]);
  const live = (e: Employee) => need.some((n) => n.e === e) || news.some((n) => n.e === e) || working(e.id), busy = EMPLOYEES.filter((e) => working(e.id)).length;
  const all = EMPLOYEES.slice(1).sort((a, b) => at[b.id] - at[a.id]), show = all.filter((e, i) => live(e) || (i < 4 && at[e.id])), rest = all.filter((e) => !show.includes(e));
  return (
    <View style={{ gap: 10 }}>
      <Title more={<>
        {news.length > 1 && <More plain label="شفتها كلها" onPress={() => { for (const n of news) markSeen(n.e.id); }} />}
        <More label={busy ? `شغلهم الحين (${busy})` : 'شغل الفريق'} say={busy ? `شغل الفريق، ${busy > 1 ? `${busy} يشتغلون` : 'واحد يشتغل'} الحين` : 'شغل الفريق'} onPress={() => goTo('/work')} />
      </>}>الرسائل</Title>
      <Animated.View {...slide} style={{ marginHorizontal: 16, borderRadius: 30, borderCurve: 'continuous', backgroundColor: C.card, overflow: 'hidden' }}>
        {show.map((e, i) => <Line key={e.id} e={e} top={!i} />)}
        {rest.length > 0 && <Animated.View {...slide} entering={FadeIn.duration(MS(200))} style={{ borderTopWidth: show.length ? 1 : 0, borderColor: C.line }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12 }}>{rest.map((e) => (
            <Open key={e.id} e={e}><Soft accessibilityLabel={`محادثة ${e.name}، ${e.role}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 48, borderRadius: 24, borderCurve: 'continuous', paddingHorizontal: 12, backgroundColor: C.wash }} containerStyle={{ flexGrow: 1 }}><Mark id={e.id} size={32} /><Text style={{ color: C.text, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>{e.name}</Text></Soft></Open>
          ))}</View>
        </Animated.View>}
      </Animated.View>
    </View>
  );
}
