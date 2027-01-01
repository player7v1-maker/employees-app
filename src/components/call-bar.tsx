import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { LABEL, useCall } from '@/lib/call';
import { employee, type EmpId } from '@/lib/employees';
import { useLayout } from '@/lib/desk';
import { C, WHO } from '@/lib/theme';
import { length } from '@/lib/time';
import { Icon } from './icon';
import { Mark } from './mark';
import { RoundButton } from './tap';
import { Text } from './text';
import { Voice } from './wave';
import { goTo } from '@/lib/go';

export function useSeconds(startedAt: number) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => { if (!startedAt) return; setNow(Date.now() / 1000); const t = setInterval(() => setNow(Date.now() / 1000), 1000); return () => clearInterval(t); }, [startedAt]);
  return startedAt ? Math.max(0, now - startedAt) : 0;
}

export function OnCall({ size }: { size: number }) {
  const { call, wave } = useCall(), e = employee(call.emp), s = useSeconds(call.startedAt);
  if (!e) return null;
  const now = call.state, off = now === 'held' || (!!call.muted && now === 'listening');
  return <>
    <Mark id={e.id} size={size} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text numberOfLines={1} style={{ color: C.text, fontSize: 15.5, lineHeight: 25, fontWeight: '700', textAlign: 'right' }}>{e.name}</Text>
      <Text numberOfLines={1} style={{ color: call.muted ? C.alert : C.sub, fontSize: 13, lineHeight: 20, fontVariant: ['tabular-nums'], textAlign: 'right' }}>{call.startedAt ? `${length(s)}  ${call.muted ? 'مكتوم' : LABEL[now]}` : LABEL[now]}</Text>
    </View>
    <Voice wave={wave} id={e.id} busy={now === 'connecting' || now === 'thinking'} his={now === 'speaking'} off={off} width={34} height={24} wide={4.5} />
  </>;
}

export const glow = (id: EmpId) => ({ padding: 1.5, backgroundColor: WHO[id].a, backgroundImage: `linear-gradient(100deg, ${WHO[id].a}, ${WHO[id].b})`, boxShadow: '0 8px 24px rgba(70,50,90,0.14)' });

export function CallBar({ top }: { top: number }) {
  const { call, mute, end } = useCall();
  const e = employee(call.emp);
  const { wide } = useLayout();
  if (call.state === 'idle' || !e || wide) return null;
  return (
    <View style={{ paddingTop: top + 4, paddingHorizontal: 14, paddingBottom: 6 }}>
      <View style={[glow(e.id), { borderRadius: 32, borderCurve: 'continuous' }]}>
        <View style={{ backgroundColor: C.solid, borderRadius: 30.5, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', gap: 8, paddingEnd: 8, minHeight: 61 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`ارجع لمكالمة ${e.name}`} onPress={() => goTo(`/chat/${e.id}`)} style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 61, paddingStart: 10, paddingEnd: 6, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? 0.6 : 1 })}><OnCall size={44} /></Pressable>
          <RoundButton label={call.muted ? 'فك الكتم' : 'كتم المايك'} size={44} color={call.muted ? C.ink : C.wash} onPress={() => mute(!call.muted)}><Icon name={call.muted ? 'micOff' : 'mic'} size={20} color={call.muted ? C.onInk : C.text} /></RoundButton>
          <RoundButton label="إنهاء المكالمة" size={44} color={C.red} onPress={end}><Icon name="hangup" size={22} color={C.onRed} /></RoundButton>
        </View>
      </View>
    </View>
  );
}
