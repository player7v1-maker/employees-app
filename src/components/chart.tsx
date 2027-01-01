import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { spell, type Chart, type Point } from '@/lib/chart';
import { C, fill } from '@/lib/theme';
import { Card } from './mark';
import { Text } from './text';

const H = 96, TAG = 62;

const sign = (s: string) => s.replace(/(?<![\d%])[-+]\d[\d,.]*%?|\d[\d,.]*%/g, '\u2066$&\u2069');

function LineChart({ points }: { points: Point[] }) {
  const [w, setW] = useState(0), n = points.length, cell = w / n;
  const all = points.map((p) => p.value), min = Math.min(...all), span = Math.max(...all) - min || 1;
  const hot = Math.max(0, points.some((p) => p.hot) ? points.findIndex((p) => p.hot) : n - 1), near = [points[hot - 1], points[hot + 1]].filter(Boolean);
  const under = near.length > 0 && near.every((p) => p.value >= points[hot].value);
  const TOP = under ? 12 : 34, LOW = under ? 42 : 14;
  const at = points.map((p, i) => [w - (i + 0.5) * cell, TOP + H - ((p.value - min) / span) * H] as const);
  const [hx, hy] = at[hot];

  const push = under ? 0 : (at[hot - 1]?.[1] ?? hy) < hy - 8 ? -1 : (at[hot + 1]?.[1] ?? hy) < hy - 8 ? 1 : 0;
  const tag = Math.min(Math.max(hx + push * TAG * 0.6, TAG / 2), w - TAG / 2), every = Math.ceil(n / 7);
  const d = at.reduce((s, [x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = at[i - 1], m = (a + x) / 2; return `${s}C${m} ${b} ${m} ${y} ${x} ${y}`; }, '');
  return (
    <View onLayout={(x) => setW(x.nativeEvent.layout.width)}>
      <View style={{ height: TOP + H + LOW }}>
        {w > 0 && <Animated.View entering={FadeIn.duration(350)}>
          <Svg width={w} height={TOP + H + LOW}>
            {[0, 0.5, 1].map((y) => <Line key={y} x1={0} x2={w} y1={TOP + y * H} y2={TOP + y * H} stroke={C.line} strokeWidth={1} />)}
            <Path d={d} fill="none" stroke={C.data} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx={hx} cy={hy} r={6} fill={C.solid} stroke={C.data} strokeWidth={4} />
          </Svg>

          <View style={{ position: 'absolute', top: hy + (under ? 11 : -35), start: w - tag - TAG / 2, width: TAG, minHeight: 24, borderRadius: 12, backgroundColor: C.data, alignItems: 'center', justifyContent: 'center' }}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: C.onInk, fontSize: 13, lineHeight: 20, fontWeight: '700', paddingHorizontal: 5 }}>{sign(points[hot].show)}</Text>
          </View>
        </Animated.View>}
      </View>
      <View style={{ flexDirection: 'row' }}>{points.map((p, i) => <View key={i} style={{ flex: 1, alignItems: 'center' }}>{(i % every === 0 || i === hot) && !(i !== hot && every > 1 && Math.abs(i - hot) < every) && <View style={{ width: Math.max(cell * every, 0) }}><Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ color: i === hot ? C.text : C.sub, fontSize: n > 5 ? 11 : 13, lineHeight: 20, textAlign: 'center' }}>{p.label}</Text></View>}</View>)}</View>
    </View>
  );
}

