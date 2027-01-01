import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Sky } from '@/components/sky';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mark } from '@/components/mark';
import { FileCard } from '@/components/file';
import { Icon } from '@/components/icon';
import { buzz, RoundButton } from '@/components/tap';
import { EMPLOYEES, type Employee } from '@/lib/employees';
import { flat } from '@/lib/rich';
import { discard, give, shared } from '@/lib/share';
import { useRoom } from '@/lib/desk';
import { C } from '@/lib/theme';

function Who({ e, width, onPress }: { e: Employee; width: number; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`أرسلها ل${e.name}`} onPress={() => { buzz(); onPress(); }} style={({ pressed }) => ({ width, alignItems: 'center', gap: 3, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ marginBottom: 5 }}><Mark id={e.id} size={66} /></View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: C.text, fontSize: 15, lineHeight: 24, fontWeight: '500' }}>{e.name}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: C.sub, fontSize: 12.5, lineHeight: 20 }}>{e.role}</Text>
    </Pressable>
  );
}

export default function Share() {
  const [what] = useState(shared), inset = useSafeAreaInsets(), { width } = useRoom();
  if (!what) return <Redirect href="/" />;
  const tile = Math.floor((Math.min(width, 520) - 40 - 12 * 2) / 3);
  const close = () => { discard(); return router.canGoBack() ? router.back() : router.replace('/'); };
  const go = (e: Employee) => { give(e.id); router.dismissAll(); router.push({ pathname: '/chat/[id]', params: { id: e.id, write: '1' } }); };
  return (
    <View style={{ flex: 1, backgroundColor: C.page, paddingTop: inset.top + 8 }}><Sky />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12 }}>
        <Text accessibilityRole="header" style={{ flex: 1, color: C.text, fontSize: 24, lineHeight: 40, fontWeight: '700', textAlign: 'right' }}>لمين ترسلها؟</Text>
        <RoundButton label="إلغاء" color={C.card} onPress={close}><Icon name="x" size={20} color={C.text} /></RoundButton>
      </View>
      <ScrollView bounces={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: inset.bottom + 20, gap: 24 }}>
        <View style={{ backgroundColor: C.card, borderRadius: 28, borderCurve: 'continuous', padding: 14, gap: 12, alignItems: 'flex-start' }}>
          {what.file && !what.more?.length && (what.file.name ? <FileCard name={what.file.name} /> : <Image source={what.file.uri} contentFit="contain" contentPosition="right" style={{ width: '100%', height: 180, borderRadius: 14 }} />)}
          {!!what.more?.length && [what.file!, ...what.more].map((f) => (f.name ? <FileCard key={f.id} name={f.name} /> : <Image key={f.id} source={f.uri} contentFit="cover" style={{ width: 96, height: 96, borderRadius: 14 }} />))}
          {!!what.text && <Text numberOfLines={4} style={{ color: C.text, fontSize: 15, lineHeight: 26, writingDirection: 'rtl', textAlign: 'right' }}>{flat(what.text)}</Text>}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>{EMPLOYEES.map((e) => <Who key={e.id} e={e} width={tile} onPress={() => go(e)} />)}</View>
      </ScrollView>
    </View>
  );
}
