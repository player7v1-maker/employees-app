import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import type { Employee } from '@/lib/employees';
import { C } from '@/lib/theme';
import { Icon, type IconName } from './icon';
import { buzz, RoundButton } from './tap';
import { Text, TextInput } from './text';
import { drafts, write } from '@/lib/share';

export function Control({ label, say, icon, on, disabled, onPress }: { label: string; say: string; icon: IconName; on?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={say} accessibilityState={{ selected: on, disabled }} disabled={disabled} onPress={() => { buzz(); onPress(); }}
      style={({ pressed }) => ({ flex: 1, height: 66, borderRadius: 33, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', gap: 3, backgroundColor: on ? C.onInk : undefined, opacity: disabled ? 0.4 : pressed ? 0.6 : 1 })}>
      <Icon name={icon} size={23} color={on ? C.ink : C.onInk} />
      <Text accessible={false} numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ color: on ? C.ink : C.onInk, fontSize: 12, lineHeight: 18 }}>{label}</Text>
    </Pressable>
  );
}

export function Typing({ e, onSend, onClose }: { e: Employee; onSend: (text: string) => void; onClose: () => void }) {

  const [text, change] = useState(() => drafts.get(e.id) ?? ''), was = useRef(e.id), setText = (v: string) => { change(v); write(e.id, v, v ? 700 : undefined); };
  useEffect(() => { if (was.current === e.id) return; if (text) { write(was.current, ''); write(e.id, text); } was.current = e.id; }, [e.id, text]);
  const submit = () => { const v = text.trim(); if (v) { onSend(v); setText(''); } };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 14, paddingBottom: 10 }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', backgroundColor: C.ink, borderRadius: 29, borderCurve: 'continuous', padding: 6 }}>
        <TextInput autoFocus value={text} onChangeText={setText} multiline rows={process.env.EXPO_OS === 'web' ? 1 : undefined} placeholder={`اكتب ل${e.name}، ويرد بصوته`} placeholderTextColor={C.dim} accessibilityLabel={`اكتب ل${e.name} وسط المكالمة`} selectionColor={C.red}
          style={{ flex: 1, minWidth: 0, minHeight: 46, maxHeight: 150, color: C.onInk, fontSize: 15.5, lineHeight: 25, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, textAlign: 'right', writingDirection: 'rtl' }} />
        <RoundButton label="سكّر الكتابة وارجع للكلام" size={46} onPress={onClose}><Icon name="mic" color={C.onInk} /></RoundButton>
      </View>
      <RoundButton label="إرسال" size={58} color={C.ink} disabled={!text.trim()} onPress={submit}><Icon name="up" size={24} color={C.onInk} /></RoundButton>
    </View>
  );
}
