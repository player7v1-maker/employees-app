import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { DEMO, devices, linkCode, unlink, type Device } from '@/lib/api';
import { C } from '@/lib/theme';
import { short } from '@/lib/time';
import { Icon } from './icon';
import { buzz, RoundButton } from './tap';
import { Text } from './text';

export function Devices() {
  const [all, setAll] = useState<Device[]>(), [code, setCode] = useState(''), [left, setLeft] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState(''), ends = useRef(0);
  const load = useCallback(() => { if (DEMO) return setAll([]); devices().then((d) => { setAll(d); setError(''); }, () => setError('ما قدرت أجيب أجهزتك. تأكد من النت.')); }, []);
  useEffect(load, [load]);

  useEffect(() => {
    if (!code) return;
    let count = all?.length; const a = setInterval(() => { const s = Math.round((ends.current - Date.now()) / 1000); setLeft(s); if (s <= 0) setCode(''); }, 1000);
    const b = setInterval(() => { devices().then((d) => { count ??= d.length; if (d.length > count) { setAll(d); setCode(''); } }, () => {}); }, 3000);
    return () => { clearInterval(a); clearInterval(b); };
  }, [code]);
  const link = () => { buzz(); setBusy(true); setError(''); linkCode().then((c) => { ends.current = Date.now() + 600_000; setCode(c); setLeft(600); }, () => setError('ما قدرت أطلع رمز. تأكد من النت وجرب مرة ثانية.')).finally(() => setBusy(false)); };
  const cut = (d: Device) => Alert.alert(`تفصل «${d.name}»؟`, 'ما عاد يشوف محادثاتك، وتقدر تربطه مرة ثانية برمز جديد.', [{ text: 'إلغاء', style: 'cancel' }, { text: 'افصله', style: 'destructive', onPress: () => { unlink(d.id).then(load, () => setError('ما انفصل، جرب مرة ثانية.')); } }]);
  return (
    <View style={{ marginHorizontal: 20, borderRadius: 28, borderCurve: 'continuous', backgroundColor: C.card, paddingHorizontal: 18, paddingVertical: 8 }}>
      {all?.map((d) => (
        <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58 }}>
          <Icon name={/ويندوز/.test(d.name) ? 'screen' : 'device'} color={C.text} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '500', textAlign: 'right' }}>{d.name}</Text>
            <Text numberOfLines={1} style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{d.me ? 'هذا الجهاز' : Date.now() / 1000 - d.used < 180 ? 'شغال الحين' : `آخر مرة ${short(d.used)}`}</Text>
          </View>
          {!d.me && <RoundButton label={`افصل ${d.name}`} onPress={() => cut(d)} style={{ marginEnd: -10 }}><Icon name="x" size={18} color={C.sub} /></RoundButton>}
        </View>
      ))}
      {!!error && <Text accessibilityRole="alert" style={{ color: C.alert, fontSize: 14, lineHeight: 23, paddingVertical: 8, textAlign: 'right' }}>{error}</Text>}
      {code ? (
        <View accessible accessibilityLabel={`رمز الربط ${[...code].join(' ')}`} style={{ alignItems: 'center', paddingVertical: 12, gap: 2 }}>
          <Text selectable style={{ color: C.text, fontSize: 34, lineHeight: 54, fontWeight: '700', letterSpacing: 3, fontVariant: ['tabular-nums'], writingDirection: 'ltr' }}>{`${code.slice(0, 4)} ${code.slice(4)}`}</Text>
          <Text style={{ color: C.sub, fontSize: 13.5, lineHeight: 22, textAlign: 'center' }}>{`اكتبه في الجهاز الثاني. باقي ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</Text>
        </View>
      ) : (
        <Pressable accessibilityRole="button" disabled={busy || DEMO} onPress={link} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 54, opacity: pressed || busy ? 0.6 : 1 })}><Icon name="plus" color={C.text} /><Text style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '500' }}>اربط جهاز ثاني</Text></Pressable>
      )}
    </View>
  );
}
