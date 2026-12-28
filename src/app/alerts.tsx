import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FILES } from '@modules/employee-call';
import { gist } from '@/lib/api';
import { Brief } from '@/components/brief';
import { CallBar } from '@/components/call-bar';
import { Icon } from '@/components/icon';
import { Lock } from '@/components/lock';
import { Remind } from '@/components/remind';
import { Row } from '@/components/row';
import { RoundButton } from '@/components/tap';
import { Text } from '@/components/text';
import { Version } from '@/components/version';
import { useCall } from '@/lib/call';
import type { Employee } from '@/lib/employees';
import { useDesk, useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { short } from '@/lib/time';

const Title = ({ children }: { children: string }) => <Text accessibilityRole="header" style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '700', paddingHorizontal: 20, textAlign: 'right' }}>{children}</Text>;

export default function Alerts() {
  const inset = useSafeAreaInsets(), { call } = useCall(), { park } = useStore(), { parked, news } = useDesk();
  const [ask, setAsk] = useState<{ e: Employee; id: string }>(), mind = parked.find((n) => n.e === ask?.e && n.m.id === ask.id);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <CallBar top={inset.top} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingTop: (call.state === 'idle' ? inset.top : 0) + 6, paddingBottom: 10, borderBottomWidth: 1, borderColor: C.line }}>
        <RoundButton label="رجوع" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}><Icon name="back" size={24} color={C.text} /></RoundButton>
        <Text accessibilityRole="header" style={{ color: C.text, fontSize: 20, lineHeight: 32, fontWeight: '700' }}>التنبيهات</Text>
      </View>
      <ScrollView contentContainerStyle={{ paddingTop: 18, paddingBottom: inset.bottom + 20, gap: 12, flexGrow: 1 }}>
        <Title>ترجع لها</Title>
        <View style={{ paddingHorizontal: 20 }}>
          {parked.map(({ e, m, kind, seen }) => <Row key={e.id} e={e} text={gist(m)} note={seen!.at ? `أذكرك ${short(seen!.at)}` : kind === 'card' ? 'يستأذنك' : 'يسألك'} bell={FILES ? () => setAsk({ e, id: m.id }) : undefined} drop={() => park(e.id, m, { off: true })} />)}
          {!parked.length && <Text style={{ color: C.sub, fontSize: 14, lineHeight: 24, textAlign: 'right' }}>أي طلب تضغط عليه «شفته» تلقاه هنا، ومعه وقت التذكير.</Text>}
        </View>
        {news.length > 0 && <><View style={{ height: 6 }} /><Title>ما قريتها</Title><View style={{ paddingHorizontal: 20 }}>{news.map(({ e, m }) => <Row key={e.id} e={e} text={gist(m)} note={short(m.at)} />)}</View></>}
        <View style={{ height: 6 }} /><Title>كل يوم</Title>
        <Brief />
        <Lock />
        <View style={{ flex: 1 }} /><Version />
      </ScrollView>
      {mind && <Remind key={mind.e.id} e={mind.e} at={mind.seen!.at} bottom={Math.max(12, inset.bottom)} onClose={() => setAsk(undefined)} onPick={(at) => { park(mind.e.id, mind.m, { at }); setAsk(undefined); }} />}
    </View>
  );
}
