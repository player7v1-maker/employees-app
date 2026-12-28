import { router } from 'expo-router';
import { bare } from '@/lib/form';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp, LinearTransition } from 'react-native-reanimated';
import type { Employee } from '@/lib/employees';
import { flat } from '@/lib/rich';
import { C } from '@/lib/theme';
import { Icon } from './icon';
import { Mark } from './mark';
import { RoundButton } from './tap';
import { Text } from './text';

export const one = (s: string) => flat(bare(s)).replace(/\s+/g, ' ');
export const slide = { layout: LinearTransition.springify().damping(30).stiffness(240) };
export const enter = { ...slide, entering: FadeInDown.duration(260), exiting: FadeOutUp.duration(180) };

export function Row({ e, text, note, hot, done, drop, bell }: { e: Employee; text: string; note: string; hot?: boolean; done?: () => void; drop?: () => void; bell?: () => void }) {
  return (
    <Animated.View {...enter} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${e.name}: ${text}، ${note}`} onPress={() => router.push(`/chat/${e.id}`)} style={({ pressed }) => ({ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingVertical: 6, opacity: pressed ? 0.6 : 1 })}>
        <Mark id={e.id} on={hot} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={done || drop ? 2 : 1} style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: done ? '600' : '500', writingDirection: 'rtl', textAlign: 'right' }}>{one(text)}</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}><Text numberOfLines={1} style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{e.name}</Text>{(done || drop || hot) && <Text numberOfLines={1} style={{ flexShrink: 1, color: hot ? C.alert : C.sub, fontSize: 13, lineHeight: 21, fontWeight: hot ? '500' : '400' }}>{`· ${note}`}</Text>}</View>
        </View>
        {!done && !drop && !hot && <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{note}</Text>}
      </Pressable>
      {bell && <RoundButton label={`ذكرني بطلب ${e.name}`} onPress={bell}><Icon name="bell" size={21} color={C.text} /></RoundButton>}
      {drop && <RoundButton label={`شيل طلب ${e.name} من الرئيسية`} onPress={drop} style={{ marginEnd: -10 }}><Icon name="x" size={19} color={C.sub} /></RoundButton>}
      {done && <RoundButton label={`شفت رد ${e.name}`} onPress={done} style={{ marginEnd: -10 }}><Icon name="check" size={22} color={C.text} /></RoundButton>}
    </Animated.View>
  );
}
