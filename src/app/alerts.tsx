import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FILES } from '@modules/employee-call';
import { gist } from '@/lib/api';
import { Sky } from '@/components/sky';
import { Brief } from '@/components/brief';
import { Devices } from '@/components/devices';
import { Head, Title } from '@/components/head';
import { Lock } from '@/components/lock';
import { Remind } from '@/components/remind';
import { Row } from '@/components/row';
import { Text } from '@/components/text';
import { Version } from '@/components/version';
import type { Employee } from '@/lib/employees';
import { useDesk, useStore } from '@/lib/store';
import { DESK } from '@/lib/desk';
import { C } from '@/lib/theme';
import { short } from '@/lib/time';

export default function Alerts() {
  const inset = useSafeAreaInsets(), { park, markSeen } = useStore(), { parked, news } = useDesk();
  const [ask, setAsk] = useState<{ e: Employee; id: string }>(), mind = parked.find((n) => n.e === ask?.e && n.m.id === ask.id);
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}><Sky />
      <Head title="التنبيهات" />
      <ScrollView contentContainerStyle={{ paddingTop: 18, paddingBottom: inset.bottom + 20, gap: 12, flexGrow: 1 }}>
        <Title>شفتها، وترجع لها</Title>
        <View style={{ paddingHorizontal: 20 }}>
          {parked.map(({ e, m, kind, seen }) => <Row key={e.id} e={e} text={gist(m)} note={seen!.at ? `أذكرك ${short(seen!.at)}` : `${kind === 'card' ? 'يستأذنك' : 'يسألك'}، ${short(m.at)}`} bell={FILES ? () => setAsk({ e, id: m.id }) : undefined} drop={() => park(e.id, m, { off: true })} />)}
          {!parked.length && <Text style={{ color: C.sub, fontSize: 14, lineHeight: 24, textAlign: 'right' }}>ما فيه شي للحين. أي طلب تضغط عليه «بعدين» تلقاه هنا، ومعه وقت التذكير.</Text>}
        </View>
        {news.length > 0 && <><View style={{ height: 6 }} /><Title>ما قريتها</Title><View style={{ paddingHorizontal: 20 }}>{news.map(({ e, m }) => <Row key={e.id} e={e} text={gist(m)} note={short(m.at)} done={() => markSeen(e.id)} />)}</View></>}
        <View style={{ height: 6 }} /><Title>كل يوم</Title>
        <Brief />
        {!DESK && <><Lock /><View style={{ height: 6 }} /><Title>أجهزتك</Title><Devices /></>}
        {!DESK && <><View style={{ flex: 1 }} /><Version /></>}
      </ScrollView>
      {mind && <Remind key={mind.e.id} e={mind.e} at={mind.seen!.at} bottom={Math.max(12, inset.bottom)} onClose={() => setAsk(undefined)} onPick={(at) => { park(mind.e.id, mind.m, { at }); setAsk(undefined); }} />}
    </View>
  );
}
