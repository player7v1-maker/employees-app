import { memo, useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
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
const N = 13, EACH = 3, STEP_MS = 70;

export const WaveLine = memo(function WaveLine({ wave, busy, lit, width, height }: { wave: SharedValue<number[]>; busy: boolean; lit: boolean; width: number; height: number }) {
  const still = useReducedMotion();
  const pts = useSharedValue<number[]>(Array(N).fill(0)), t = useSharedValue(1), sum = useSharedValue({ n: 0, peak: 0, up: 1 }), sweep = useSharedValue(0), calm = useSharedValue(busy ? 1 : 0);
  useEffect(() => { calm.value = withTiming(busy ? 1 : 0, { duration: 260 }); }, [busy, calm]);
  useEffect(() => { if (busy && !still) { sweep.value = 0; sweep.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.linear }), -1); } }, [busy, still, sweep]);
  useAnimatedReaction(() => wave.value, (v, was) => {
    if (v === was) return;
    const x = Math.min(1, v[v.length - 1] ?? 0), s = sum.value, peak = Math.max(s.peak, x);
    if (s.n + 1 < EACH) { sum.value = { ...s, n: s.n + 1, peak }; return; }
    pts.value = [...pts.value.slice(1), peak * s.up];
    sum.value = { n: 0, peak: 0, up: -s.up };
    t.value = 0; t.value = withTiming(1, { duration: EACH * STEP_MS, easing: Easing.linear });
  });
  const head = width * 0.78, mid = height / 2, gap = head / (N - 2);
  const shape = useDerivedValue(() => {
    const k = calm.value, at = (x: number, v: number) => mid - (v * (1 - k) * 0.44 + Math.sin(x * 0.042 - sweep.value * Math.PI * 2) * k * 0.13 * Math.min(1, x / 60)) * height;
    const f = t.value, p = pts.value;
    let d = '', px = 0, py = 0;
    for (let j = 0; j < N - 1; j++) {
      const x = head + (1 - f) * gap - (N - 1 - j) * gap, y = at(x, p[j]);
      if (!j) d = `M${x.toFixed(1)} ${y.toFixed(1)}`; else { const m = ((px + x) / 2).toFixed(1); d += `C${m} ${py.toFixed(1)} ${m} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; }
      px = x; py = y;
    }
    const e = f * f * (3 - 2 * f), y = at(head, p[N - 2] + (p[N - 1] - p[N - 2]) * e), m = ((px + head) / 2).toFixed(1);
    return { d: `${d}C${m} ${py.toFixed(1)} ${m} ${y.toFixed(1)} ${head.toFixed(1)} ${y.toFixed(1)}`, y };
  }, [width, height]);
  const line = useAnimatedProps(() => ({ d: shape.value.d })), dot = useAnimatedProps(() => ({ cy: shape.value.y })), rest = useAnimatedProps(() => ({ y1: shape.value.y, y2: shape.value.y }));
  return (
    <Svg width={width} height={height} accessible={false}>
      {[0.2, 0.5, 0.8].map((y) => <Line key={y} x1={0} x2={width} y1={height * y} y2={height * y} stroke={C.grid} strokeWidth={1} />)}
      <Curve animatedProps={line} fill="none" stroke={C.onInk} strokeWidth={3} strokeLinecap="round" />
      <Rest animatedProps={rest} x1={head} x2={width} stroke="#5A5A57" strokeWidth={3} strokeDasharray="1 9" strokeLinecap="round" />
      <Dot animatedProps={dot} cx={head} r={8} fill={C.onInk} stroke={lit ? C.red : '#5A5A57'} strokeWidth={5} />
    </Svg>
  );
});
