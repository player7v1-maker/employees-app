import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Redirect } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import native from '@modules/employee-call';
import { Sky } from '@/components/sky';
import { Keys } from '@/components/desktop';
import { Devices } from '@/components/devices';
import { Head, Title } from '@/components/head';
import { Icon } from '@/components/icon';
import { Lock } from '@/components/lock';
import { Switch } from '@/components/switch';
import { Text } from '@/components/text';
import { Version } from '@/components/version';
import { desk, type Settings } from '@/lib/desk';
import { pretty } from '@/lib/keys';
import { C } from '@/lib/theme';
import { clock, day } from '@/lib/time';

const Box = ({ children }: { children: ReactNode }) => <View style={{ marginHorizontal: 20, borderRadius: 28, backgroundColor: C.card, paddingHorizontal: 18, paddingVertical: 6 }}>{children}</View>;
function Line({ name, sub, children }: { name: string; sub?: string; children: ReactNode }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 8 }}><View style={{ flex: 1, minWidth: 0 }}><Text style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '500', textAlign: 'right' }}>{name}</Text>{!!sub && <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{sub}</Text>}</View>{children}</View>;
}
type Sounds = Awaited<ReturnType<NonNullable<NonNullable<typeof native>['devices']>>>;

export default function SettingsPage() {
  const [s, setS] = useState<Settings>(), [sound, setSound] = useState<Sounds>(), [checked, setChecked] = useState('');
  const load = useCallback(() => { native?.devices?.().then(setSound).catch(() => {}); }, []);
  useEffect(() => { desk?.settings().then(setS); load(); const h = native?.addListener('onDevices', load); return () => h?.remove(); }, [load]);
  if (!desk) return <Redirect href="/" />;
  const change = (k: string, v: boolean) => { desk!.setting(k, v).then((x) => setS(x as Settings)); };
  const pick = async (kind: 'mic' | 'speaker') => {
    const list = sound?.[kind === 'mic' ? 'mics' : 'speakers'] ?? [], now = sound?.[kind] ?? '', ids = ['', ...list.map((d) => d.id)];
    const i = await desk!.menu(['المعتاد في ويندوز', ...list.map((d) => d.name)].map((n, j) => (ids[j] === now ? `✓ ${n}` : n))); if (i >= 0) { await native?.setDevice?.(kind, ids[i]); load(); }
  };
  const choice = ({ kind, name }: { kind: 'mic' | 'speaker'; name: string }) => { const list = sound?.[kind === 'mic' ? 'mics' : 'speakers'] ?? [], now = list.find((d) => d.id === sound?.[kind]); return <Pressable accessibilityRole="button" onPress={() => pick(kind)}><Line name={name} sub={now?.name ?? 'المعتاد في ويندوز'}><Icon name="down" size={17} color={C.sub} /></Line></Pressable>; };
  const toggle = ({ k, on, name, sub }: { k: string; on: boolean; name: string; sub?: string }) => <Line name={name} sub={sub}><Switch label={name} value={on} onChange={(v) => change(k, v)} /></Line>;
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}><Sky />
      <Head title="الإعدادات" />
      <ScrollView contentContainerStyle={{ paddingTop: 18, paddingBottom: 30, gap: 12 }}>
        <Title>الصوت</Title><Box>{choice({ kind: 'mic', name: 'المايك' })}{choice({ kind: 'speaker', name: 'السماعة' })}</Box>
        {!!s && <><Title>مع ويندوز</Title>
          <Box>{toggle({ k: 'startup', on: s.startup, name: 'يشتغل مع ويندوز', sub: 'عشان توصلك رسايلهم من أول ما تفتح الجهاز' })}{toggle({ k: 'tray', on: s.tray, name: 'يبقى شغال لو سكرت النافذة', sub: 'تلقاه جنب الساعة' })}{toggle({ k: 'top', on: s.top, name: 'النافذة فوق كل البرامج' })}</Box>
          <Title>اختصارات من أي برنامج</Title>
          <Box>{toggle({ k: 'hotkeys', on: s.keysOn, name: 'شغالة' })}{s.hotkeys.map((h) => <Line key={h.id} name={h.name} sub={s.keysOn && !h.ok ? 'ماخذه برنامج ثاني، فما يشتغل' : undefined}><Keys k={pretty(h.keys)} /></Line>)}</Box></>}
        <Title>الخصوصية</Title><Lock />
        <Title>أجهزتك</Title><Devices />
        {!!s && <View style={{ alignItems: 'center', paddingTop: 10 }}>
          <Pressable accessibilityRole="button" onPress={() => { setChecked('أشيّك…'); desk!.updateNow().then((r) => setChecked(r ? 'فيه تحديث، يتركب لحاله أول ما تسكر النافذة' : 'عندك آخر نسخة'), () => setChecked('ما قدرت أشيّك، تأكد من النت')); }}><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textDecorationLine: 'underline' }}>{checked || (s.version ? `تحديث ${day(Date.parse(s.version) / 1000)} ${clock(Date.parse(s.version) / 1000)}، شيّك على الجديد` : 'شيّك على الجديد')}</Text></Pressable><Version />
        </View>}
      </ScrollView>
    </View>
  );
}
