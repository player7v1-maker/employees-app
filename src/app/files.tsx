import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { Sky } from '@/components/sky';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Head, Title } from '@/components/head';
import { Nav, useNav } from '@/components/nav';
import { showFile, useFetch } from '@/components/file';
import { Icon } from '@/components/icon';
import { Mark } from '@/components/mark';
import { Far, Thumb } from '@/components/photo';
import { tock } from '@/components/tap';
import { attached, DEMO, type Message } from '@/lib/api';
import { MORE } from '@modules/employee-call';
import { EMPLOYEES, type Employee } from '@/lib/employees';
import { useStore } from '@/lib/store';
import { HERE, useRoom } from '@/lib/desk';
import { C } from '@/lib/theme';
import { short } from '@/lib/time';
import { goTo } from '@/lib/go';

type Item = { e: Employee; m: Message };
type Line = { key: string; title?: string; images?: Item[]; file?: Item };

export default function Files() {
  const { emp } = useLocalSearchParams<{ emp?: string }>();
  const inset = useSafeAreaInsets(), nav = useNav(), { width } = useRoom();
  const { chats, photos } = useStore();
  const [who, setWho] = useState(emp ?? ''); useEffect(() => setWho(emp ?? ''), [emp]);
  const all = useMemo(() => EMPLOYEES.flatMap((e) => (chats[e.id] ?? []).flatMap((m) => attached(m).map((f) => ({ e, m: { ...m, photo: f.id, name: f.name } })))).sort((a, b) => b.m.at - a.m.at), [chats]);
  const team = EMPLOYEES.filter((e) => e.id === emp || all.some((x) => x.e.id === e.id));
  const lines = useMemo(() => {
    const mine = all.filter((x) => !who || x.e.id === who), files = mine.filter((x) => x.m.name), images = mine.filter((x) => !x.m.name), out: Line[] = [];
    if (files.length) out.push({ key: 'files', title: 'الملفات' }, ...files.map((file) => ({ key: `${file.m.id} ${file.m.photo}`, file })));
    if (images.length) out.push({ key: 'images', title: 'الصور' });
    for (let i = 0; i < images.length; i += 3) out.push({ key: `${images[i].m.id} ${images[i].m.photo}`, images: images.slice(i, i + 3) });
    return out;
  }, [all, who]);
  const size = Math.floor((width - 40 - 16) / 3);
  const go = ({ e, m }: Item) => goTo({ pathname: '/chat/[id]', params: { id: e.id, at: m.id } });
  const one = EMPLOYEES.find((e) => e.id === who);

  const { going, get } = useFetch();
  const row = ({ item: { title, images, file } }: { item: Line }) => {
    if (title) return <View style={{ paddingTop: 18, paddingBottom: 8 }}><Title>{title}</Title></View>;
    if (images) return (
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 12 }}>
        {images.map((x) => (
          <View key={`${x.m.id} ${x.m.photo}`} style={{ width: size, gap: 4 }}>
            {photos[x.m.photo!] ? <Thumb uri={photos[x.m.photo!]} id={x.m.photo!} size={size} /> : !DEMO ? <Far id={x.m.photo!} size={size} />
              : <Pressable accessibilityRole="button" accessibilityLabel={`صورة مو محفوظة على هذا ${HERE}، اضغط تروح لرسالتها`} onPress={() => go(x)} style={({ pressed }) => ({ width: size, height: size, borderRadius: 16, borderCurve: 'continuous', backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><Icon name="photo" color={C.sub} /></Pressable>}
            <Text numberOfLines={2} style={{ color: C.sub, fontSize: 12, lineHeight: 20, textAlign: 'center' }}>{who ? short(x.m.at) : `${x.e.name}، ${short(x.m.at)}`}</Text>
          </View>
        ))}
      </View>
    );
    const { e, m } = file!, here = !!photos[m.photo!];
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`ملف ${m.name} ل${e.name}`} accessibilityHint={here ? 'يفتح الملف' : MORE && !DEMO ? 'يجيبه من جهازك ويفتحه' : 'يروح لرسالته'} onPress={() => (here ? showFile(m.photo!) : MORE && !DEMO ? get(m.photo!, m.name!) : go(file!))}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10, minHeight: 64, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ width: 46, height: 46, borderRadius: 24, borderCurve: 'continuous', backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}><Icon name="doc" color={here ? C.text : C.sub} /></View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text numberOfLines={2} ellipsizeMode="middle" style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '500', textAlign: 'right' }}>{m.name}</Text>
          <Text numberOfLines={2} style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{`${e.name}، ${short(m.at)}${here ? '' : going === m.photo ? '، يوصل…' : MORE && !DEMO ? '، اضغط يوصلك' : '، مو محفوظ على هذا ' + HERE}`}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}><Sky />
      <Head title={one ? `أرشيف ${one.name}` : 'أرشيف الفريق'} />
      {team.length > 0 && <View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 }}>
        {[undefined, ...team].map((e) => {
          const on = who === (e?.id ?? '');
          return (
            <Pressable key={e?.id ?? 'all'} accessibilityRole="button" accessibilityLabel={e ? `أرشيف ${e.name}` : 'أرشيف الفريق كله'} accessibilityState={{ selected: on }} onPress={() => { tock(); setWho(e?.id ?? ''); }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, borderRadius: 24, borderCurve: 'continuous', paddingHorizontal: 16, backgroundColor: on ? C.ink : C.card, opacity: pressed && !on ? 0.6 : 1 })}>
              {e && <Mark id={e.id} size={26} />}
              <Text style={{ color: on ? C.onInk : C.text, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>{e?.name ?? 'الكل'}</Text>
            </Pressable>
          );
        })}
      </ScrollView></View>}
      <FlatList key={who} data={lines} keyExtractor={(x) => x.key} renderItem={row} contentContainerStyle={{ paddingBottom: inset.bottom + 20 + (emp ? 0 : nav) }}
        ListEmptyComponent={<Text style={{ color: C.sub, fontSize: 15, lineHeight: 26, textAlign: 'center', paddingTop: 60, paddingHorizontal: 40 }}>{one ? `ما بينك وبين ${one.name} ملفات أو صور للحين.` : 'أي ملف أو صورة بينك وبين الفريق تلقاها هنا.'}</Text>} />
      {!emp && <Nav now="files" />}
    </View>
  );
}
