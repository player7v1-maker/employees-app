import { bare } from '@/lib/form';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp, LinearTransition } from 'react-native-reanimated';
import { DESK, MS } from '@/lib/desk';
import type { Employee } from '@/lib/employees';
import { flat } from '@/lib/rich';
import { C, WHO } from '@/lib/theme';
import { Icon } from './icon';
import { Mark } from './mark';
import { RoundButton, Soft } from './tap';
import { Text } from './text';
import { goTo } from '@/lib/go';

export const one = (s: string) => flat(bare(s)).replace(/\s+/g, ' ');
export const slide = DESK ? {} : { layout: LinearTransition.springify().damping(30).stiffness(240) };
export const enter = { ...slide, entering: DESK ? undefined : FadeInDown.duration(260), exiting: FadeOutUp.duration(MS(180)) };

export function Row({ e, text, note, hot, done, drop, bell }: { e: Employee; text: string; note: string; hot?: boolean; done?: () => void; drop?: () => void; bell?: () => void }) {
  return (
    <Animated.View {...enter} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Soft accessibilityLabel={`${e.name}: ${text}، ${note}`} onPress={() => goTo(`/chat/${e.id}`)} containerStyle={{ flex: 1, minWidth: 0 }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, paddingVertical: 7 }}>
        <Mark id={e.id} on={hot} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><Text numberOfLines={1} style={{ flex: 1, color: C.text, fontSize: 15.5, lineHeight: 26, fontWeight: '700', textAlign: 'right' }}>{e.name}</Text><Text numberOfLines={1} style={{ color: hot ? WHO[e.id].b : C.sub, fontSize: 12.5, lineHeight: 21, fontVariant: ['tabular-nums'] }}>{note}</Text></View>
          <Text numberOfLines={done || drop ? 2 : 1} style={{ color: done || drop ? C.text : C.sub, fontSize: 14, lineHeight: 23, fontWeight: done ? '500' : '400', writingDirection: 'rtl', textAlign: 'right' }}>{one(text)}</Text>
        </View>
      </Soft>
      {bell && <RoundButton label={`ذكرني بطلب ${e.name}`} onPress={bell}><Icon name="bell" size={21} color={C.text} /></RoundButton>}
      {drop && <RoundButton label={`شيل طلب ${e.name} من الرئيسية`} onPress={drop} style={{ marginEnd: -10 }}><Icon name="x" size={19} color={C.sub} /></RoundButton>}
      {done && <RoundButton label={`شفت رد ${e.name}`} onPress={done} style={{ marginEnd: -10 }}><Icon name="check" size={21} color={C.text} /></RoundButton>}
    </Animated.View>
  );
}
