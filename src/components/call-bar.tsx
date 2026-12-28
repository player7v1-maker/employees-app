import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { LABEL, useCall } from '@/lib/call';
import { employee } from '@/lib/employees';
import { useLayout } from '@/lib/desk';
import { C } from '@/lib/theme';
import { length } from '@/lib/time';
import { Icon } from './icon';
import { RoundButton } from './tap';
import { Text } from './text';
import { Pulse } from './working';

export function useSeconds(startedAt: number) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => { if (!startedAt) return; setNow(Date.now() / 1000); const t = setInterval(() => setNow(Date.now() / 1000), 1000); return () => clearInterval(t); }, [startedAt]);
  return startedAt ? Math.max(0, now - startedAt) : 0;
}

export function CallBar({ top }: { top: number }) {
  const { call, mute, end } = useCall();
  const s = useSeconds(call.startedAt);
  const e = employee(call.emp);
  const { wide } = useLayout();
  if (call.state === 'idle' || !e || wide) return null;
  return (
    <View style={{ paddingTop: top + 4, paddingHorizontal: 14, paddingBottom: 6 }}>
      <View style={{ backgroundColor: C.ink, borderRadius: 30, flexDirection: 'row', alignItems: 'center', gap: 8, paddingEnd: 8, minHeight: 60 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`ارجع لمكالمة ${e.name}`} onPress={() => router.push(`/chat/${e.id}`)} style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 60, paddingStart: 20, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? 0.7 : 1 })}>
          <Pulse size={9} />
          <Text numberOfLines={1} style={{ color: C.onInk, fontSize: 16, lineHeight: 26, fontWeight: '700', flexShrink: 1 }}>{e.name}</Text>
          <Text numberOfLines={1} style={{ color: C.dim, fontSize: 14, lineHeight: 23, fontVariant: ['tabular-nums'] }}>{call.startedAt ? `${length(s)}  ${call.muted ? 'مكتوم' : LABEL[call.state]}` : LABEL[call.state]}</Text>
        </Pressable>
        <RoundButton label={call.muted ? 'فك الكتم' : 'كتم المايك'} size={44} color={call.muted ? C.onInk : C.key} onPress={() => mute(!call.muted)}><Icon name={call.muted ? 'micOff' : 'mic'} size={20} color={call.muted ? C.ink : C.onInk} /></RoundButton>
        <RoundButton label="إنهاء المكالمة" size={44} color={C.red} onPress={end}><Icon name="hangup" size={22} color={C.onRed} /></RoundButton>
      </View>
    </View>
  );
}
