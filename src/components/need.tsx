import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';
import { gist } from '@/lib/api';
import { DESK, MS, useLayout } from '@/lib/desk';
import type { Employee } from '@/lib/employees';
import { flat } from '@/lib/rich';
import { useDesk, useStore, type Item } from '@/lib/store';
import { C, WHO } from '@/lib/theme';
import { short } from '@/lib/time';
import { Answer, Choices, Goes, Permit, Picks, simple } from './ask';
import { ChartCard } from './chart';
import { FormCard } from './form';
import { Icon } from './icon';
import { Card, Mark } from './mark';
import { buzz, yay } from './tap';
import { Text } from './text';
import { toast } from './toast';
import { goTo } from '@/lib/go';

export function Need({ e, kind, m, onDone, foot }: Item & { e: Employee; onDone: () => void; foot?: ReactNode }) {
  const { send } = useStore(), { wide } = useLayout();
  const long = kind === 'ask' && (m.text.length > 280 || m.text.split('\n').length > 7);
  const rich = !long && !!m.picks && !simple(m);
  const say = (x: string) => { yay(); send(e.id, x); toast(`راح ردك ل${e.name}`); };
  const chat = (more: object) => goTo({ pathname: '/chat/[id]', params: { id: e.id, ...more } });
  return (
    <Animated.View entering={DESK ? undefined : FadeInDown.duration(260)} exiting={FadeOutUp.duration(MS(200))}>
      <Card style={{ paddingTop: 14, paddingHorizontal: 0, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingEnd: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${e.name} ينتظرك: ${m.text || gist(m)}`} onPress={() => chat({})} style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 62, paddingStart: 16, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}>
            <Mark id={e.id} size={58} />
            <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 3 }}>
              <View style={{ maxWidth: '100%', height: 29, borderRadius: 15, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: C.turn }}><Text numberOfLines={1} style={{ color: C.onTurn, fontSize: 13.5, lineHeight: 22, fontWeight: '500' }}>{`${e.name} ${kind === 'card' ? 'يستأذنك' : 'يسألك'}`}</Text></View>
              <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, paddingHorizontal: 4 }}>{short(m.at)}</Text>
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`شفت طلب ${e.name}، نزّله تحت`} onPress={() => { buzz(); onDone(); }} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><Text style={{ color: C.sub, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>بعدين</Text></Pressable>
        </View>
        <View style={{ paddingHorizontal: 18, gap: 14 }}>
          {kind === 'card' ? <Permit key={m.id} e={e} m={m} /> : <>
            {(!!m.text || (!m.form && !m.charts)) && <Text numberOfLines={long ? 5 : undefined} style={{ color: C.text, fontSize: long || m.text.length > 90 ? 16 : 19, lineHeight: long || m.text.length > 90 ? 28 : 31, fontWeight: '400', writingDirection: 'rtl', textAlign: 'right' }}>{flat(m.text || gist(m))}</Text>}
            {m.charts?.map((c, i) => <View key={i} style={{ marginHorizontal: -18 }}><ChartCard c={c} /></View>)}
            {m.form && <View style={{ marginHorizontal: -18 }}><FormCard f={m.form} id={m.id} e={e} /></View>}
            {!!m.links && <Goes links={m.links} />}
            {rich && <Choices picks={m.picks!} many={m.many} who={e.name} onPick={say} />}
            <View style={{ gap: 14, ...(wide && { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }) }}>
            {!rich && !long && !m.form && <Picks picks={m.picks ?? ['تمام', 'لا']} say={(x) => `جاوب ${e.name}: ${x}`} onPick={say} />}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: rich || long || wide ? 0 : -6 }}>
              {long && <Answer main label="شوفه كامل" onPress={() => chat({})} />}
              <Answer label="اكتب له" say={`اكتب جوابك ل${e.name}`} onPress={() => chat({ write: '1' })} />
            </View></View>
          </>}
        </View>
        {foot}
      </Card>
    </Animated.View>
  );
}

export function useFront() {
  const { chats } = useStore(), { need } = useDesk(), [front, setFront] = useState<string>(), top = need.find((n) => n.e.id === front) ?? need[0], rest = need.filter((n) => n !== top);
  if (top && top.e.id !== front) setFront(top.e.id);

  const lost = need.find((n) => chats[n.e.id]?.some((m) => m.status === 'failed' && !!m.ask && m.ask === n.m.ask))?.e.id;
  useEffect(() => { if (lost) setFront(lost); }, [lost]);
  return { top, rest, setFront };
}

export function Wants({ top, rest, show, onDone }: { top: Item & { e: Employee }; rest: (Item & { e: Employee })[]; show: (id: string) => void; onDone: () => void }) {
  return <Need key={top.m.id} e={top.e} kind={top.kind} m={top.m} onDone={onDone} foot={rest.length > 0 && <Next rest={rest} show={show} />} />;
}
const Next = ({ rest, show }: { rest: (Item & { e: Employee })[]; show: (id: string) => void }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4, marginHorizontal: 18, paddingTop: 12, borderTopWidth: 1, borderColor: C.line }}>
    <Text style={{ color: C.sub, fontSize: 13.5, lineHeight: 22, paddingEnd: 2 }}>بعده</Text>
    {rest.map((n) => <Pressable key={n.m.id} accessibilityRole="button" accessibilityLabel={`اعرض طلب ${n.e.name}`} onPress={() => show(n.e.id)} style={({ pressed }) => ({ minHeight: 44, borderRadius: 24, borderCurve: 'continuous', paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: C.wash, opacity: pressed ? 0.6 : 1 })}><Mark id={n.e.id} size={26} /><Text style={{ color: C.text, fontSize: 13.5, lineHeight: 22, fontWeight: '500' }}>{n.e.name}</Text></Pressable>)}
  </View>
);
