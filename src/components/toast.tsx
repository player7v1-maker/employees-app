import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { DESK, MS } from '@/lib/desk';
import { C } from '@/lib/theme';
import { Icon } from './icon';
import { buzz, Soft } from './tap';
import { Text } from './text';

type Say = { text: string; back?: () => void };
let now: Say | undefined, timer: ReturnType<typeof setTimeout>;
const hears = new Set<() => void>(), set = (x?: Say) => { now = x; hears.forEach((f) => f()); };
export const toast = (text: string, back?: () => void) => { clearTimeout(timer); set({ text, back }); timer = setTimeout(() => set(), back ? 7000 : 2600); };

export function Toast({ bottom }: { bottom: number }) {
  const [, draw] = useState(0); useEffect(() => { const f = () => draw((x) => x + 1); hears.add(f); return () => { hears.delete(f); }; }, []);
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', bottom, start: 14, end: 14, zIndex: 15, alignItems: 'center' }}>
      {!!now && <Animated.View key="toast" entering={FadeInDown.duration(MS(260))} exiting={FadeOutDown.duration(MS(180))} style={{ width: DESK ? undefined : '100%', maxWidth: 460, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 11, paddingStart: 17, paddingEnd: now.back ? 6 : 20, paddingVertical: 5, borderRadius: 19, borderCurve: 'continuous', backgroundColor: C.ink, borderWidth: 1, borderColor: '#444442', boxShadow: '0 8px 26px rgba(0,0,0,0.22)' }}>
        <Icon name="check" size={18} color={C.onInk} bold />
        <Text accessibilityLiveRegion="polite" numberOfLines={1} style={{ flex: DESK ? undefined : 1, flexShrink: 1, color: C.onInk, fontSize: 14.5, lineHeight: 24, fontWeight: '500', writingDirection: 'rtl', textAlign: 'right' }}>{now.text}</Text>
        {!!now.back && <Soft accessibilityLabel="تراجع" onPress={() => { buzz(); clearTimeout(timer); const f = now?.back; set(); f?.(); }} style={{ minHeight: 42, justifyContent: 'center', borderRadius: 14, borderCurve: 'continuous', paddingHorizontal: 16, backgroundColor: C.key }}><Text style={{ color: C.onInk, fontSize: 14, lineHeight: 23, fontWeight: '700' }}>تراجع</Text></Soft>}
      </Animated.View>}
    </View>
  );
}
