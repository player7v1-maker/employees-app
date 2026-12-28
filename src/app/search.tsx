import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Text, TextInput } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CallBar } from '@/components/call-bar';
import { Mark } from '@/components/mark';
import { Nav, NAV } from '@/components/nav';
import { Icon } from '@/components/icon';
import { RoundButton } from '@/components/tap';
import { useCall } from '@/lib/call';
import { spell } from '@/lib/chart';
import { flat } from '@/lib/rich';
import { around, search, type Hit } from '@/lib/search';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { short } from '@/lib/time';

function Row({ hit: { e, m }, q }: { hit: Hit; q: string }) {
  const said = [m.name, m.text, ...(m.charts ?? []).map(spell)].filter(Boolean).join(' ');
  const [a, b, c] = around(flat(said), q);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${m.from === 'me' ? `أنت ل${e.name}` : e.name}: ${said}`} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: e.id, at: m.id } })}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingVertical: 11, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Mark id={e.id} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><Text style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '500' }}>{m.from === 'me' ? `أنت ل${e.name}` : e.name}</Text><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{short(m.at)}</Text></View>
        <Text numberOfLines={2} style={{ color: C.sub, fontSize: 14, lineHeight: 24, writingDirection: 'rtl', textAlign: 'right' }}>{a}<Text style={{ color: C.alert, fontWeight: '700' }}>{b}</Text>{c}</Text>
      </View>
    </Pressable>
  );
}

export default function Search() {
  const inset = useSafeAreaInsets();
  const { chats } = useStore(), { call } = useCall();
  const [text, setText] = useState(''), q = useDeferredValue(text.trim());
  const hits = useMemo(() => search(chats, q), [chats, q]);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <CallBar top={inset.top} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 10, paddingTop: (call.state === 'idle' ? inset.top : 0) + 8, paddingBottom: 8 }}>
        <RoundButton label="رجوع" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}><Icon name="back" size={24} color={C.text} /></RoundButton>
        <View style={{ flex: 1, height: 50, justifyContent: 'center', backgroundColor: C.card, borderRadius: 16, borderCurve: 'continuous', marginEnd: 4 }}>
          <TextInput autoFocus value={text} onChangeText={setText} placeholder="ابحث في كلامك مع الفريق" placeholderTextColor={C.sub} accessibilityLabel="ابحث في كلامك مع الفريق" selectionColor={C.red} returnKeyType="search" clearButtonMode="while-editing" autoCorrect={false}
            style={{ height: 50, color: C.text, fontSize: 15.5, paddingHorizontal: 18, textAlign: 'right', writingDirection: 'rtl' }} />
        </View>
      </View>
      <FlatList data={hits} keyExtractor={(h) => h.m.id} renderItem={({ item }) => <Row hit={item} q={q} />} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: inset.bottom + 20 + NAV }}
        ItemSeparatorComponent={() => <View style={{ height: 1, marginStart: 78, marginEnd: 20, backgroundColor: C.line }} />}
        ListEmptyComponent={<Text accessibilityLiveRegion="polite" style={{ color: C.sub, fontSize: 15, lineHeight: 26, textAlign: 'center', paddingTop: 60, paddingHorizontal: 40 }}>{q ? 'ما لقيت شي بهالكلام' : 'اكتب أي كلمة، وتطلع لك الرسالة اللي فيها. حتى اللي انقال في المكالمات.'}</Text>} />
      <Nav now="search" />
    </View>
  );
}
