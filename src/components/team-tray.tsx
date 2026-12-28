import { Pressable, ScrollView } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { EMPLOYEES, type EmpId } from '@/lib/employees';
import { C } from '@/lib/theme';
import { Mark } from './mark';
import { buzz } from './tap';
import { Text } from './text';

export function TeamTray({ now, onPick }: { now: string; onPick: (id: EmpId) => void }) {
  return (
    <Animated.View entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(140)} style={{ marginHorizontal: 12, marginBottom: 12, backgroundColor: C.ink, borderRadius: 24, borderCurve: 'continuous', overflow: 'hidden' }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: 14, gap: 10 }}>
        {EMPLOYEES.filter((e) => e.id !== now).map((e) => (
          <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`حوّلني على ${e.name}`} onPress={() => { buzz(); onPick(e.id); }} style={({ pressed }) => ({ width: 66, alignItems: 'center', gap: 5, opacity: pressed ? 0.6 : 1 })}>
            <Mark id={e.id} size={54} round flip />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: C.onInk, fontSize: 13, lineHeight: 21 }}>{e.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Animated.View>
  );
}
