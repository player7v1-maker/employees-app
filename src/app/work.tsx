import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sky } from '@/components/sky';
import { Head, Title } from '@/components/head';
import { Icon } from '@/components/icon';
import { Mark } from '@/components/mark';
import { one } from '@/components/row';
import { Text } from '@/components/text';
import { Steps } from '@/components/working';
import { EMPLOYEES, type Employee } from '@/lib/employees';
import { doing, useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { short } from '@/lib/time';
import { about } from '@/lib/steps';
import { goTo } from '@/lib/go';

export default function Work() {
  const inset = useSafeAreaInsets(), { chats, jobs, work, works, working } = useStore();
  const now = EMPLOYEES.filter((e) => working(e.id)).map((e) => {
    const big = jobs(e.id).map((j) => ({ ...j, work: work(j.id) })), mine = chats[e.id]?.findLast((m) => m.from === 'me' && !!work(m.id));
    return { e, list: big.length ? big : mine && !chats[e.id]!.some((m) => m.id === `re-${mine.id}`) ? [{ id: mine.id, at: mine.at, work: work(mine.id) }] : [] };
  });
  const done = Object.entries(works).flatMap(([id, w]) => {
    const e = EMPLOYEES.find((x) => x.id === w.emp), list = e && chats[e.id], reply = list?.find((m) => m.id === `re-${id}`), ask = list?.find((m) => m.id === id), at = reply?.at ?? (w.done && w.done - w.at >= 20 ? w.done : 0);
    return e && Date.now() / 1000 - at < 86_400 ? [{ e, id, at, chat: reply?.id, title: about(w, '') || (ask && (ask.text || ask.name)) || reply?.text || e.role }] : [];
  }).sort((a, b) => b.at - a.at).slice(0, 30);
  const open = (e: Employee, at?: string) => goTo({ pathname: '/chat/[id]', params: { id: e.id, ...(at && { at }) } });
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}><Sky />
      <Head title="شغل الفريق" />
      <ScrollView contentContainerStyle={{ paddingTop: 18, paddingBottom: inset.bottom + 24, gap: 26 }}>
        <View style={{ gap: 12 }}>
          <Title>{now.length > 1 ? 'يشتغلون الحين' : now.length ? 'يشتغل الحين' : 'ما فيه شغل ماشي الحين'}</Title>
          {!now.length && <Text style={{ color: C.sub, fontSize: 14, lineHeight: 24, paddingHorizontal: 20, textAlign: 'right' }}>أي طلب ترسله لواحد من الفريق تشوف خطواته هنا وهو يشتغل.</Text>}
          {now.map(({ e, list }) => (
            <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`${e.name} يشتغل الحين، افتح محادثته`} onPress={() => open(e)} style={({ pressed }) => ({ gap: 2, paddingHorizontal: 20, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Mark id={e.id} on /><View style={{ flex: 1, minWidth: 0 }}><Text style={{ color: C.text, fontSize: 16, lineHeight: 26, fontWeight: '700', textAlign: 'right' }}>{e.name}</Text><Text numberOfLines={2} style={{ color: C.sub, fontSize: 13, lineHeight: 21, writingDirection: 'rtl', textAlign: 'right' }}>{one(about(list[0]?.work, '') || (!jobs(e.id).length && doing(chats[e.id])) || e.role)}</Text></View>{!!list[0] && <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{`من ${short(list[0].at)}`}</Text>}</View>
              {(list.length > 1 || !!list[0]?.work?.steps?.length) && <Steps wide jobs={list} />}
            </Pressable>
          ))}
        </View>
        {done.length > 0 && <View style={{ gap: 4 }}>
          <Title>خلص آخر 24 ساعة</Title>
          {done.map(({ e, id, at, chat, title }, i) => (
            <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${e.name} خلص: ${title}`} onPress={() => open(e, chat)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, marginHorizontal: 20, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
              <Icon name="check" size={18} color={C.text} bold />
              <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '500', writingDirection: 'rtl', textAlign: 'right' }}>{one(title)}</Text><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{e.name}</Text></View>
              <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{short(at)}</Text>
            </Pressable>
          ))}
        </View>}
      </ScrollView>
    </View>
  );
}
