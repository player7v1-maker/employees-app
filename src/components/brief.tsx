import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';
import { brief, DEMO } from '@/lib/api';
import { C } from '@/lib/theme';
import { heard, tell } from '@/lib/together';
import * as SecureStore from '@/lib/vault';
import { clock } from '@/lib/time';
import { Answer } from './ask';
import { Icon } from './icon';
import { buzz, RoundButton } from './tap';

const STEP = 15, two = (n: number) => String(n).padStart(2, '0');
const hm = (m: number) => `${two(Math.floor(m / 60))}:${two(m % 60)}`, minutes = (s: string) => +s.slice(0, 2) * 60 + +s.slice(3);
const say = (s: string) => clock(new Date().setHours(+s.slice(0, 2), +s.slice(3), 0, 0) / 1000);

export function Brief() {
  const [on, setOn] = useState(''), [open, setOpen] = useState(false), [at, setAt] = useState(8 * 60 + 30), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => { if (!DEMO) SecureStore.getItemAsync('brief').then((s) => { if (s) { setOn(s); setAt(minutes(s)); } }).catch(() => {}); }, []);
  useEffect(() => { const f = (k: string, v: unknown) => { if (k === 'brief' && typeof v === 'string') { setOn(v); if (v) setAt(minutes(v)); } }; heard.add(f); return () => { heard.delete(f); }; }, []);
  const save = async (v: string) => {
    setBusy(true); setError('');
    try { await brief(v); if (!DEMO) { await SecureStore.setItemAsync('brief', v); tell('brief', v); } setOn(v); setOpen(false); }
    catch { setError('ما انحفظ. تأكد إن جهازك شغال، وجرب مرة ثانية.'); }
    setBusy(false);
  };
  const move = (by: number) => { setAt((m) => (m + by + 1440) % 1440); setError(''); };
  return (
    <View style={{ marginHorizontal: 20, backgroundColor: C.card, borderRadius: 28, borderCurve: 'continuous' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`موجز الصباح من وافي، ${on ? `كل يوم ${say(on)}` : 'مقفول'}`} accessibilityState={{ expanded: open }} onPress={() => { buzz(); setOpen(!open); setError(''); }} style={({ pressed }) => ({ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '500', textAlign: 'right' }}>موجز الصباح من وافي</Text>
          <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{on ? `كل يوم ${say(on)}` : 'اختر وقته، ويوصلك كل يوم'}</Text>
        </View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="down" size={17} color={C.sub} /></View>
      </Pressable>
      {open && (
        <View style={{ paddingHorizontal: 18, paddingBottom: 16, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
            <RoundButton label="أبكر ربع ساعة" size={52} color={C.wash} disabled={busy} onPress={() => move(-STEP)}><Icon name="minus" color={C.text} /></RoundButton>
            <Text accessibilityLiveRegion="polite" style={{ color: C.text, fontSize: 26, lineHeight: 42, fontWeight: '700', minWidth: 140, textAlign: 'center' }}>{say(hm(at))}</Text>
            <RoundButton label="بعد ربع ساعة" size={52} color={C.wash} disabled={busy} onPress={() => move(STEP)}><Icon name="plus" color={C.text} /></RoundButton>
          </View>
          {!!error && <Text accessibilityRole="alert" style={{ color: C.alert, fontSize: 15, lineHeight: 22, textAlign: 'center' }}>{error}</Text>}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Answer main label={busy ? 'لحظة…' : 'احفظ'} say="احفظ وقت الموجز" onPress={() => { if (!busy) save(hm(at)); }} />
            {!!on && <Answer label="أوقفه" say="أوقف موجز الصباح" onPress={() => { if (!busy) save(''); }} />}
          </View>
        </View>
      )}
    </View>
  );
}
