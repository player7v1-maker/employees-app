import { memo } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { BARS } from '@/lib/call';
import { C } from '@/lib/theme';

const Bar = memo(function Bar({ i, wave, color, height }: { i: number; wave: SharedValue<number[]>; color: string; height: number }) {
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: withTiming(Math.max(0.1, Math.min(1, wave.value[i] ?? 0)), { duration: 80 }) }] }));
  return <Animated.View style={[{ width: 3, height, borderRadius: 2, backgroundColor: color }, style]} />;
});

export const Wave = memo(function Wave({ wave, color, height = 30 }: { wave: SharedValue<number[]>; color: string; height?: number }) {
  return <View accessible={false} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height }}>{Array.from({ length: BARS }, (_, i) => <Bar key={i} i={i} wave={wave} color={color} height={height} />)}</View>;
});

const Curve = Animated.createAnimatedComponent(Path), Dot = Animated.createAnimatedComponent(Circle), Rest = Animated.createAnimatedComponent(Line);
const SPEED = 78, LONG = 62, SLOT = 0.05, STEP = LONG / 6;

export const WaveLine = memo(function WaveLine({ wave, busy, lit, width, height }: { wave: SharedValue<number[]>; busy: boolean; lit: boolean; width: number; height: number }) {
  const still = useReducedMotion(), head = width * 0.8, mid = height / 2, keep = Math.ceil(head / SPEED / SLOT) + 3;
  const tape = useSharedValue({ now: 0, at: 0, env: 0, past: Array<number>(keep).fill(0) });
  useFrameCallback((f) => {
    const s = tape.value, dt = Math.min(0.05, (f.timeSincePreviousFrame ?? 16) / 1000), v = wave.value;
    const want = busy ? (still ? 0.1 : 0.3) : Math.min(1, v[v.length - 1] ?? 0), env = s.env + (want - s.env) * (1 - Math.exp(-dt / (want > s.env ? 0.12 : 0.3))), now = s.now + dt;
    let { at, past } = s;
    if (now - at >= SLOT) { at += SLOT; past = [...past.slice(1), env]; }
    tape.value = { now, at, env, past };
  });
  const shape = useDerivedValue(() => {
    const { now, at, env, past } = tape.value, n = past.length, r = now - at;
    const y = (x: number) => {
      const age = Math.max(0, head - x) / SPEED;
      let amp = env;
      if (age < r) amp = env + (past[n - 1] - env) * (age / r);
      else { const b = (age - r) / SLOT, i = Math.min(n - 2, Math.floor(b)), k = Math.min(1, b - i); amp = past[n - 1 - i] + (past[n - 2 - i] - past[n - 1 - i]) * k; }
      return mid - amp * height * 0.4 * Math.sin(((now - age) * SPEED * Math.PI * 2) / LONG);
    };
    const slope = (x: number) => (y(x) - y(x - 1.5)) / 1.5;
    let x = head, d = `M${x.toFixed(1)} ${y(x).toFixed(2)}`, k = slope(x);
    while (x > 0) {
      const to = x - STEP, next = slope(to);
      d += `C${(x - STEP / 3).toFixed(1)} ${(y(x) - (k * STEP) / 3).toFixed(2)} ${(to + STEP / 3).toFixed(1)} ${(y(to) + (next * STEP) / 3).toFixed(2)} ${to.toFixed(1)} ${y(to).toFixed(2)}`;
      x = to; k = next;
    }
    return { d, y: y(head) };
  }, [width, height]);
  const line = useAnimatedProps(() => ({ d: shape.value.d })), dot = useAnimatedProps(() => ({ cy: shape.value.y })), rest = useAnimatedProps(() => ({ y1: shape.value.y, y2: shape.value.y }));
  return (
    <Svg width={width} height={height} accessible={false}>
      <Line x1={0} x2={width} y1={mid} y2={mid} stroke={C.grid} strokeWidth={1} />
      <Curve animatedProps={line} fill="none" stroke={C.onInk} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      <Rest animatedProps={rest} x1={head} x2={width} stroke="#6B6A66" strokeWidth={2.5} strokeDasharray="1 8" strokeLinecap="round" />
      <Dot animatedProps={dot} cx={head} r={6} fill={C.onInk} stroke={lit ? C.red : '#6B6A66'} strokeWidth={4} />
    </Svg>
  );
});
