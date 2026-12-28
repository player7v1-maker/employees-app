import { Pressable, Switch as Native, View } from 'react-native';
import { DESK } from '@/lib/desk';
import { C } from '@/lib/theme';

export function Switch({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  if (!DESK) return <Native accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: C.ink }} />;
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} aria-checked={value} hitSlop={10} onPress={() => onChange(!value)} style={{ width: 46, height: 27, borderRadius: 14, padding: 3, backgroundColor: value ? C.ink : '#8B8A85', alignItems: value ? 'flex-end' : 'flex-start' }}>
      <View style={{ width: 21, height: 21, borderRadius: 11, backgroundColor: '#fff' }} />
    </Pressable>
  );
}
