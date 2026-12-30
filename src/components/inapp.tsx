import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { employee, type EmpId } from '@/lib/employees';
import { DESK, MS } from '@/lib/desk';
import { C } from '@/lib/theme';
import { Mark } from './mark';
import { buzz } from './tap';
import { Text } from './text';

type Note = { emp: EmpId; text: string; n: number };
let now: Note | undefined, timer: ReturnType<typeof setTimeout>, count = 0;
const hears = new Set<() => void>(), set = (x?: Note) => { now = x; hears.forEach((f) => f()); };
export const inApp = (emp: EmpId, text: string) => { clearTimeout(timer); set({ emp, text, n: ++count }); timer = setTimeout(() => set(), 4500); };

export function InApp() {
  const [, draw] = useState(0), top = useSafeAreaInsets().top;
  useEffect(() => { const f = () => draw((x) => x + 1); hears.add(f); return () => { hears.delete(f); }; }, []);
  const e = now && employee(now.emp);
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: top + 6, start: 12, end: 12, zIndex: 50, alignItems: 'center' }}>
      {!!now && !!e && <Animated.View key={now.n} entering={FadeInUp.duration(MS(260))} exiting={FadeOutUp.duration(MS(180))} style={{ width: DESK ? undefined : '100%', maxWidth: 460 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`رسالة من ${e.name}: ${now.text}`} onPress={() => { buzz(); const to = `/chat/${e.id}`; clearTimeout(timer); set(); router.navigate(to as '/chat/[id]'); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 22, borderCurve: 'continuous', backgroundColor: C.card, borderWidth: 1, borderColor: C.line, boxShadow: '0 8px 26px rgba(0,0,0,0.16)' }}>
          <Mark id={e.id} size={40} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ color: C.text, fontSize: 15, lineHeight: 22, fontWeight: '700', writingDirection: 'rtl', textAlign: 'right' }}>{e.name}</Text>
            <Text numberOfLines={2} style={{ color: C.text, fontSize: 14, lineHeight: 21, writingDirection: 'rtl', textAlign: 'right' }}>{now.text}</Text>
          </View>
        </Pressable>
      </Animated.View>}
    </View>
  );
}
