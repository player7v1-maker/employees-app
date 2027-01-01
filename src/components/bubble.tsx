import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { attached, DEMO, isCall, isSpoken, type Message } from '@/lib/api';
import { spell } from '@/lib/chart';
import { desk } from '@/lib/desk';
import { bare } from '@/lib/form';
import { flat } from '@/lib/rich';
import { useRight } from '@/lib/right';
import type { Employee } from '@/lib/employees';
import { C, WHO } from '@/lib/theme';
import { clock, day, length } from '@/lib/time';
import type { Next } from '@/lib/work';
import { Goes } from './ask';
import { ChartCard } from './chart';
import { FileCard } from './file';
import { FormCard } from './form';
import { Icon, type IconName } from './icon';
import { Far, Thumb } from './photo';
import { QuoteLine } from './quote';
import { Text } from './text';
import { Words } from './words';
import { Pulse } from './working';

function Dot({ i, id, go }: { i: number; id: Employee['id']; go: SharedValue<number> }) {
  const style = useAnimatedStyle(() => { const p = Math.sin((go.value * 2 - i * 0.3) * Math.PI); return { opacity: 0.35 + Math.max(0, p) * 0.65, transform: [{ translateY: -Math.max(0, p) * 4 }] }; });
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: WHO[id].b }, style]} />;
}

export function Typing({ e }: { e: Employee }) {
  const go = useSharedValue(0);
  useEffect(() => { go.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.linear }), -1); }, [go]);
  return (
    <Animated.View accessible accessibilityLabel={`${e.name} يكتب`} accessibilityLiveRegion="polite" entering={FadeIn.duration(200)}>
      <View style={{ alignSelf: 'flex-start', marginTop: 12, flexDirection: 'row', gap: 6, paddingHorizontal: 6, height: 30, alignItems: 'center' }}>{[0, 1, 2].map((i) => <Dot key={i} i={i} id={e.id} go={go} />)}</View>
    </Animated.View>
  );
}

const Act = ({ icon, name, say, go }: { icon: IconName; name?: string; say: string; go: () => void }) => <Pressable accessibilityRole="button" accessibilityLabel={say} onPress={go} hitSlop={10} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 26, opacity: pressed ? 0.6 : 1 })}><Icon name={icon} size={16} color={name ? C.text : C.sub} />{!!name && <Text style={{ color: C.text, fontSize: 13, lineHeight: 21, fontWeight: '500' }}>{name}</Text>}</Pressable>;

