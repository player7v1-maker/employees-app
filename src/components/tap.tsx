import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

export const buzz = () => { if (process.env.EXPO_OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); };

export function RoundButton({ label, value, onPress, color, size = 44, disabled, selected, children, style }: {
  label: string; value?: string; onPress: () => void; color?: string; size?: number; disabled?: boolean; selected?: boolean; children: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={value ? { text: value } : undefined} accessibilityState={{ disabled, selected }} disabled={disabled}
      onPress={() => { buzz(); onPress(); }}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : pressed ? 0.7 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] }, style]}>
      {children}
    </Pressable>
  );
}
