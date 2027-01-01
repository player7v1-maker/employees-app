import { useEffect, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { about, type Work } from '@/lib/steps';
import { C } from '@/lib/theme';
import { Icon } from './icon';
import { Text } from './text';

export function Pulse({ size = 9, color = C.live }: { size?: number; color?: string }) {
  const go = useSharedValue(0);
  useEffect(() => { go.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad) }), -1); }, [go]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - go.value), transform: [{ scale: 1 + go.value * 1.5 }] }));
  const dot = { width: size, height: size, borderRadius: size / 2, backgroundColor: color };
  return <View style={{ width: size, height: size }}><Animated.View style={[dot, { position: 'absolute' }, ring]} /><View style={dot} /></View>;
}

export type Doing = { id: string; work?: Work; at: number };

export function Steps({ jobs, wants, done, wide, color = C.live }: { color?: string; jobs: Doing[]; wants?: string; done?: boolean; wide?: boolean }) {
  const tail = useRef<React.ComponentRef<typeof ScrollView>>(null), now = jobs[0], steps = now?.work?.steps ?? [], was = done ? steps : steps.slice(0, -1), step = done ? undefined : steps.at(-1);
  if (done && was.length < 2) return null;
  const line = { flexDirection: 'row', alignItems: 'flex-start', gap: 10 } as const, sub = { flexShrink: 1, color: C.sub, fontSize: 13.5, lineHeight: 23, writingDirection: 'rtl', textAlign: 'right' } as const;
  const head = { flexShrink: 1, color, fontSize: 14.5, lineHeight: 24, fontWeight: '600', writingDirection: 'rtl', textAlign: 'right' } as const;
  return (
    <Animated.View entering={FadeIn.duration(240)} exiting={FadeOut.duration(160)} style={{ alignSelf: 'flex-start', width: wide ? '100%' : '86%', gap: 5, borderRadius: 24, borderCurve: 'continuous', backgroundColor: C.card, paddingHorizontal: 16, paddingVertical: 12, marginTop: 10 }}>
      {!!now?.work?.by && (!!step || !!done) && <Text numberOfLines={2} style={sub}>{about(now.work, '')}</Text>}
      {(() => {
        const rows = was.map((s, i) => <View key={`${s.at}${i}`} accessible accessibilityLabel={`سوى: ${s.t}`} style={line}><View style={{ height: 23, width: 12, justifyContent: 'center' }}><Icon name="check" size={14} color={C.sub} bold /></View><Text style={sub}>{s.t}</Text></View>);

        return was.length > 5
          ? <ScrollView ref={tail} nestedScrollEnabled bounces={false} onContentSizeChange={() => tail.current?.scrollToEnd({ animated: false })} style={{ maxHeight: 4.5 * 28 - 5, flexGrow: 0 }} contentContainerStyle={{ gap: 5 }}>{rows}</ScrollView>
          : rows;
      })()}
      {!done && !!now && <View accessible accessibilityLiveRegion="polite" style={line}><View style={{ height: 24, width: 12, justifyContent: 'center', alignItems: 'center' }}><Pulse size={8} color={color} /></View><Text style={head}>{step?.t ?? (about(now.work, 'يشتغل الحين على') || 'يشتغل الحين')}</Text></View>}
      {!done && jobs.slice(1).map((j, i) => <Text key={j.id} style={[sub, { paddingStart: 22 }]}>{`${i ? 'ثم' : 'بعده'}: ${about(j.work, '') || 'طلب ثاني'}`}</Text>)}
      {!!wants && <Text style={head}>{`يحتاج منك: ${wants}`}</Text>}
    </Animated.View>
  );
}
