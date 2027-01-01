import { usePathname } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { gist } from '@/lib/api';
import { useCall } from '@/lib/call';
import { command, useLayout } from '@/lib/desk';
import { employee, EMPLOYEES, type EmpId, type Employee } from '@/lib/employees';
import { ME } from '@/lib/me';
import { MOST, type Photo } from '@/lib/photo';
import { add, drafts, files as held, write } from '@/lib/share';
import { doing, useDesk, useStore } from '@/lib/store';
import { C, WHO } from '@/lib/theme';
import { full, short } from '@/lib/time';
import { Sky } from './sky';
import { Composer } from './composer';
import { More, Title } from './head';
import { Icon } from './icon';
import { useFront, Wants } from './need';
import { Board } from './plan';
import { Remind } from './remind';
import { Row } from './row';
import { Numbers, Top, useShopNear } from './shop';
import { firsts, useShop } from '@/lib/shop';
import { Mark } from './mark';
import { Text } from './text';
import { Pulse, Steps } from './working';
import { Alert } from '@/lib/alert';
import { goTo } from '@/lib/go';
import { toast } from './toast';

type Press = { pressed: boolean; hovered?: boolean };
const Part = ({ title, n, more, children }: { title: string; n?: number; more?: ReactNode; children: ReactNode }) => <View style={{ gap: 10, flexGrow: 1 }}><Title flush n={n} more={more}>{title}</Title>{children}</View>;
const Box = ({ children }: { children: ReactNode }) => <View style={{ flexGrow: 1, borderRadius: 28, borderCurve: 'continuous', backgroundColor: C.card, paddingHorizontal: 14, paddingVertical: 4 }}>{children}</View>;
const Rule = () => <View style={{ height: 1, marginStart: 58, backgroundColor: C.line }} />;
const Quiet = ({ label, onPress }: { label: string; onPress: () => void }) => <Pressable accessibilityRole="button" hitSlop={8} onPress={onPress} style={({ pressed, hovered }: Press) => ({ borderRadius: 8, opacity: pressed ? 0.6 : 1, ...(hovered && { textDecorationLine: 'underline' }) })}><Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textDecorationLine: 'underline' }}>{label}</Text></Pressable>;

function Write({ who, setWho }: { who: Employee; setWho: (e: EmpId) => void }) {
  const { send, working } = useStore(), { call, tell } = useCall(), [sent, setSent] = useState<Employee>(), [moved, setMoved] = useState(false);
  useEffect(() => { if (!sent) return; const t = setTimeout(() => setSent(undefined), 9000); return () => clearTimeout(t); }, [sent]);

  const move = (e: Employee) => {
    if (e.id === who.id) return command('focus');
    const text = drafts.get(who.id)?.trim(), pics = held.get(who.id) ?? [];
    if (text) { write(e.id, [drafts.get(e.id)?.trim(), text].filter(Boolean).join('\n')); write(who.id, ''); }
    if (pics.length) { const room = Math.max(0, MOST - (held.get(e.id)?.length ?? 0)), stay = pics.slice(room); if (stay.length) held.set(who.id, stay); else held.delete(who.id); add(e.id, pics.slice(0, room)); if (stay.length) toast(`عند ${e.name} ${MOST} مرفقات، والباقي بقى عند ${who.name}`); }
    setMoved(true); setWho(e.id);
  };
  const go = (text: string, files: Photo[]) => {
    if (call.state !== 'idle' && call.emp === who.id) { if (text) tell(text); for (const f of files) tell('', f).catch(() => Alert.alert('ما وصل الملف', 'أرسله ثانية.')); } else send(who.id, text, { files });
    setSent(who);
  };
  return (
    <View style={{ gap: 6 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {EMPLOYEES.map((e) => { const on = e === who; return (
          <Pressable key={e.id} accessibilityRole="tab" accessibilityLabel={`اكتب ل${e.name} من هنا`} accessibilityState={{ selected: on }} onPress={() => move(e)} style={({ pressed, hovered }: Press) => ({ height: 36, borderRadius: 18, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: on ? C.ink : hovered ? 'rgba(38,30,48,0.07)' : undefined, opacity: pressed ? 0.7 : 1 })}>
            <Mark id={e.id} size={24} /><Text style={{ color: on ? C.onInk : C.text, fontSize: 13, lineHeight: 21, fontWeight: '500' }}>{e.name}</Text>
          </Pressable>); })}
      </ScrollView>
      <View style={{ marginHorizontal: -14 }}><Composer key={who.id} e={who} bottom={0} focus={false} still={!moved} quote={undefined} unquote={() => {}} onOpen={() => {}} onSend={go} /></View>
      {!!sent && <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingTop: 4 }}>{working(sent.id) ? <Pulse size={7} color={WHO[sent.id].b} /> : <Icon name="check" size={15} color={C.text} bold />}<Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{working(sent.id) ? `${sent.name} يشتغل عليها` : `راحت ل${sent.name}`}</Text><Quiet label="افتح المحادثة" onPress={() => goTo(`/chat/${sent.id}`)} /></View>}
    </View>
  );
}

