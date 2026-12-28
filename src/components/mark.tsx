import { createContext, use, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { EmpId } from '@/lib/employees';
import { C } from '@/lib/theme';
import { Icon } from './icon';

export function Mark({ id, size = 46, round, on, flip }: { id: EmpId; size?: number; round?: boolean; on?: boolean; flip?: boolean }) {
  const dot = Math.max(12, size * 0.26);
  return (
    <View style={{ width: size, height: size, borderRadius: round ? size / 2 : size * 0.3, borderCurve: 'continuous', backgroundColor: flip ? C.key : C.ink, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={id} size={size * 0.46} color={C.onInk} />
      {on && <View style={{ position: 'absolute', bottom: round ? 0 : -3, end: round ? 0 : -3, width: dot, height: dot, borderRadius: dot / 2, backgroundColor: C.red, borderWidth: 2.5, borderColor: flip ? C.ink : C.bg }} />}
    </View>
  );
}

const Ink = createContext(false);

export const useTone = () => (use(Ink)
  ? { ink: true, text: C.onInk, sub: C.dim, key: C.key, box: '#212120', line: '#333332', alert: C.alertInk }
  : { ink: false, text: C.text, sub: C.sub, key: C.card, box: C.card, line: C.line, alert: C.alert });

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <Ink value={true}><View style={[{ backgroundColor: C.ink, borderRadius: 24, borderCurve: 'continuous', padding: 18 }, style]}>{children}</View></Ink>;