function Ruler({ points }: { points: Point[] }) {
  const [w, setW] = useState(0), n = points.length, cell = w / n, top = Math.max(...points.map((p) => p.value), 1e-9), LAST = points.some((p) => p.hot) ? points.findIndex((p) => p.hot) : n - 1, TAGH = 30, FLOOR = TAGH + H;
  const tall = (p: Point) => Math.max(10, (p.value / top) * H), hx = w - (LAST + 0.5) * cell;
  return (
    <View onLayout={(x) => setW(x.nativeEvent.layout.width)} style={{ paddingTop: 6 }}>
      <View style={{ height: FLOOR + 8 }}>{w > 0 && <Animated.View entering={FadeIn.duration(350)}>
        <Svg width={w} height={FLOOR}>
          {points.flatMap((_, i) => [-2, -1, 1, 2].map((k) => { const x = w - (i + 0.5 + k * 0.2) * cell; return <Line key={`${i}${k}`} x1={x} x2={x} y1={FLOOR - 9} y2={FLOOR - 1} stroke={C.faint} strokeWidth={1.5} strokeLinecap="round" />; }))}
          {points.map((p, i) => { const x = w - (i + 0.5) * cell; return <Line key={i} x1={x} x2={x} y1={FLOOR - 2} y2={FLOOR - tall(p) + 1} stroke={i === LAST ? C.data : C.rest} strokeWidth={i === LAST ? 7 : 5} strokeLinecap="round" />; })}
        </Svg>
        <View style={{ position: 'absolute', top: FLOOR - tall(points[LAST]) - 28, start: w - Math.min(Math.max(hx, TAG / 2), w - TAG / 2) - TAG / 2, width: TAG, height: 24, borderRadius: 12, backgroundColor: C.data, alignItems: 'center', justifyContent: 'center' }}><Text numberOfLines={1} maxFontSizeMultiplier={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: C.onInk, fontSize: 13, lineHeight: 20, fontWeight: '500', paddingHorizontal: 5 }}>{sign(points[LAST].show)}</Text></View>
      </Animated.View>}</View>
      <View style={{ flexDirection: 'row' }}>{points.map((p, i) => <View key={i} style={{ flex: 1, alignItems: 'center' }}><Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ color: i === LAST ? C.text : C.sub, fontSize: n > 7 ? 10.5 : 12, lineHeight: 20, fontWeight: i === LAST ? '500' : '400', textAlign: 'center' }}>{p.label}</Text></View>)}</View>
    </View>
  );
}

function Bars({ points }: { points: Point[] }) {
  const top = Math.max(...points.map((p) => p.of ?? p.value), 1e-9), whole = points.some((p) => p.of);
  return (
    <View style={{ gap: 12, paddingTop: 12, paddingBottom: 4 }}>
      {points.map((p, i) => { const share = p.value > 0 ? Math.max(0.015, Math.min(1, p.value / (p.of ?? top))) : 0; return (
        <View key={i} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}><Text numberOfLines={2} style={{ flex: 1, color: C.text, fontSize: 14, lineHeight: 22, textAlign: 'right' }}>{p.label}</Text><Text style={{ color: p.hot ? C.text : C.sub, fontSize: 14, lineHeight: 22, fontWeight: p.hot ? '700' : '500' }}>{sign(p.show)}</Text></View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: whole ? C.wash : undefined, overflow: 'hidden' }}><View style={{ width: `${share * 100}%`, height: 8, borderRadius: 4, ...(p.hot ? fill() : { backgroundColor: C.rest }) }} /></View>
        </View>
      ); })}
    </View>
  );
}

const Numbers = ({ points }: { points: Point[] }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 10 }}>
    {points.map((p, i) => (
      <View key={i} style={{ flexGrow: 1, flexBasis: '45%', backgroundColor: C.wash, borderRadius: 16, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ flexShrink: 1, color: C.text, fontSize: 22, lineHeight: 34, fontWeight: '700' }}>{sign(p.show)}</Text>{p.hot && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.data }} />}</View>
        <Text numberOfLines={2} style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{p.label}</Text>
      </View>
    ))}
    {points.length > 1 && points.length % 2 > 0 && <View style={{ flexGrow: 1, flexBasis: '45%', paddingHorizontal: 14 }} />}
  </View>
);

export function ChartCard({ c }: { c: Chart }) {
  const cut = c.head?.match(/^([-+\d.,]+%?)\s*(.*)$/u);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={spell(c)} style={{ alignSelf: 'stretch' }}>
      <Card style={{ paddingVertical: 14 }}>
        <Text numberOfLines={2} style={{ color: C.text, fontSize: 13.5, lineHeight: 22, textAlign: 'right' }}>{c.title}</Text>
        {!!c.head && <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: C.text, fontSize: 31, lineHeight: 46, fontWeight: '300', textAlign: 'right' }}>{sign(cut ? cut[1] : c.head)}{!!cut?.[2] && <Text style={{ color: C.sub, fontSize: 14, fontWeight: '400' }}>{`  ${cut[2]}`}</Text>}</Text>}
        {c.kind === 'line' && c.points.length > 2 && c.points.length < 11 && c.points.every((p) => p.value >= 0) ? <Ruler points={c.points} /> : c.kind === 'line' ? <LineChart points={c.points} /> : c.kind === 'bars' ? <Bars points={c.points} /> : <Numbers points={c.points} />}
      </Card>
    </View>
  );
}
