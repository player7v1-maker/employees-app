import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { Message } from '@/lib/api';
import { C } from '@/lib/theme';
import { clock } from '@/lib/time';
import { Icon } from './icon';
import { tock } from './tap';
import { Text } from './text';
import { Words } from './words';

const sub = { color: C.sub, fontSize: 13, lineHeight: 21, writingDirection: 'rtl', textAlign: 'right' } as const;

export function Did({ steps, name }: { steps: { t: string; at: number }[]; name: string }) {
  const [open, setOpen] = useState(false);
  if (!steps.length) return null;
  const n = steps.length, label = n === 1 ? 'سوّى خطوة وحدة' : n === 2 ? 'سوّى خطوتين' : n <= 10 ? `سوّى ${n} خطوات` : `سوّى ${n} خطوة`;
  return (
    <View style={{ paddingBottom: 4, paddingHorizontal: 6, alignItems: 'flex-start' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name} ${label}`} accessibilityState={{ expanded: open }} accessibilityHint={open ? 'يسكرها' : 'يعرض وش سوى'} hitSlop={10}
        onPress={() => { tock(); setOpen(!open); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 26, opacity: pressed ? 0.6 : 1 })}>
        <Icon name="check" size={14} color={C.sub} bold />
        <Text style={[sub, { fontWeight: '500' }]}>{label}</Text>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="down" size={15} color={C.sub} /></View>
      </Pressable>
      {open && <Animated.View entering={FadeIn.duration(180)} style={{ gap: 4, paddingTop: 6, paddingStart: 3, borderStartWidth: 1, borderColor: C.line, marginStart: 6 }}>
        {steps.map((s, i) => <View key={`${s.at}${i}`} style={{ flexDirection: 'row', gap: 10, paddingStart: 10 }}>
          <Text style={[sub, { flexShrink: 1 }]}>{s.t}</Text>
          <Text style={[sub, { color: C.mine, fontVariant: ['tabular-nums'] }]}>{clock(s.at)}</Text>
        </View>)}
      </Animated.View>}
    </View>
  );
}

export function Room({ m, name }: { m: Message; name: string }) {
  const [open, setOpen] = useState(false);
  const [head, ...rest] = m.text.split('\n'), summary = rest.join('\n').trim();
  return (
    <View style={{ paddingTop: 22, paddingBottom: 6 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${head}. ${name} بدأ غرفة جديدة وحفظ ملخص اللي قبلها`} accessibilityState={{ expanded: open }} accessibilityHint={open ? 'يسكر الملخص' : 'يفتح الملخص'} disabled={!summary}
        onPress={() => { tock(); setOpen(!open); }} hitSlop={8} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
        <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, fontWeight: '500' }}>{head}</Text>
        {!!summary && <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="down" size={14} color={C.sub} /></View>}
        <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
      </Pressable>
      {!open && <Text style={{ textAlign: 'center', color: C.mine, fontSize: 12.5, lineHeight: 20, paddingTop: 2 }}>{`${name} حفظ اللي سواه وبدأ من جديد · ${clock(m.at)}`}</Text>}
      {open && <Animated.View entering={FadeIn.duration(180)} style={{ marginTop: 10, borderRadius: 18, borderCurve: 'continuous', borderWidth: 1, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 12, gap: 4 }}>
        <Text style={[sub, { fontWeight: '600', color: C.soft }]}>{`ملخص ${name} للي قبل`}</Text>
        <Words text={summary} style={{ color: C.soft, fontSize: 14, lineHeight: 25 }} />
      </Animated.View>}
    </View>
  );
}
