import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sky } from '@/components/sky';
import { Mark } from '@/components/mark';
import { Version } from '@/components/version';
import { useStore } from '@/lib/store';
import { DESK, HERE } from '@/lib/desk';
import { C } from '@/lib/theme';

export default function Pair() {
  const inset = useSafeAreaInsets();
  const { link, tryDemo } = useStore();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ok = code.length === 8 && !busy;
  const go = async () => {
    setBusy(true); setError('');

    try { await link(code); } catch (x) { setError(x instanceof Error && x.message === '429' ? 'محاولات كثيرة. انتظر عشر دقايق وجرب مرة ثانية.' : x instanceof Error && /^4\d\d$/.test(x.message) ? 'الرمز غلط أو انتهى وقته. ' + (DESK ? 'طلّع رمز جديد من جوالك.' : 'اطلب رمز جديد من وافي.') : 'ما قدرت أوصل للسيرفر. تأكد من النت وجرب مرة ثانية.'); } finally { setBusy(false); }
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}><Sky />
    <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" style={{ alignSelf: 'center', width: '100%', maxWidth: 480 }} contentContainerStyle={{ padding: 24, paddingTop: inset.top + 24, gap: 18, alignItems: 'center' }}>
      <View style={{ paddingVertical: 36 }}><Mark id="wafi" size={112} /></View>
      <Text style={{ color: C.text, fontSize: 16, lineHeight: 28, textAlign: 'center' }}>{DESK ? 'من جوالك: افتح التنبيهات (الجرس)، ثم «اربط جهاز ثاني»، واكتب الرمز هنا. مرة وحدة بس.' : 'اكتب الرمز اللي عطاك وافي. تسويها مرة وحدة بس.'}</Text>
      <TextInput value={code} onChangeText={(v) => setCode(v.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\D/g, '').slice(0, 8))} keyboardType="number-pad" textContentType="oneTimeCode" accessibilityLabel="رمز الربط"
        autoFocus={DESK} onSubmitEditing={() => { if (ok) go(); }}
        style={{ alignSelf: 'stretch', backgroundColor: C.card, color: C.text, borderRadius: 14, borderCurve: 'continuous', padding: 16, fontSize: 28, fontWeight: '700', textAlign: 'center', letterSpacing: 4 }} />
      {!!error && <Text accessibilityRole="alert" style={{ color: C.alert, fontSize: 15, lineHeight: 26, textAlign: 'center' }}>{error}</Text>}
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: !ok }} disabled={!ok} onPress={go} style={{ alignSelf: 'stretch', minHeight: 52, borderRadius: 27, borderCurve: 'continuous', backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', opacity: ok ? 1 : 0.4 }}>
        {busy ? <ActivityIndicator color={C.onInk} /> : <Text style={{ color: C.onInk, fontSize: 16, lineHeight: 26, fontWeight: '700' }}>{`اربط ${HERE}`}</Text>}
      </Pressable>
      <Pressable accessibilityRole="button" onPress={tryDemo} style={({ pressed }) => ({ alignSelf: 'stretch', minHeight: 52, borderRadius: 27, borderCurve: 'continuous', backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
        <Text style={{ color: C.text, fontSize: 16, lineHeight: 26, fontWeight: '700' }}>جرّب بأمثلة</Text>
      </Pressable>
      <Version />
    </ScrollView>
    </View>
  );
}
