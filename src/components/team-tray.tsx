import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { EMPLOYEES, type EmpId } from '@/lib/employees';
import { C } from '@/lib/theme';
import { Icon } from './icon';
import { Mark } from './mark';
import { buzz } from './tap';
import { Text } from './text';

export function TeamTray({ now, onPick, manual }: { now: string; onPick: (id: EmpId) => void; manual?: { on: boolean; flip: () => void } }) {
  return (
    <Animated.View entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(140)} style={{ marginHorizontal: 14, marginBottom: 12, backgroundColor: C.card, borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden' }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: 14, gap: 10 }}>
        {manual && <Pressable accessibilityRole="button" accessibilityLabel={manual.on ? 'خلّه يرسل كلامي لحاله' : 'لا ترسل كلامي إلا بزر أرسل'} accessibilityState={{ selected: manual.on }} onPress={() => { buzz(); manual.flip(); }} style={({ pressed }) => ({ width: 66, alignItems: 'center', gap: 5, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: manual.on ? C.ink : C.wash }}><Icon name={manual.on ? 'finger' : 'wave'} size={24} color={manual.on ? C.onInk : C.text} /></View>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: C.text, fontSize: 13, lineHeight: 21 }}>{manual.on ? 'بالزر' : 'لحاله'}</Text>
        </Pressable>}
        {EMPLOYEES.filter((e) => e.id !== now).map((e) => (
          <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`حوّلني على ${e.name}`} onPress={() => { buzz(); onPick(e.id); }} style={({ pressed }) => ({ width: 66, alignItems: 'center', gap: 5, opacity: pressed ? 0.6 : 1 })}>
            <Mark id={e.id} size={54} />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: C.text, fontSize: 13, lineHeight: 21 }}>{e.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Animated.View>
  );
}
