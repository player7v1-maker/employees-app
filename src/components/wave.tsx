import { memo, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';
import { blank, drawBars, GAP, piece, PIECE, SPEED, step, stepBars, tip, type Bars, type Tape } from '@/lib/tape';
import { C } from '@/lib/theme';

const Curve = Animated.createAnimatedComponent(Path);
const DOT = 8;

export const Wave = memo(function Wave({ wave, color, height = 30 }: { wave: SharedValue<number[]>; color: string; height?: number }) {
  const [width, setWidth] = useState(0);
  return <View accessible={false} onLayout={(x) => setWidth(Math.round(x.nativeEvent.layout.width))} style={{ height }}>{width > 0 && <Row key={width} wave={wave} color={color} width={width} height={height} />}</View>;
});
function Row({ wave, color, width, height }: { wave: SharedValue<number[]>; color: string; width: number; height: number }) {
  const s = useSharedValue<Bars>({ now: 0, env: 0, v: 0, top: 0.3, past: Array<number>(Math.ceil(width / GAP) + 1).fill(0) });
  useFrameCallback((f) => { const v = wave.value; s.value = stepBars(s.value, Math.min(0.05, (f.timeSincePreviousFrame ?? 16) / 1000), v[v.length - 1] ?? 0); });
  const d = useAnimatedProps(() => ({ d: drawBars(s.value, width, height) }));
  return <Svg width={width} height={height} accessible={false}><Curve animatedProps={d} stroke={color} strokeWidth={3} strokeLinecap="round" /></Svg>;
}

export const WaveLine = memo(function WaveLine({ wave, busy, lit, width, height }: { wave: SharedValue<number[]>; busy: boolean; lit: boolean; width: number; height: number }) {
  const still = useReducedMotion(), head = width * 0.8, mid = height / 2, high = mid - DOT, n = Math.ceil(head / PIECE) + 2;
  const tape = useSharedValue(blank(n, mid));
  useFrameCallback((f) => { const v = wave.value; tape.value = step(tape.value.paths.length === n ? tape.value : blank(n, mid), Math.min(0.05, (f.timeSincePreviousFrame ?? 16) / 1000), v[v.length - 1] ?? 0, mid, high, busy ? (still ? 0.08 : 0.22) : undefined); });
  const paper = useAnimatedStyle(() => ({ transform: [{ translateX: head - tape.value.now * SPEED }] })), dot = useAnimatedStyle(() => ({ transform: [{ translateY: tip(tape.value, mid, high) - DOT }] }));
  return (
    <View accessible={false} {...{ dir: 'ltr' }} style={{ width, height, overflow: 'hidden', direction: 'ltr' }}>
      <View style={{ position: 'absolute', top: mid, start: 0, width: head, height: 1, backgroundColor: C.grid }} />
      {width - head - 14 > 4 && <Svg width={width - head - 14} height={4} style={{ position: 'absolute', top: mid - 2, start: head + 14 }}><Line x1={2} x2={width - head - 14} y1={2} y2={2} stroke="#7B7486" strokeWidth={2.5} strokeDasharray="1 8" strokeLinecap="round" /></Svg>}
      <Animated.View style={[{ position: 'absolute', top: 0, start: 0, height }, paper]}>{Array.from({ length: n }, (_, i) => <Piece key={i} slot={i} n={n} tape={tape} height={height} />)}</Animated.View>
      <Animated.View style={[{ position: 'absolute', top: 0, start: head - DOT, width: DOT * 2, height: DOT * 2, borderRadius: DOT, borderWidth: 4, borderColor: lit ? '#A896FF' : '#7B7486', backgroundColor: C.onInk }, dot]} />
    </View>
  );
});

const PAD = 3;
function Piece({ slot, n, tape, height }: { slot: number; n: number; tape: SharedValue<Tape>; height: number }) {
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: piece(tape.value.i, slot, n) * PIECE - PAD }] })), line = useAnimatedProps(() => ({ d: tape.value.paths[slot] ?? '' }));
  return <Animated.View style={[{ position: 'absolute', top: 0, start: 0 }, place]}><Svg width={PIECE + PAD * 2} height={height} viewBox={`${-PAD} 0 ${PIECE + PAD * 2} ${height}`}><Curve animatedProps={line} fill="none" stroke={C.onInk} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /></Svg></Animated.View>;
}
