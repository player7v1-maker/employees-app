import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FILES } from '@modules/employee-call';
import { CallBar } from '@/components/call-bar';
import { Title } from '@/components/head';
import { HomeDesk } from '@/components/home-desk';
import { Icon } from '@/components/icon';
import { NAV, Nav, useNav } from '@/components/nav';
import { useFront, Wants } from '@/components/need';
import { useNow, Week } from '@/components/plan';
import { Remind } from '@/components/remind';
import { Row, slide } from '@/components/row';
import { Numbers, Top, useShopNear } from '@/components/shop';
import { firsts, useShop } from '@/lib/shop';
import { buzz, RoundButton, tock } from '@/components/tap';
import { Boss, moving, Team } from '@/components/team';
import { Text } from '@/components/text';
import { Toast } from '@/components/toast';
import { gist } from '@/lib/api';
import { useCall } from '@/lib/call';
import { MS, useLayout, useRoom } from '@/lib/desk';
import { EMPLOYEES, type Employee } from '@/lib/employees';
import { ME } from '@/lib/me';
import { useDesk, useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { full, short } from '@/lib/time';
import { goTo } from '@/lib/go';

const fade = { ...slide, entering: FadeIn.duration(MS(240)), exiting: FadeOut.duration(MS(160)) };

export default function Home() { return useLayout().wide ? <HomeDesk /> : <Phone />; }

function Phone() {
  const inset = useSafeAreaInsets(), nav = useNav(), { height } = useRoom();
  const { online, pc, send, park } = useStore(), { need, parked, news } = useDesk(), { call } = useCall();
  const [ask, setAsk] = useState<{ e: Employee; id: string }>(), hush = useCallback(() => setAsk(undefined), []);
  const { top, rest, setFront } = useFront(), [boss] = EMPLOYEES, now = useNow();
  const shop = useShop(); useShopNear();
  const page = useRef<React.ComponentRef<typeof ScrollView>>(null), show = (id: string) => { tock(); setFront(id); page.current?.scrollTo({ y: 0, animated: true }); };
  const mind = parked.find((n) => n.e === ask?.e && n.m.id === ask.id);
  const warn = !online ? 'ما فيه اتصال بالإنترنت' : !pc ? 'جهازك مطفي، يردون أول ما يشتغل' : '';
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <CallBar top={inset.top} />
      <View style={{ paddingTop: (call.state === 'idle' ? Math.max(inset.top, 14) : 0) + 6, paddingBottom: 12, borderBottomWidth: 1, borderColor: C.line }}><Boss /></View>
      <ScrollView ref={page} onScrollBeginDrag={moving} onScrollEndDrag={moving} onMomentumScrollEnd={moving} showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: height * 0.8, paddingTop: 8, paddingBottom: inset.bottom + nav + 24, gap: 26 }}>
        <View style={{ marginBottom: -12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingStart: 20, paddingEnd: 8, minHeight: 48 }}>
        <Text accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, color: C.text, fontSize: 20, lineHeight: 33, fontWeight: '700', textAlign: 'right' }}>{`هلا، ${ME}`}</Text>
        <Text numberOfLines={1} style={{ flex: 1, color: C.sub, fontSize: 13.5, lineHeight: 22, paddingStart: 10, textAlign: 'right' }}>{full(now.getTime() / 1000)}</Text>
        <RoundButton label="التنبيهات والتذكيرات" value={news.length ? 'فيه جديد' : parked.length ? 'فيه طلبات ترجع لها' : undefined} onPress={() => goTo('/alerts')}><Icon name="bell" size={25} color={C.text} />{(parked.length > 0 || news.length > 0) && <View style={{ position: 'absolute', top: 11, end: 13, width: 10, height: 10, borderRadius: 5, backgroundColor: C.red, borderWidth: 1.5, borderColor: C.bg }} />}</RoundButton>
      </View>
          {!!warn && <Text accessibilityRole="alert" style={{ color: C.alert, fontSize: 14, lineHeight: 23, fontWeight: '500', paddingHorizontal: 20, textAlign: 'right' }}>{warn}</Text>}
        </View>
        {top ? <Animated.View {...slide} style={{ gap: 10 }}>
          <View accessible accessibilityLabel={need.length > 1 ? `${need.length} ينتظرون قرارك` : 'طلب واحد ينتظر قرارك'}><Title n={need.length}>{need.length > 1 ? 'ينتظرون قرارك' : 'ينتظر قرارك'}</Title></View>
          <View style={{ paddingHorizontal: 14 }}><Wants top={top} rest={rest} show={show} onDone={() => { park(top.e.id, top.m); setAsk({ e: top.e, id: top.m.id }); }} /></View>
        </Animated.View> : <Animated.View {...slide} style={{ gap: 10 }}>
          <Title>ما فيه شي ينتظرك</Title>
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 14 }}>{[boss.asks[0], boss.asks[2]].map(([label, text]) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={text} onPress={() => { buzz(); send(boss.id, text); goTo(`/chat/${boss.id}`); }} style={({ pressed }) => ({ flex: 1, minHeight: 50, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, opacity: pressed ? 0.6 : 1 })}><Text style={{ color: C.text, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>{label}</Text></Pressable>)}</View>
        </Animated.View>}
        {parked.length > 0 && <Animated.View {...fade} style={{ gap: 10 }}><Title>شفتها، وترجع لها</Title><View style={{ marginHorizontal: 14, paddingHorizontal: 14, paddingVertical: 2, borderRadius: 22, borderCurve: 'continuous', backgroundColor: C.card }}>{parked.map(({ e, m, kind, seen: l }) => <Row key={e.id} e={e} text={gist(m)} note={l!.at ? `أذكرك ${short(l!.at)}` : `${kind === 'card' ? 'يستأذنك' : 'يسألك'}، ${short(m.at)}`} bell={FILES ? () => setAsk({ e, id: m.id }) : undefined} drop={() => park(e.id, m, { off: true })} />)}</View></Animated.View>}
        <Animated.View {...slide}><Team /></Animated.View>
        <Animated.View {...slide}><Week /></Animated.View>
        {firsts(shop).length > 0 && <Animated.View {...slide}><Top most={2} flush={false} /></Animated.View>}
        {!!shop.s && <Animated.View {...slide}><Numbers /></Animated.View>}
      </ScrollView>
      <Nav now="home" />
      <Toast bottom={inset.bottom + NAV} />
      {mind && <Remind key={mind.e.id} e={mind.e} at={mind.seen!.at} bottom={Math.max(12, inset.bottom)} onClose={hush} onPick={(at) => { park(mind.e.id, mind.m, { at }); hush(); }} />}
    </View>
  );
}
