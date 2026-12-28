import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CallBar } from '@/components/call-bar';
import { Nav, NAV } from '@/components/nav';
import { showFile, useFetch } from '@/components/file';
import { Icon } from '@/components/icon';
import { Far, Thumb } from '@/components/photo';
import { buzz, RoundButton } from '@/components/tap';
import { attached, DEMO, type Message } from '@/lib/api';
import { MORE } from '@modules/employee-call';
import { useCall } from '@/lib/call';
import { EMPLOYEES, type Employee } from '@/lib/employees';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { short } from '@/lib/time';

type Item = { e: Employee; m: Message };
type Line = { key: string; title?: string; images?: Item[]; file?: Item };

export default function Files() {
  const { emp } = useLocalSearchParams<{ emp?: string }>();
  const inset = useSafeAreaInsets(), { width } = useWindowDimensions();
  const { chats, photos } = useStore(), { call } = useCall();
  const [who, setWho] = useState(emp ?? '');
  const all = useMemo(() => EMPLOYEES.flatMap((e) => (chats[e.id] ?? []).flatMap((m) => attached(m).map((f) => ({ e, m: { ...m, photo: f.id, name: f.name } })))).sort((a, b) => b.m.at - a.m.at), [chats]);
  const team = EMPLOYEES.filter((e) => e.id === emp || all.some((x) => x.e.id === e.id));
  const lines = useMemo(() => {
    const mine = all.filter((x) => !who || x.e.id === who), files = mine.filter((x) => x.m.name), images = mine.filter((x) => !x.m.name), out: Line[] = [];
    if (files.length) out.push({ key: 'files', title: 'الملفات' }, ...files.map((file) => ({ key: file.m.photo!, file })));
    if (images.length) out.push({ key: 'images', title: 'الصور' });
    for (let i = 0; i < images.length; i += 3) out.push({ key: images[i].m.photo!, images: images.slice(i, i + 3) });
    return out;
  }, [all, who]);
  const size = Math.floor((width - 32 - 16) / 3);
  const go = ({ e, m }: Item) => router.push({ pathname: '/chat/[id]', params: { id: e.id, at: m.id } });
  const one = EMPLOYEES.find((e) => e.id === who);

  const { going, get } = useFetch();
  const row = ({ item: { title, images, file } }: { item: Line }) => {
    if (title) return <Text accessibilityRole="header" style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '700', textAlign: 'right', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 }}>{title}</Text>;
    if (images) return (
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 12 }}>
        {images.map((x) => (
          <View key={x.m.photo} style={{ width: size, gap: 4 }}>
            {photos[x.m.photo!] ? <Thumb uri={photos[x.m.photo!]} id={x.m.photo!} size={size} /> : !DEMO ? <Far id={x.m.photo!} size={size} />
              : <Pressable accessibilityRole="button" accessibilityLabel="صورة مو محفوظة على هذا الجوال، اضغط تروح لرسالتها" onPress={() => go(x)} style={{ width: size, height: size, borderRadius: 18, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}><Icon name="photo" color={C.sub} /></Pressable>}
            <Text numberOfLines={1} style={{ color: C.sub, fontSize: 12, lineHeight: 20, textAlign: 'center' }}>{who ? short(x.m.at) : `${x.e.name}، ${short(x.m.at)}`}</Text>
          </View>
        ))}
      </View>
    );
    const { e, m } = file!, here = !!photos[m.photo!];
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`ملف ${m.name} ل${e.name}`} accessibilityHint={here ? 'يفتح الملف' : MORE && !DEMO ? 'يجيبه من جهازك ويفتحه' : 'يروح لرسالته'} onPress={() => (here ? showFile(m.photo!) : MORE && !DEMO ? get(m.photo!, m.name!) : go(file!))}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 10, minHeight: 64, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ width: 46, height: 46, borderRadius: 14, borderCurve: 'continuous', backgroundColor: here ? C.ink : C.card, alignItems: 'center', justifyContent: 'center' }}><Icon name="doc" color={here ? C.onInk : C.sub} /></View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text numberOfLines={1} style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '500', textAlign: 'right' }}>{m.name}</Text>
          <Text numberOfLines={1} style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{`${e.name}، ${short(m.at)}${here ? '' : going === m.photo ? '، يوصل…' : MORE && !DEMO ? '، اضغط يوصلك' : '، مو محفوظ على هذا الجوال'}`}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <CallBar top={inset.top} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingTop: (call.state === 'idle' ? inset.top : 0) + 8, paddingBottom: 8 }}>
        <RoundButton label="رجوع" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}><Icon name="back" size={24} color={C.text} /></RoundButton>
        <Text accessibilityRole="header" style={{ color: C.text, fontSize: 20, lineHeight: 32, fontWeight: '700' }}>{one ? `أرشيف ${one.name}` : 'أرشيف الفريق'}</Text>
      </View>
      {team.length > 0 && <View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingVertical: 6 }}>
        {[undefined, ...team].map((e) => {
          const on = who === (e?.id ?? '');
          return (
            <Pressable key={e?.id ?? 'all'} accessibilityRole="button" accessibilityLabel={e ? `أرشيف ${e.name}` : 'أرشيف الفريق كله'} accessibilityState={{ selected: on }} onPress={() => { buzz(); setWho(e?.id ?? ''); }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 7, height: 44, borderRadius: 14, borderCurve: 'continuous', paddingHorizontal: 15, backgroundColor: on ? C.ink : C.card }}>
              {e && <Icon name={e.id} size={18} color={on ? C.onInk : C.text} />}
              <Text style={{ color: on ? C.onInk : C.text, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>{e?.name ?? 'الكل'}</Text>
            </Pressable>
          );
        })}
      </ScrollView></View>}
      <FlatList data={lines} keyExtractor={(x) => x.key} renderItem={row} contentContainerStyle={{ paddingBottom: inset.bottom + 20 + (emp ? 0 : NAV) }}
        ListEmptyComponent={<Text style={{ color: C.sub, fontSize: 15, lineHeight: 26, textAlign: 'center', paddingTop: 60, paddingHorizontal: 40 }}>{one ? `ما بينك وبين ${one.name} ملفات أو صور للحين.` : 'أي ملف أو صورة بينك وبين الفريق تلقاها هنا.'}</Text>} />
      {!emp && <Nav now="files" />}
    </View>
  );
}
