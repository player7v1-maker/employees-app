import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, View } from 'react-native';
import { Sky } from '@/components/sky';
import { Text, TextInput } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { buzz } from '@/components/tap';
import { decision, editing, LIMIT, now, write } from '@/lib/letters';
import { Alert } from '@/lib/alert';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';

export default function Edit() {
  const inset = useSafeAreaInsets(), { send, chats } = useStore(), [at] = useState(editing.at), [text, setText] = useState(at ? now(at.e, at.l) : ''), [before] = useState(text);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!at) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  const { e, m, l, all } = at, one = all.length === 1, empty = !text.trim();
  const done = () => { if (empty) return; buzz(); write(e, l, text); if (one && (Date.now() / 1000 - m.at > 86_400 || chats[e.id]?.some((x) => !x.card && x.ask === m.ask && x.status !== 'failed')))  { Alert.alert('ما انرسلت', 'هذي البطاقة انقفلت: جاوبت عليها من جهاز ثاني، أو انتهى وقتها.'); return close(); } if (one) send(e.id, decision(e, all), { ask: m.ask }); close(); };
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.page }}><Sky />
      <View style={{ flex: 1, paddingTop: inset.top + 8, paddingHorizontal: 16, paddingBottom: Math.max(inset.bottom, 12), gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="إلغاء التعديل" hitSlop={10} onPress={() => { write(e, l, before); close(); }} style={{ minWidth: 72, minHeight: 44, justifyContent: 'center' }}><Text style={{ color: C.sub, fontSize: 15.5, lineHeight: 26 }}>إلغاء</Text></Pressable>
          <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, textAlign: 'center', color: C.text, fontSize: 18, lineHeight: 30, fontWeight: '700' }}>{`رسالة ${l.name}`}</Text>
          <View style={{ minWidth: 72 }} />
        </View>
        <TextInput autoFocus multiline accessibilityLabel={`نص رسالة ${l.name}`} value={text} maxLength={LIMIT} onChangeText={(x) => { setText(x); write(e, l, x); }} selectionColor={C.live}
          style={{ flex: 1, backgroundColor: C.card, borderRadius: 28, padding: 16, color: C.text, fontSize: 16.5, lineHeight: 30, textAlign: 'right', textAlignVertical: 'top', writingDirection: 'rtl' }} />
        <Pressable accessibilityRole="button" accessibilityLabel={one ? `أرسل النص المعدل ل${l.name}` : 'تم التعديل'} accessibilityState={{ disabled: empty }} onPress={done} style={({ pressed }) => ({ minHeight: 54, borderRadius: 27, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: empty ? C.line : C.ink, opacity: pressed && !empty ? 0.7 : 1 })}><Text style={{ color: empty ? C.soft : C.onInk, fontSize: 16, lineHeight: 26, fontWeight: '700' }}>{one ? 'إرسال' : 'تم'}</Text></Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
