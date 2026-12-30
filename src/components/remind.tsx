import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { FILES } from '@modules/employee-call';
import type { Employee } from '@/lib/employees';
import { later, short, span, stepDown, stepUp } from '@/lib/time';
import { C } from '@/lib/theme';
import { Icon } from './icon';
import { buzz, RoundButton } from './tap';

const KEY = 'rgba(19,19,19,0.07)';

export function Remind({ e, at, bottom, onPick, onClose }: { e: Employee; at?: number; bottom: number; onPick: (at?: number) => void; onClose: () => void }) {
  const [mins, setMins] = useState(0);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => { if (mins) return; const t = setTimeout(() => close.current(), 9000); return () => clearTimeout(t); }, [e, mins]);
  if (!FILES) return null;
  return (
    <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOutDown.duration(180)} style={{ position: 'absolute', bottom, start: 14, end: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 22, borderCurve: 'continuous', paddingVertical: 12, gap: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.25)' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingStart: 18, paddingEnd: 10 }}>
        <Text accessibilityLiveRegion="polite" style={{ flex: 1, color: C.text, fontSize: 16, lineHeight: 26, fontWeight: '700', textAlign: 'right' }}>{at ? `بذكرك بطلب ${e.name} ${short(at)}` : `أذكرك بطلب ${e.name}؟`}</Text>
        <RoundButton label="اقفل التذكير" size={44} onPress={onClose}><Icon name="x" size={18} color={C.sub} /></RoundButton>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14 }}>
        {[...later(), ...(at ? [{ label: 'لا تذكرني', at: undefined }] : [])].map((x) => (
          <Pressable key={x.label} accessibilityRole="button" accessibilityLabel={x.at ? `ذكرني ${x.label}` : x.label} onPress={() => { buzz(); onPick(x.at); }} style={({ pressed }) => ({ flexGrow: 1, minHeight: 46, borderRadius: 14, borderCurve: 'continuous', paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: KEY, opacity: pressed ? 0.6 : 1 })}><Text style={{ color: C.text, fontSize: 14.5, lineHeight: 24, fontWeight: '500' }}>{x.label}</Text></Pressable>
        ))}
        <Pressable accessibilityRole="button" accessibilityLabel="اختر وقت ثاني" onPress={() => { buzz(); setMins((m) => (m ? 0 : 90)); }} style={({ pressed }) => ({ flexGrow: 1, minHeight: 46, borderRadius: 14, borderCurve: 'continuous', paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: mins ? '#CFCEC9' : KEY, opacity: pressed ? 0.6 : 1 })}><Text style={{ color: C.text, fontSize: 14.5, lineHeight: 24, fontWeight: '500' }}>وقت ثاني</Text></Pressable>
      </View>
      {mins ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 14 }}>
          <RoundButton label="قلل الوقت" size={46} onPress={() => setMins(stepDown)}><Icon name="minus" size={16} color={C.text} /></RoundButton>
          <Text accessibilityLiveRegion="polite" style={{ flex: 1, textAlign: 'center', color: C.text, fontSize: 16, lineHeight: 26, fontWeight: '700' }}>بعد {span(mins)}</Text>
          <RoundButton label="زيّد الوقت" size={46} onPress={() => setMins(stepUp)}><Icon name="plus" size={16} color={C.text} /></RoundButton>
          <Pressable accessibilityRole="button" accessibilityLabel={`ذكرني بعد ${span(mins)}`} onPress={() => { buzz(); onPick(Date.now() / 1000 + mins * 60); }} style={({ pressed }) => ({ minHeight: 46, borderRadius: 14, borderCurve: 'continuous', paddingHorizontal: 20, justifyContent: 'center', backgroundColor: C.red, opacity: pressed ? 0.6 : 1 })}><Text style={{ color: '#fff', fontSize: 15, lineHeight: 24, fontWeight: '700' }}>ذكرني</Text></Pressable>
        </View>
      ) : null}
    </Animated.View>
  );
}
