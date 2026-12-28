import { useState } from 'react';
import { View } from 'react-native';
import native, { MORE } from '@modules/employee-call';
import { Alert } from '@/lib/alert';
import { DESK } from '@/lib/desk';
import { C } from '@/lib/theme';
import { Icon } from './icon';
import { Switch } from './switch';
import { Text } from './text';

export function Lock() {
  const [on, setOn] = useState(() => !!native && MORE && native.locked());
  if (!native || !MORE) return null;
  const change = (v: boolean) => { setOn(v); native!.setLock(v).then(setOn, (x) => { setOn(!v); Alert.alert('ما تغير القفل', x instanceof Error && x.message ? x.message : 'جرب مرة ثانية.'); }); };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 20, paddingHorizontal: 18, paddingVertical: 10, minHeight: 64, borderRadius: 20, borderCurve: 'continuous', backgroundColor: C.card }}>
      <Icon name="lock" color={C.text} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '500', textAlign: 'right' }}>{DESK ? 'قفل ببصمتك (Windows Hello)' : 'قفل بوجهك'}</Text>
        <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>يسألك لو طلعت أكثر من دقيقة.</Text>
      </View>
      <Switch label={DESK ? 'قفل التطبيق ببصمتك' : 'قفل التطبيق بوجهك'} value={on} onChange={change} />
    </View>
  );
}
