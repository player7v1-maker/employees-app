import { Image } from 'expo-image';
import { createContext, memo, use, useEffect, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import type { EmpId } from '@/lib/employees';
import { C, WHO } from '@/lib/theme';

const Ring = memo(function Ring({ size, color }: { size: number; color: string }) {
  const go = useSharedValue(0), still = useReducedMotion(), r = size / 2 - 1.5, all = 2 * Math.PI * r;
  useEffect(() => { if (!still) go.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.linear }), -1); }, [go, still]);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${go.value * 360}deg` }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size }, turn]}><Svg width={size} height={size}><Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeOpacity={0.16} strokeWidth={2.5} /><Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeDasharray={`${all * 0.3} ${all}`} /></Svg></Animated.View>;
});

const PIC: Record<EmpId, number> = {
  wafi: require('../../assets/objects/wafi.webp'), khazen: require('../../assets/objects/khazen.webp'), faisal: require('../../assets/objects/faisal.webp'), mujib: require('../../assets/objects/mujib.webp'),
  rased: require('../../assets/objects/rased.webp'), basir: require('../../assets/objects/basir.webp'), taqni: require('../../assets/objects/taqni.webp'), tabea: require('../../assets/objects/tabea.webp'),
};

export function Mark({ id, size = 46, on }: { id: EmpId; size?: number; on?: boolean }) {
  const body = on ? size * 0.74 : size;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Image source={PIC[id]} contentFit="contain" accessible={false} style={{ width: body, height: body }} />
      {on && <Ring size={size} color={WHO[id].b} />}
    </View>
  );
}

const Ink = createContext(false);

export const useTone = () => (use(Ink)
  ? { ink: true, text: C.text, sub: C.sub, key: C.wash, box: C.wash, line: C.line, alert: C.alert }
  : { ink: false, text: C.text, sub: C.sub, key: C.card, box: C.card, line: C.line, alert: C.alert });

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <Ink value={true}><View style={[{ backgroundColor: C.card, borderRadius: 30, borderCurve: 'continuous', padding: 18 }, style]}>{children}</View></Ink>;
