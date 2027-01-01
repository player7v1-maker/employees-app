import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FILES } from '@modules/employee-call';
import { Sky } from '@/components/sky';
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
import { Boss, Hero, moving, Team, Tell } from '@/components/team';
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
  const page = useRef<React.ComponentRef<typeof ScrollView>>(null), show = (id: string) => { tock(); setFront(id); page.current?.scrollTo({ y: 230, animated: true }); };
  const mind = parked.find((n) => n.e === ask?.e && n.m.id === ask.id);
  const [deep, setDeep] = useState(false), up = call.state === 'idle' ? Math.max(inset.top, 14) : 0;
  const warn = !online ? 'ما فيه اتصال بالإنترنت' : !pc ? 'جهازك مطفي، يردون أول ما يشتغل' : '';
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}><Sky />
      <CallBar top={inset.top} />
      <ScrollView ref={page} onScroll={(x) => { const y = x.nativeEvent.contentOffset.y; setDeep((was) => y > (was ? 190 : 215)); }} scrollEventThrottle={64} onScrollBeginDrag={moving} onScrollEndDrag={moving} onMomentumScrollEnd={moving} showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: height * 0.8, paddingTop: up + 6, paddingBottom: inset.bottom + nav + 24, gap: 24 }}>
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingStart: 24, paddingEnd: 14, height: 48 }}>
            <Text numberOfLines={1} style={{ color: C.sub, fontSize: 14, lineHeight: 23 }}>{full(now.getTime() / 1000)}</Text>
            <RoundButton label="التنبيهات والتذكيرات" size={46} color={C.card} value={news.length ? 'فيه جديد' : parked.length ? 'فيه طلبات ترجع لها' : undefined} onPress={() => goTo('/alerts')}><Icon name="bell" size={22} color={C.text} />{(parked.length > 0 || news.length > 0) && <View style={{ position: 'absolute', top: 11, end: 12, width: 10, height: 10, borderRadius: 5, backgroundColor: C.turn, borderWidth: 1.5, borderColor: C.ink }} />}</RoundButton>
          </View>
          <Hero hello={`${now.getHours() >= 4 && now.getHours() < 12 ? 'صباح الخير' : 'مساء الخير'}، ${ME}`} say={need.length > 1 ? `${need.length} ينتظرون قرارك` : need.length ? 'طلب واحد ينتظر قرارك' : 'ما فيه شي ينتظرك'} />
          {!!warn && <Text accessibilityRole="alert" style={{ color: C.alert, fontSize: 14, lineHeight: 23, fontWeight: '500', paddingHorizontal: 20, textAlign: 'center' }}>{warn}</Text>}
          <Tell />
          {!top && <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16 }}>{[boss.asks[0], boss.asks[2]].map(([label, text]) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={text} onPress={() => { buzz(); send(boss.id, text); goTo(`/chat/${boss.id}`); }} style={({ pressed }) => ({ flex: 1, minHeight: 50, borderRadius: 25, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, opacity: pressed ? 0.6 : 1 })}><Text style={{ color: C.text, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>{label}</Text></Pressable>)}</View>}
        </View>
        {top && <Animated.View {...slide} style={{ paddingHorizontal: 16 }}><Wants top={top} rest={rest} show={show} onDone={() => { park(top.e.id, top.m); setAsk({ e: top.e, id: top.m.id }); }} /></Animated.View>}
        {parked.length > 0 && <Animated.View {...fade} style={{ gap: 10 }}><Title>شفتها، وترجع لها</Title><View style={{ marginHorizontal: 16, paddingHorizontal: 14, paddingVertical: 2, borderRadius: 28, borderCurve: 'continuous', backgroundColor: C.card }}>{parked.map(({ e, m, kind, seen: l }) => <Row key={e.id} e={e} text={gist(m)} note={l!.at ? `أذكرك ${short(l!.at)}` : `${kind === 'card' ? 'يستأذنك' : 'يسألك'}، ${short(m.at)}`} bell={FILES ? () => setAsk({ e, id: m.id }) : undefined} drop={() => park(e.id, m, { off: true })} />)}</View></Animated.View>}
        <Animated.View {...slide}><Team /></Animated.View>
        <Animated.View {...slide}><Week /></Animated.View>
        {firsts(shop).length > 0 && <Animated.View {...slide}><Top most={2} flush={false} /></Animated.View>}
        {!!shop.s && <Animated.View {...slide}><Numbers /></Animated.View>}
      </ScrollView>
      {deep && <Animated.View entering={FadeIn.duration(MS(180))} exiting={FadeOut.duration(MS(120))} style={{ position: 'absolute', top: call.state === 'idle' ? 0 : inset.top + 70, start: 0, end: 0, paddingTop: up + 4, paddingBottom: 22, backgroundImage: 'linear-gradient(0deg, rgba(251,249,248,0), rgba(251,249,248,0.96) 42%)' }}><Boss /></Animated.View>}
      <Nav now="home" />
      <Toast bottom={inset.bottom + NAV} />
      {mind && <Remind key={mind.e.id} e={mind.e} at={mind.seen!.at} bottom={Math.max(12, inset.bottom)} onClose={hush} onPick={(at) => { park(mind.e.id, mind.m, { at }); hush(); }} />}
    </View>
  );
}
