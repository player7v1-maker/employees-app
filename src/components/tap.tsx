import * as Haptics from 'expo-haptics';
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

const IOS = process.env.EXPO_OS === 'ios';
export const buzz = () => { if (IOS) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); };

export const tock = () => { if (IOS) Haptics.selectionAsync(); };

export const yay = () => { if (IOS) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); };

const SOFT = { transitionProperty: ['transform', 'opacity'], transitionDuration: 130, transitionTimingFunction: 'ease-out' } as object;

export function RoundButton({ label, value, onPress, color, size = 44, disabled, selected, children, style }: {
  label: string; value?: string; onPress: () => void; color?: string; size?: number; disabled?: boolean; selected?: boolean; children: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const [down, setDown] = useState(false);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={value ? { text: value } : undefined} accessibilityState={{ disabled, selected }} disabled={disabled}
      onPress={() => { buzz(); onPress(); }} onPressIn={() => setDown(true)} onPressOut={() => setDown(false)} style={[{ width: size, height: size, borderRadius: size / 2 }, style]}>
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : down ? 0.75 : 1, transform: [{ scale: down ? 0.95 : 1 }] }, SOFT]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Soft({ style, containerStyle, children, onPressIn, onPressOut, ...p }: Omit<PressableProps, 'style' | 'children' | 'ref'> & { style?: StyleProp<ViewStyle>; containerStyle?: StyleProp<ViewStyle>; children: ReactNode; ref?: Ref<ComponentRef<typeof Pressable>> }) {
  const [down, setDown] = useState(false);
  return (
    <Pressable accessibilityRole="button" {...p} style={containerStyle} onPressIn={(x) => { setDown(true); onPressIn?.(x); }} onPressOut={(x) => { setDown(false); onPressOut?.(x); }}>
      <Animated.View style={[style, { opacity: down ? 0.7 : 1, transform: [{ scale: down ? 0.98 : 1 }] }, SOFT]}>{children}</Animated.View>
    </Pressable>
  );
}