let chosen: EmpId = 'wafi';
export function HomeDesk() {
  const { room } = useLayout(), here = usePathname() === '/', { chats, online, pc, working, jobs, work, markSeen, park } = useStore(), { need, parked, news } = useDesk(), { top, rest, setFront } = useFront(), shop = useShop();
  const [who, setWho] = useState<EmpId>(chosen), [ask, setAsk] = useState<{ e: Employee; id: string }>(), hush = useCallback(() => setAsk(undefined), []); useShopNear();
  const [now, setNow] = useState(() => Date.now()); useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(t); }, []);
  const two = room >= 880, busy = EMPLOYEES.filter((e) => working(e.id)), mind = parked.find((n) => n.e === ask?.e && n.m.id === ask.id), h = new Date(now).getHours();
  const warn = !online ? 'ما فيه إنترنت' : !pc ? 'جهاز البيت مطفي، يردون أول ما يشتغل' : '';
  const say = need.length > 1 ? `${need.length} ينتظرون قرارك` : need.length ? 'واحد ينتظر قرارك' : 'ما فيه شي ينتظرك';

  const team = [
    ...news.slice(0, 4).map(({ e, m }) => <Row key={`n${e.id}`} e={e} text={gist(m)} note={short(m.at)} done={() => markSeen(e.id)} />),
    ...busy.map((e) => { const all = jobs(e.id).map((j) => ({ ...j, work: work(j.id) })); return (
      <Pressable key={`b${e.id}`} accessibilityRole="button" accessibilityLabel={`${e.name} يشتغل الحين، افتح محادثته`} onPress={() => goTo(`/chat/${e.id}`)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}>
        <Mark id={e.id} on />
        <View style={{ flex: 1, minWidth: 0 }}><Text style={{ color: C.text, fontSize: 15.5, lineHeight: 26, fontWeight: '700', textAlign: 'right' }}>{e.name}</Text>{all.length ? <Steps jobs={all} wide /> : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Pulse size={7} /><Text numberOfLines={1} style={{ flex: 1, color: C.sub, fontSize: 14, lineHeight: 23, textAlign: 'right' }}>{doing(chats[e.id]) || 'يكتب لك…'}</Text></View>}</View>
      </Pressable>); }),
    ...parked.map(({ e, m, kind, seen: l }) => <Row key={`p${e.id}`} e={e} text={gist(m)} note={l!.at ? `أذكرك ${short(l!.at)}` : `${kind === 'card' ? 'يستأذنك' : 'يسألك'}، ${short(m.at)}`} bell={() => setAsk({ e, id: m.id })} drop={() => park(e.id, m, { off: true })} />),
  ];
  const crew = team.length > 0 && <Part title="الفريق" more={<>{news.length > 1 && <More plain label={news.length > 4 ? `شفت الـ${news.length} كلها` : 'شفتها كلها'} onPress={() => { for (const n of news) markSeen(n.e.id); }} />}<More label="شغل الفريق" onPress={() => goTo('/work')} /></>}><Box>{team.map((x, i) => <View key={x.key}>{i > 0 && <Rule />}{x}</View>)}</Box></Part>;
  const first = firsts(shop).length > 0 && <Top />, side = two && team.length > 1 && !!first;
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}><Sky />
      <ScrollView contentContainerStyle={{ alignItems: 'center', paddingHorizontal: two ? 36 : 24, paddingTop: 18, paddingBottom: 40 }}>
        <View style={{ width: '100%', maxWidth: 1120, gap: 28 }}>
          <View style={{ gap: 14 }}>
            <View>
              <Text accessibilityRole="header" style={{ color: C.text, fontSize: 32, lineHeight: 50, fontWeight: '300', textAlign: 'right' }}>{`${h >= 4 && h < 12 ? 'صباح الخير' : 'مساء الخير'}، ${ME}`}</Text>
              <View style={{ flexDirection: 'row', gap: 14 }}><Text style={{ color: C.sub, fontSize: 14.5, lineHeight: 24 }}>{full(now / 1000)}</Text><Text style={{ color: need.length ? C.text : C.sub, fontSize: 14.5, lineHeight: 24, fontWeight: need.length ? '500' : '400' }}>{say}</Text>{!!warn && <Text accessibilityRole="alert" style={{ color: C.alert, fontSize: 14.5, lineHeight: 24 }}>{warn}</Text>}</View>
            </View>
            {here ? <Write who={employee(who)!} setWho={(e) => { chosen = e; setWho(e); }} /> : <View style={{ height: 108 }} />}
          </View>
          {top && <Wants top={top} rest={rest} show={setFront} onDone={() => { park(top.e.id, top.m); setAsk({ e: top.e, id: top.m.id }); }} />}
          <Board />
          {side ? <View style={{ flexDirection: 'row', gap: 20 }}><View style={{ flex: 1, minWidth: 0 }}>{crew}</View><View style={{ flex: 1, minWidth: 0 }}><Top half /></View></View> : <>{crew}{first}</>}
          {!!shop.s && <Numbers row={room >= 700} />}
        </View>
      </ScrollView>
      {mind && <Remind key={mind.e.id} e={mind.e} at={mind.seen!.at} bottom={16} onClose={hush} onPick={(at) => { park(mind.e.id, mind.m, { at }); hush(); }} />}
    </View>
  );
}
