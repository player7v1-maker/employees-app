import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NONE } from '@/components/form';
import { goBack, Head } from '@/components/head';
import { Icon } from '@/components/icon';
import { buzz } from '@/components/tap';
import { Text, TextInput } from '@/components/text';
import { answer, ready } from '@/lib/form';
import { employee } from '@/lib/employees';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';

export default function Fill() {
  const { emp, id } = useLocalSearchParams<{ emp: string; id: string }>(), inset = useSafeAreaInsets(), { chats, fill, setFill, send } = useStore();
  const e = employee(emp), f = e && chats[e.id]?.find((m) => m.id === id)?.form, x = fill(id), boxes = useRef<(TextInputInstance | null)[]>([]);
  const [up, setUp] = useState(false);
  useEffect(() => { const a = Keyboard.addListener('keyboardWillShow', () => setUp(true)), b = Keyboard.addListener('keyboardWillHide', () => setUp(false)); return () => { a.remove(); b.remove(); }; }, []);
  if (!e || !f) return <View style={{ flex: 1, backgroundColor: C.bg }}><Head title="القائمة" /><Text style={{ color: C.sub, fontSize: 15, lineHeight: 26, textAlign: 'center', paddingTop: 60, paddingHorizontal: 40 }}>ما لقيت هالقائمة. ارجع للمحادثة وافتحها منها.</Text></View>;
  const go = ready(f, x), left = f.rows.length - x.sent.length;
  const write = (i: number, text: string) => setFill(id, { ...x, text: { ...x.text, [i]: text } });
  const done = () => { if (!go.length) return; buzz(); send(e.id, answer(f, x, go)); setFill(id, { ...x, sent: [...x.sent, ...go] }); goBack(); };
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.bg }}>
      <Head back="رجوع، واللي كتبته محفوظ" title={f.title} sub={`${e.name}، ${left ? `باقي ${left} من ${f.rows.length}` : 'كملت كلها'}`} />
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ padding: 14, paddingBottom: left ? 14 : inset.bottom + 20, gap: 10 }}>
        {f.rows.map((r, i) => { const sent = x.sent.includes(i), text = x.text[i] ?? ''; return (
          <View key={i} style={{ backgroundColor: C.card, borderRadius: 20, borderCurve: 'continuous', padding: 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: C.text, fontSize: 16, lineHeight: 26, fontWeight: '700', textAlign: 'right' }}>{r.top}</Text>
                <Text style={{ color: r.sub ? C.sub : C.alert, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{r.sub ?? NONE}</Text>
              </View>
              {sent ? <Icon name="check" size={20} color={C.text} bold /> : r.sub ? <Pressable accessibilityRole="button" accessibilityLabel={`صح، ${r.top}: ${r.sub}`} accessibilityState={{ selected: text === 'صح' }} hitSlop={6} onPress={() => { buzz(); write(i, text === 'صح' ? '' : 'صح'); }} style={({ pressed }) => ({ minWidth: 62, minHeight: 44, borderRadius: 14, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: text === 'صح' ? C.ink : C.line, opacity: pressed ? 0.6 : 1 })}><Text style={{ color: text === 'صح' ? C.onInk : C.text, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>صح</Text></Pressable> : null}
            </View>
            {sent ? <Text style={{ color: C.text, fontSize: 15, lineHeight: 26, textAlign: 'right' }}>{text}</Text>
              : <TextInput ref={(b) => { boxes.current[i] = b; }} value={text} onChangeText={(t) => write(i, t)} maxLength={140} placeholder="وش هذا؟" placeholderTextColor={C.sub} accessibilityLabel={`وش هذا؟ ${r.top}`} selectionColor={C.red} returnKeyType="next" submitBehavior="submit"
                onSubmitEditing={() => { for (let n = i + 1; n < f.rows.length; n++) if (boxes.current[n]) return boxes.current[n]!.focus(); boxes.current[i]?.blur(); }}
                style={{ minHeight: 48, borderRadius: 14, borderCurve: 'continuous', backgroundColor: C.bg, paddingHorizontal: 14, paddingVertical: 0, color: C.text, fontSize: 15, textAlign: 'right', writingDirection: 'rtl' }} />}
          </View>
        ); })}
      </ScrollView>
      {left > 0 && <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: up ? 10 : Math.max(inset.bottom, 12), borderTopWidth: 1, borderColor: C.line }}>
        <Pressable accessibilityRole="button" accessibilityLabel={go.length ? `أرسل ${go.length} ل${e.name}` : 'أرسل'} accessibilityState={{ disabled: !go.length }} disabled={!go.length} onPress={done} style={({ pressed }) => ({ minHeight: 54, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: go.length ? C.red : C.line, opacity: pressed ? 0.7 : 1 })}><Text style={{ color: go.length ? C.onRed : C.soft, fontSize: 16, lineHeight: 26, fontWeight: '700' }}>{go.length ? `أرسل ${go.length} من ${left}` : 'اكتب وش هي وأرسلها'}</Text></Pressable>
      </View>}
    </KeyboardAvoidingView>
  );
}