export function Bubble({ m, prev, next, e, live, waits, now, after, photos, retry, listen, reply, jump, above }: { above?: ReactNode; m: Message; prev?: Message; next?: Message; e: Employee; live?: boolean; waits?: boolean; now?: () => void; after?: Next; photos: Record<string, string>; retry?: () => void; listen?: () => void; reply?: () => void; jump?: () => void }) {
  const newDay = !prev || day(prev.at) !== day(m.at);
  const same = (o?: Message) => !!o && o.from === m.from && o.emp === m.emp && !isCall(o) && isSpoken(o) === isSpoken(m) && Math.abs(o.at - m.at) < 300;
  const first = newDay || !same(prev);
  const last = !same(next) || (!!next && day(next.at) !== day(m.at));
  const me = m.from === 'me';
  const canHear = !!listen && !me && m.call == null && !!m.text.trim();
  const all = attached(m), docs = all.filter((f) => f.name), pics = all.filter((f) => !f.name && (photos[f.id] || !DEMO));
  const words = bare(all.length && !docs.length && !pics.length ? m.text || 'صورة' : m.text), size = pics.length > 1 ? 108 : undefined;
  const ref = useRef<ComponentRef<typeof View>>(null);
  useRight(ref, () => [reply && ['رد عليها', reply], !!words && ['انسخ الكلام', () => desk?.copy(flat(words))], canHear && ['اسمعها بصوته', listen!]]);
  return (
    <View ref={ref} style={{ paddingTop: first ? (live ? 12 : me ? 26 : 12) : 8 }}>
      {live && !me && !!prev?.emp && prev.emp !== m.emp && <Text style={{ alignSelf: 'flex-start', color: C.sub, fontSize: 13, lineHeight: 21, fontWeight: '500', paddingHorizontal: 6, paddingBottom: 4 }}>{e.name}</Text>}
      {newDay && <Text style={{ textAlign: 'center', color: C.sub, fontSize: 13, lineHeight: 21, paddingBottom: 10 }}>{day(m.at)}</Text>}
      {above}
      {isCall(m) ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: C.line }} /><Icon name="phone" size={15} color={C.sub} /><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{`مكالمة ${length(m.call!)}، ${clock(m.at)}`}</Text><View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
        </View>
      ) : (
        <View accessible={(me || !listen) && !all.length && !m.charts && !m.form && !m.quote && !reply} accessibilityLabel={`${me ? 'أنت' : e.name}: ${[...docs.map((f) => f.name), pics.length > 0 && 'صورة', words, ...(m.charts ?? []).map(spell)].filter(Boolean).join('، ')}. ${clock(m.at)}`} style={{ alignItems: 'flex-start', gap: 7 }}>
          {m.quote && <QuoteLine q={m.quote} who={m.quote.mine ? 'كلامك' : e.name} onPress={jump} />}
          {pics.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{pics.map((f) => (photos[f.id] ? <Thumb key={f.id} uri={photos[f.id]} id={f.id} size={size} /> : <Far key={f.id} id={f.id} size={size} />))}</View>}
          {docs.map((f) => <FileCard key={f.id} name={f.name!} id={f.id} here={!!photos[f.id]} />)}
          {!!words && <View style={me ? { maxWidth: '86%', backgroundColor: C.solid, borderRadius: 23, borderCurve: 'continuous', paddingHorizontal: 17, paddingVertical: 8, ...(last && { borderBottomStartRadius: 9 }) } : { maxWidth: '92%', paddingHorizontal: 6 }}>
            <Words text={words} style={me ? { color: C.text, fontSize: 16.5, lineHeight: 29, fontWeight: '500' } : { color: C.soft, fontSize: 15, lineHeight: 27 }} />
          </View>}
          {m.charts?.map((c, i) => <ChartCard key={i} c={c} />)}
          {m.form && <FormCard f={m.form} id={m.id} e={e} />}
          {!!m.links && <Goes links={m.links} />}
          {m.status === 'failed' ? (
            <Pressable accessibilityRole="button" onPress={retry} hitSlop={14} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6 }}><Icon name="alert" size={17} color={C.alert} /><Text style={{ color: C.alert, fontSize: 13, lineHeight: 21, fontWeight: '500' }}>ما وصلت، اضغط للإعادة</Text></Pressable>
          ) : m.status === 'waiting' ? (
            <Pressable accessibilityRole="button" accessibilityHint="يعيد إرسالها الحين" onPress={retry} hitSlop={14} style={{ paddingHorizontal: 6 }}><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>تنرسل لحالها أول ما يرجع النت</Text></Pressable>
          ) : waits ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 6 }}>
            <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{now ? 'وصلته، وينتظر دوره' : 'يرد عليها الحين'}</Text>
            {}
            {now && <Pressable accessibilityRole="button" accessibilityLabel={`أرسلها لـ${e.name} الحين`} onPress={now} hitSlop={12} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 26, paddingHorizontal: 10, borderRadius: 13, borderCurve: 'continuous', backgroundColor: C.solid, opacity: pressed ? 0.6 : 1 })}><Icon name="up" size={13} color={WHO[e.id].b} bold /><Text style={{ color: WHO[e.id].b, fontSize: 13, lineHeight: 21, fontWeight: '600' }}>أرسل الحين</Text></Pressable>}
          </View>
          : (last || canHear || (reply && !me)) && <View style={{ paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            {}
            {last && <Text style={{ color: C.sub, fontSize: 12.5, lineHeight: 21, fontVariant: ['tabular-nums'] }}>{m.status === 'sending' ? 'ترسل…' : isSpoken(m) ? `بالمكالمة ${clock(m.at)}` : clock(m.at)}</Text>}
            {canHear && <Act icon="speaker" name={next ? undefined : 'اسمع'} say={`اسمع رد ${e.name} بصوته`} go={listen!} />}
            {reply && !me && <Act icon="reply" name={next ? undefined : 'رد'} say={`رد على كلام ${e.name}`} go={reply} />}
            {after?.tone === 'done' && <Text accessibilityLabel={`${e.name}: ${after.text}`} style={{ color: C.sub, fontSize: 12.5, lineHeight: 21 }}>{after.text}</Text>}
          </View>}
          {after && after.tone !== 'done' && <View accessible accessibilityLabel={`${e.name}: ${after.text}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 6 }}>{after.tone === 'work' && <Pulse size={7} color={WHO[e.id].b} />}<Text style={{ color: WHO[e.id].b, fontSize: 13, lineHeight: 21, fontWeight: '500' }}>{after.text}</Text></View>}
        </View>
      )}
    </View>
  );
}
