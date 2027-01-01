import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Sky } from '@/components/sky';
import { Text, TextInput } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Head } from '@/components/head';
import { Icon } from '@/components/icon';
import { Mark } from '@/components/mark';
import { Nav, useNav } from '@/components/nav';
import { flat } from '@/lib/rich';
import { around, search, whole, type Hit } from '@/lib/search';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { short } from '@/lib/time';
import { goTo } from '@/lib/go';

function Row({ hit: { e, m }, q }: { hit: Hit; q: string }) {
  const said = whole(m);
  const [a, b, c] = around(flat(said), q);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${m.from === 'me' ? `أنت ل${e.name}` : e.name}: ${said}`} onPress={() => goTo({ pathname: '/chat/[id]', params: { id: e.id, at: m.id } })}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingVertical: 11, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Mark id={e.id} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><Text numberOfLines={1} style={{ flexShrink: 1, color: C.text, fontSize: 15.5, lineHeight: 26, fontWeight: '700' }}>{m.from === 'me' ? `أنت ل${e.name}` : e.name}</Text><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{short(m.at)}</Text></View>
        <Text numberOfLines={2} style={{ color: C.sub, fontSize: 14, lineHeight: 24, writingDirection: 'rtl', textAlign: 'right' }}>{a}<Text style={{ color: C.text, backgroundColor: C.mark, fontWeight: '700' }}>{b}</Text>{c}</Text>
      </View>
    </Pressable>
  );
}

export default function Search() {
  const inset = useSafeAreaInsets(), nav = useNav();
  const { chats } = useStore();
  const [text, setText] = useState(''), q = useDeferredValue(text.trim());
  const hits = useMemo(() => search(chats, q), [chats, q]);
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}><Sky />
      <Head>
        <View style={{ flex: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center', paddingStart: 15, backgroundColor: C.card, borderRadius: 27, borderCurve: 'continuous' }}>
          <Icon name="search" size={19} color={C.sub} />
          <TextInput autoFocus value={text} onChangeText={setText} placeholder="ابحث في كلامك مع الفريق" placeholderTextColor={C.sub} accessibilityLabel="ابحث في كلامك مع الفريق" selectionColor={C.live} returnKeyType="search" clearButtonMode="while-editing" autoCorrect={false}
            style={{ flex: 1, minWidth: 0, minHeight: 50, paddingVertical: 0, color: C.text, fontSize: 15.5, paddingHorizontal: 11, textAlign: 'right', writingDirection: 'rtl' }} />
        </View>
      </Head>
      <FlatList data={hits} keyExtractor={(h) => h.m.id} renderItem={({ item }) => <Row hit={item} q={q} />} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: inset.bottom + 20 + nav }}
        ItemSeparatorComponent={() => <View style={{ height: 1, marginStart: 78, marginEnd: 20, backgroundColor: C.line }} />}
        ListFooterComponent={hits.length >= 80 ? <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'center', paddingVertical: 16, paddingHorizontal: 40 }}>هذي أحدث 80 رسالة. زد كلمة عشان تضيّق البحث.</Text> : undefined}
        ListEmptyComponent={<Text accessibilityLiveRegion="polite" style={{ color: C.sub, fontSize: 15, lineHeight: 26, textAlign: 'center', paddingTop: 60, paddingHorizontal: 40 }}>{q ? 'ما لقيت شي بهالكلام' : 'اكتب أي كلمة، وتطلع لك الرسالة اللي فيها. حتى اللي انقال في المكالمات.'}</Text>} />
      <Nav now="search" />
    </View>
  );
}
