import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { Employee } from '@/lib/employees';
import { ready, spellForm, type Form, type Line } from '@/lib/form';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { Icon } from './icon';
import { Answer } from './ask';
import { Card } from './mark';
import { Text } from './text';

export const NONE = 'ما ندري وش هي';
const SHOW = 6;
function Row({ r, text, sent, first, ticks }: { r: Line; text?: string; sent: boolean; first: boolean; ticks: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderTopWidth: first ? 0 : 1, borderColor: C.key }}>
      <View style={{ flex: 1.9, minWidth: 0 }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: C.onInk, fontSize: 14, lineHeight: 23, fontWeight: '600', textAlign: 'right' }}>{r.top}</Text>
        <Text numberOfLines={1} style={{ color: C.dim, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{r.sub ?? NONE}</Text>
      </View>
      <View style={{ flex: 1, alignItems: 'flex-end' }}><Text numberOfLines={2} style={{ color: text ? C.onInk : '#8B8A86', fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{text || 'ما كتبت'}</Text></View>
      {ticks && <View style={{ width: 16 }}>{sent && <Icon name="check" size={16} color={C.onInk} bold />}</View>}
    </View>
  );
}

export function FormCard({ f, id, e }: { f: Form; id: string; e: Employee }) {
  const x = useStore().fill(id), left = f.rows.length - x.sent.length, wait = ready(f, x).length;
  const open = () => router.push({ pathname: '/fill', params: { emp: e.id, id } });
  return (
    <Card style={{ alignSelf: 'stretch', paddingVertical: 14, gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={spellForm(f)} onPress={open} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingBottom: 6 }}>
          <Text numberOfLines={2} style={{ flex: 1, color: C.onInk, fontSize: 16, lineHeight: 26, fontWeight: '700', textAlign: 'right' }}>{f.title}</Text>
          <Text style={{ color: C.dim, fontSize: 13, lineHeight: 21 }}>{left ? `باقي ${left} من ${f.rows.length}` : 'كملت كلها'}</Text>
        </View>
        {f.rows.slice(0, SHOW).map((r, i) => <Row key={i} r={r} text={x.text[i]} sent={x.sent.includes(i)} first={!i} ticks={x.sent.length > 0} />)}
        {f.rows.length > SHOW && <Text style={{ color: C.dim, fontSize: 13, lineHeight: 22, paddingTop: 6, textAlign: 'right' }}>{`و${f.rows.length - SHOW} غيرها`}</Text>}
      </Pressable>
      {left > 0 && <View style={{ flexDirection: 'row' }}><Answer main label={wait ? `كمّل، كتبت ${wait}` : x.sent.length ? 'كمّل الباقي' : 'اكتب وش هي'} say={`عبّ ${f.title}`} onPress={open} /></View>}
    </Card>
  );
}
