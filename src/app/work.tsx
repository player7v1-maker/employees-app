import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CallBar } from '@/components/call-bar';
import { Icon } from '@/components/icon';
import { Mark } from '@/components/mark';
import { one } from '@/components/row';
import { RoundButton } from '@/components/tap';
import { Text } from '@/components/text';
import { Steps } from '@/components/working';
import { useCall } from '@/lib/call';
import { EMPLOYEES, type Employee } from '@/lib/employees';
import { doing, useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { short } from '@/lib/time';

const Title = ({ children }: { children: string }) => <Text accessibilityRole="header" style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '700', textAlign: 'right' }}>{children}</Text>;

export default function Work() {
  const inset = useSafeAreaInsets(), { chats, jobs, work, works, working } = useStore(), { call } = useCall();
  const now = EMPLOYEES.filter((e) => working(e.id)).map((e) => {
    const big = jobs(e.id).map((j) => ({ ...j, work: work(j.id) })), mine = chats[e.id]?.findLast((m) => m.from === 'me' && !!work(m.id));
    return { e, list: big.length ? big : mine && !chats[e.id]!.some((m) => m.id === `re-${mine.id}`) ? [{ id: mine.id, at: mine.at, work: work(mine.id) }] : [] };
  });
  const done = Object.entries(works).flatMap(([id, w]) => {
    const e = EMPLOYEES.find((x) => x.id === w.emp), list = e && chats[e.id], reply = list?.find((m) => m.id === `re-${id}`), ask = list?.find((m) => m.id === id);
    return e && reply && Date.now() / 1000 - reply.at < 86_400 ? [{ e, reply, title: w.title || (ask && (ask.text || ask.name)) || reply.text }] : [];
  }).sort((a, b) => b.reply.at - a.reply.at).slice(0, 30);
  const open = (e: Employee, at?: string) => router.push({ pathname: '/chat/[id]', params: { id: e.id, ...(at && { at }) } });
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <CallBar top={inset.top} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingTop: (call.state === 'idle' ? inset.top : 0) + 8, paddingBottom: 8, borderBottomWidth: 1, borderColor: C.line }}>
        <RoundButton label="رجوع" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}><Icon name="back" size={24} color={C.text} /></RoundButton>
        <Text accessibilityRole="header" style={{ color: C.text, fontSize: 20, lineHeight: 32, fontWeight: '700' }}>شغل الفريق</Text>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: inset.bottom + 24, gap: 26 }}>
        <View style={{ gap: 14 }}>
          <Title>{now.length ? 'يشتغلون الحين' : 'ما فيه شغل ماشي الحين'}</Title>
          {now.map(({ e, list }) => (
            <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`${e.name} يشتغل الحين، افتح محادثته`} onPress={() => open(e)} style={({ pressed }) => ({ gap: 2, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Mark id={e.id} on /><View style={{ flex: 1, minWidth: 0 }}><Text style={{ color: C.text, fontSize: 16, lineHeight: 26, fontWeight: '700', textAlign: 'right' }}>{e.name}</Text><Text numberOfLines={2} style={{ color: C.sub, fontSize: 13.5, lineHeight: 22, writingDirection: 'rtl', textAlign: 'right' }}>{one(list[0]?.work?.title || doing(chats[e.id]) || e.role)}</Text></View>{!!list[0] && <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{`من ${short(list[0].at)}`}</Text>}</View>
              {list.length > 0 && <Steps wide jobs={list} />}
            </Pressable>
          ))}
        </View>
        {done.length > 0 && <View>
          <Title>خلص آخر يوم</Title>
          {done.map(({ e, reply, title }) => (
            <Pressable key={reply.id} accessibilityRole="button" accessibilityLabel={`${e.name} خلص: ${title}`} onPress={() => open(e, reply.id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
              <Icon name="check" size={18} color={C.text} bold />
              <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ color: C.text, fontSize: 14.5, lineHeight: 24, fontWeight: '500', writingDirection: 'rtl', textAlign: 'right' }}>{one(title)}</Text><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{e.name}</Text></View>
              <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{short(reply.at)}</Text>
            </Pressable>
          ))}
        </View>}
      </ScrollView>
    </View>
  );
}
