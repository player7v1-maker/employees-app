import { memo, useId, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useFrameCallback, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { EmpId } from '@/lib/employees';
import { drawBars, drawPills, GAP, quiet, stepBars, stepPills, THICK, type Bars } from '@/lib/tape';
import { C, WHO } from '@/lib/theme';

const Curve = Animated.createAnimatedComponent(Path);

export const Wave = memo(function Wave({ wave, color, height = 30 }: { wave: SharedValue<number[]>; color: string; height?: number }) {
  const [width, setWidth] = useState(0);
  return <View accessible={false} onLayout={(x) => setWidth(Math.round(x.nativeEvent.layout.width))} style={{ height }}>{width > 0 && <Row key={width} wave={wave} color={color} width={width} height={height} />}</View>;
});
function Row({ wave, color, width, height }: { wave: SharedValue<number[]>; color: string; width: number; height: number }) {
  const s = useSharedValue<Bars>({ now: 0, env: 0, v: 0, top: 0.3, past: Array<number>(Math.ceil(width / GAP) + 1).fill(0) }), id = `n${useId().replace(/\W/g, '')}`;
  useFrameCallback((f) => { const v = wave.value; s.value = stepBars(s.value, Math.min(0.05, (f.timeSincePreviousFrame ?? 16) / 1000), v[v.length - 1] ?? 0); });
  const d = useAnimatedProps(() => ({ d: drawBars(s.value, width, height) }));
  return <Svg width={width} height={height} accessible={false}><Defs><LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={width} y2={0}><Stop offset="0" stopColor={color} stopOpacity={0.08} /><Stop offset="0.75" stopColor={color} stopOpacity={0.75} /><Stop offset="1" stopColor={color} /></LinearGradient></Defs><Curve animatedProps={d} stroke={`url(#${id})`} strokeWidth={THICK} strokeLinecap="round" /></Svg>;
}

export const Voice = memo(function Voice({ wave, id, busy, his, off, width = 46, height = 30, wide = 6 }: { wave: SharedValue<number[]>; id: EmpId; busy: boolean; his: boolean; off?: boolean; width?: number; height?: number; wide?: number }) {
  const still = useReducedMotion(), s = useSharedValue(quiet()), g = `v${useId().replace(/\W/g, '')}`, { b } = WHO[id];
  useFrameCallback((f) => { const v = wave.value; s.value = stepPills(s.value, Math.min(0.05, (f.timeSincePreviousFrame ?? 16) / 1000), off ? 0 : v[v.length - 1] ?? 0, busy); });
  const d = useAnimatedProps(() => ({ d: drawPills(s.value, width, height, wide, still) }));
  const [top, low] = off ? [C.dim, C.dim] : his || busy ? [b, b] : [C.mine, C.ink];
  return (
    <View accessible={false} {...{ dir: 'ltr' }} style={{ width, height, direction: 'ltr' }}>
      <Svg width={width} height={height}>
        <Defs><LinearGradient id={g} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={height}><Stop offset="0.1" stopColor={top} stopOpacity={his || busy ? 0.55 : 1} /><Stop offset="0.9" stopColor={low} /></LinearGradient></Defs>
        <Curve animatedProps={d} stroke={`url(#${g})`} strokeWidth={wide} strokeLinecap="round" />
        {}
        {!off && <Curve animatedProps={d} x={-wide * 0.19} y={-wide * 0.1} stroke="#FFFFFF" strokeOpacity={his || busy ? 0.42 : 0.2} strokeWidth={wide * 0.22} strokeLinecap="round" />}
      </Svg>
    </View>
  );
});
