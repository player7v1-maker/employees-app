import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NONE } from '@/components/form';
import { Icon } from '@/components/icon';
import { buzz, RoundButton } from '@/components/tap';
import { Text, TextInput } from '@/components/text';
import { answer, ready } from '@/lib/form';
import { employee } from '@/lib/employees';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';

export default function Fill() {
  const { emp, id } = useLocalSearchParams<{ emp: string; id: string }>(), inset = useSafeAreaInsets(), { chats, fill, setFill, send } = useStore();
  const e = employee(emp), f = e && chats[e.id]?.find((m) => m.id === id)?.form, x = fill(id), boxes = useRef<(TextInputInstance | null)[]>([]);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!e || !f) return <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top + 8, paddingHorizontal: 10 }}><RoundButton label="رجوع" onPress={close}><Icon name="back" size={24} color={C.text} /></RoundButton></View>;
  const go = ready(f, x), left = f.rows.length - x.sent.length;
  const write = (i: number, text: string) => setFill(id, { ...x, text: { ...x.text, [i]: text } });
  const done = () => { if (!go.length) return; buzz(); send(e.id, answer(f, x, go)); setFill(id, { ...x, sent: [...x.sent, ...go] }); close(); };
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingTop: inset.top + 6, paddingBottom: 8, borderBottomWidth: 1, borderColor: C.line }}>
        <RoundButton label="رجوع، واللي كتبته محفوظ" onPress={close}><Icon name="back" size={24} color={C.text} /></RoundButton>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" numberOfLines={1} style={{ color: C.text, fontSize: 19, lineHeight: 30, fontWeight: '700', textAlign: 'right' }}>{f.title}</Text>
          <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{`${e.name}، ${left ? `باقي ${left} من ${f.rows.length}` : 'كملت كلها'}`}</Text>
        </View>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ padding: 14, gap: 10 }}>
        {f.rows.map((r, i) => { const sent = x.sent.includes(i), text = x.text[i] ?? ''; return (
          <View key={i} style={{ backgroundColor: C.card, borderRadius: 20, borderCurve: 'continuous', padding: 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: C.text, fontSize: 16, lineHeight: 26, fontWeight: '700', textAlign: 'right' }}>{r.top}</Text>
                <Text style={{ color: r.sub ? C.sub : C.alert, fontSize: 13.5, lineHeight: 22, textAlign: 'right' }}>{r.sub ?? NONE}</Text>
              </View>
              {sent ? <Icon name="check" size={20} color={C.text} bold /> : r.sub ? <Pressable accessibilityRole="button" accessibilityLabel={`صح، ${r.top}: ${r.sub}`} accessibilityState={{ selected: text === 'صح' }} hitSlop={6} onPress={() => { buzz(); write(i, text === 'صح' ? '' : 'صح'); }} style={{ minWidth: 62, height: 44, borderRadius: 14, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: text === 'صح' ? C.ink : C.line }}><Text style={{ color: text === 'صح' ? C.onInk : C.text, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>صح</Text></Pressable> : null}
            </View>
            {sent ? <Text style={{ color: C.text, fontSize: 15, lineHeight: 26, textAlign: 'right' }}>{text}</Text>
              : <TextInput ref={(b) => { boxes.current[i] = b; }} value={text} onChangeText={(t) => write(i, t)} maxLength={140} placeholder="وش هذا؟" placeholderTextColor={C.sub} accessibilityLabel={`وش هذا؟ ${r.top}`} selectionColor={C.red} returnKeyType="next" submitBehavior="submit"
                onSubmitEditing={() => { for (let n = i + 1; n < f.rows.length; n++) if (boxes.current[n]) return boxes.current[n]!.focus(); boxes.current[i]?.blur(); }}
                style={{ minHeight: 48, borderRadius: 14, backgroundColor: C.bg, paddingHorizontal: 14, paddingVertical: 10, color: C.text, fontSize: 15, textAlign: 'right', writingDirection: 'rtl' }} />}
          </View>
        ); })}
      </ScrollView>
      {left > 0 && <View style={{ paddingHorizontal: 14, paddingTop: 8, paddingBottom: Math.max(inset.bottom, 12) }}>
        <Pressable accessibilityRole="button" accessibilityLabel={go.length ? `أرسل ${go.length} ل${e.name}` : 'أرسل'} accessibilityState={{ disabled: !go.length }} disabled={!go.length} onPress={done} style={({ pressed }) => ({ minHeight: 54, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: C.red, opacity: !go.length ? 0.4 : pressed ? 0.7 : 1 })}><Text style={{ color: C.onRed, fontSize: 16, lineHeight: 26, fontWeight: '700' }}>{go.length ? `أرسل ${go.length} من ${left}` : 'اكتب وش هي وأرسلها'}</Text></Pressable>
      </View>}
    </KeyboardAvoidingView>
  );
}
