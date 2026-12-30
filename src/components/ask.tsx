import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { NO, YES, type Go, type Message } from '@/lib/api';
import { useCall } from '@/lib/call';
import { useLayout } from '@/lib/desk';
import { employee, type EmpId, type Employee } from '@/lib/employees';
import { decided, decision, drop, editing, going, isOff, letters, now, SEND, useLetters, type Letter } from '@/lib/letters';
import { openCard, useStore } from '@/lib/store';
import { openLink } from '@/lib/desk';
import { C } from '@/lib/theme';
import { clock } from '@/lib/time';
import { FULL } from '@modules/employee-call';
import { Icon } from './icon';
import { Card, useTone } from './mark';
import { buzz } from './tap';
import { Text } from './text';
import { Words } from './words';
import { goTo } from '@/lib/go';

export function Answer({ label, say, main, onPress }: { label: string; say?: string; main?: boolean; onPress: () => void }) {
  const tone = useTone(), { wide } = useLayout();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={say ?? label} onPress={() => { buzz(); onPress(); }}
      style={({ pressed }) => ({ flexGrow: wide ? 0 : main ? 2 : 1, flexBasis: 'auto', minWidth: wide ? (main ? 150 : 104) : 76, maxWidth: '100%', minHeight: wide ? 46 : 48, borderRadius: 14, borderCurve: 'continuous', paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: main ? C.red : tone.key, opacity: pressed ? 0.7 : 1 })}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: main ? C.onRed : tone.text, fontSize: 15, lineHeight: 24, fontWeight: main ? '700' : '500' }}>{label}</Text>
    </Pressable>
  );
}

const Small = ({ label, say, onPress }: { label: string; say: string; onPress: () => void }) => {
  const tone = useTone();
  return <Pressable accessibilityRole="button" accessibilityLabel={say} hitSlop={6} onPress={() => { buzz(); onPress(); }} style={({ pressed }) => ({ minHeight: 36, minWidth: 62, borderRadius: 11, borderCurve: 'continuous', paddingHorizontal: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#363635', opacity: pressed ? 0.6 : 1 })}><Text style={{ color: tone.text, fontSize: 14, lineHeight: 22, fontWeight: '500' }}>{label}</Text></Pressable>;
};

function Letters({ e, m, card: { what, note, all } }: { e: Employee; m: Message; card: NonNullable<ReturnType<typeof letters>> }) {
  const { send } = useStore(), tone = useTone(); useLetters();
  const go = going(e, all), one = all.length === 1, reply = (text: string) => send(e.id, text, { ask: m.ask });
  const edit = (l: Letter) => { editing.at = { e, m, l, all }; goTo('/edit'); };
  return (
    <View style={{ gap: 12 }}>
      <Text style={{ color: tone.text, fontSize: 19, lineHeight: 30, fontWeight: '700', writingDirection: 'rtl', textAlign: 'right' }}>{what}</Text>
      {!!note && <Words text={note} style={{ color: tone.sub, fontSize: 15, lineHeight: 22 }} />}
      {all.map((l) => { const no = !go.includes(l), text = now(e, l); return (
        <View key={l.n} style={{ backgroundColor: tone.box, borderRadius: 16, borderCurve: 'continuous', padding: 14, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text numberOfLines={2} style={{ flex: 1, color: no ? tone.sub : tone.text, fontSize: 15, lineHeight: 24, fontWeight: '700', writingDirection: 'rtl', textAlign: 'right' }}>{l.name}{no ? <Text style={{ fontWeight: '400' }}>، ما بينرسل</Text> : text !== l.text ? <Text style={{ color: C.dim, fontWeight: '400' }}>، عدلته</Text> : null}</Text>
            {!one && !no && <Small label="تعديل" say={`عدل رسالة ${l.name}`} onPress={() => edit(l)} />}
            {!one && <Small label={no ? 'رجّعه' : 'رفض'} say={no ? `رجع رسالة ${l.name}` : `ارفض رسالة ${l.name}`} onPress={() => drop(e, l, !no)} />}
          </View>
          {!no && <Words text={text} style={{ color: tone.text, fontSize: 16, lineHeight: 24 }} />}
        </View>
      ); })}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {go.length > 0 && <Answer main label={one ? 'إرسال' : go.length === all.length ? 'إرسال الكل' : `إرسال ${go.length}`} say={`أرسل ل${go.map((l) => l.name).join(' و')}`} onPress={() => reply(decision(e, all))} />}
        {one && <Answer label="تعديل" say={`عدل رسالة ${all[0].name}`} onPress={() => edit(all[0])} />}
        <Answer label={one ? 'رفض' : 'رفض الكل'} say={one ? `ارفض رسالة ${all[0].name}` : 'ارفض كل الرسايل'} onPress={() => reply(NO)} />
      </View>
    </View>
  );
}

export function Permit({ e, m }: { e: Employee; m: Message }) {
  const tone = useTone(), card = letters(m), lost = useStore().chats[e.id]?.some((x) => x.from === 'me' && x.ask === m.ask && x.status === 'failed');
  return <View style={{ gap: 10 }}>{card ? <Letters e={e} m={m} card={card} /> : <Consent e={e} m={m} />}{lost && <Text accessibilityRole="alert" style={{ color: tone.alert, fontSize: 14, lineHeight: 23 }}>جوابك ما وصل، اضغط مرة ثانية</Text>}</View>;
}

const parts = (text: string) => { const cut = text.indexOf('\n'); return { what: (cut < 0 ? text : text.slice(0, cut)).trim(), detail: cut < 0 ? '' : text.slice(cut).trim() }; };

function Details({ detail, peek }: { detail: string; peek?: boolean }) {
  const [open, setOpen] = useState(false), tone = useTone();
  if (!detail) return null;
  const words = open ? <Words text={detail} style={{ color: tone.text, fontSize: 15, lineHeight: 23 }} /> : <Text numberOfLines={2} style={{ color: tone.sub, fontSize: 15, lineHeight: 23, writingDirection: 'rtl' }}>{detail}</Text>;
  return (
    <View style={{ gap: 8 }}>
      {open ? <View style={{ backgroundColor: tone.box, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' }}><ScrollView nestedScrollEnabled style={{ maxHeight: 280 }} indicatorStyle={tone.ink ? 'white' : 'black'} contentContainerStyle={{ padding: 14 }}>{words}</ScrollView></View> : peek && words}
      {!(peek && detail.length < 60 && !detail.includes('\n')) && <Pressable accessibilityRole="button" accessibilityLabel={open ? 'اخف الكلام الكامل' : 'اعرض الكلام كامل'} hitSlop={12} onPress={() => { buzz(); setOpen(!open); }} style={({ pressed }) => ({ alignSelf: 'flex-start', opacity: pressed ? 0.6 : 1 })}><Text style={{ color: tone.sub, fontSize: 15, lineHeight: 24, fontWeight: '600', textDecorationLine: 'underline' }}>{open ? 'اخفه' : 'الكلام كامل'}</Text></Pressable>}
    </View>
  );
}

function Consent({ e, m }: { e: Employee; m: Message }) {
  const { send } = useStore(), { what, detail } = parts(m.text), tone = useTone();
  const risky = what.startsWith('⚠️'), name = what.replace('⚠️', '').trim(), reply = (text: string) => send(e.id, text, { ask: m.ask });
  return (
    <View style={{ gap: 12 }}>
      <Text style={{ color: risky ? tone.alert : tone.text, fontSize: 19, lineHeight: 30, fontWeight: '700', writingDirection: 'rtl', textAlign: 'right' }}>{what}</Text>
      <Details detail={detail} peek={risky || /على جهازك$/.test(what)} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Answer main label="موافق" say={`موافق، خل ${e.name} ${name}`} onPress={() => reply(YES)} />
        <Answer label="لا أوافق" say={`لا، لا تخل ${e.name} ${name}`} onPress={() => reply(NO)} />
      </View>
    </View>
  );
}

export function PermitBubble({ e, m }: { e: Employee; m: Message }) {
  const list = useStore().chats[e.id], open = openCard(list)?.id === m.id;
  const mine = list?.findLast((x) => x.from === 'me' && x.ask === m.ask && x.status !== 'failed');
  const sent = !!mine?.text.startsWith(SEND), ok = sent || mine?.text === YES;
  const end = sent ? 'وافقت على الإرسال' : ok ? 'وافقت' : mine?.text === NO ? 'ما وافقت' : mine ? 'جاوبت عليه' : list?.some((x) => x.card && x.at > m.at) ? 'جاك بعده طلب أحدث' : 'انتهى وقته';
  const card = letters(m), { what, detail } = parts(m.text);

  const full = card ? (sent ? decided(mine!.text) : card.all).map((l) => `${l.name}: ${l.text}`).join('\n\n') : detail;
  if (open) return (
    <Card style={{ marginTop: 16, gap: 8, paddingVertical: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name={e.id} size={19} color={C.onInk} /><Text style={{ flex: 1, color: C.onInk, fontSize: 14, lineHeight: 23, textAlign: 'right' }}>{`${e.name} يستأذنك`}</Text><Text style={{ color: C.mine, fontSize: 13, lineHeight: 21 }}>{clock(m.at)}</Text></View>
      <Permit e={e} m={m} />
    </Card>
  );
  return (
    <View style={{ marginTop: 16, gap: 8, borderRadius: 20, borderCurve: 'continuous', borderWidth: 1, borderColor: C.line, padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <Text style={{ flex: 1, color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{`${e.name}، ${clock(m.at)}`}</Text>
        {ok && <Icon name="check" size={16} color={C.text} bold />}<Text style={{ color: ok ? C.text : C.sub, fontSize: 13, lineHeight: 21, fontWeight: '600' }}>{end}</Text>
      </View>
      <Words text={what} style={{ color: C.text, fontSize: 15, lineHeight: 26 }} /><Details detail={full} />
    </View>
  );
}

export const simple = (m: Pick<Message, 'picks' | 'many'>) => !m.many && !!m.picks && m.picks.length < 4 && m.picks.every((x) => x.length < 19);

export const Picks = ({ picks, say, onPick }: { picks: string[]; say?: (x: string) => string; onPick: (text: string) => void }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{picks.map((x, i) => <Answer key={x} main={!i} label={x} say={say?.(x)} onPress={() => onPick(x)} />)}</View>;

export function Choices({ picks, many, who, onPick }: { picks: string[]; many?: boolean; who: string; onPick: (text: string) => void }) {
  const [on, setOn] = useState<string[]>([]), tone = useTone();
  const tap = (x: string) => { buzz(); if (!many) onPick(x); else setOn((o) => (o.includes(x) ? o.filter((y) => y !== x) : [...o, x])); };
  return (
    <View style={{ gap: 10 }}>
      <View style={{ backgroundColor: tone.box, borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden' }}>
        {picks.map((x, i) => { const yes = on.includes(x); return (
          <Pressable key={x} accessibilityRole={many ? 'checkbox' : 'button'} accessibilityState={many ? { checked: yes } : undefined} accessibilityLabel={many ? x : `جاوب ${who}: ${x}`} onPress={() => tap(x)}
            style={({ pressed }) => ({ minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderColor: tone.line, opacity: pressed ? 0.6 : 1 })}>
            {many && <View style={{ width: 24, height: 24, borderRadius: 8, borderCurve: 'continuous', borderWidth: yes ? 0 : 1.7, borderColor: tone.sub, backgroundColor: yes ? C.red : undefined, alignItems: 'center', justifyContent: 'center' }}>{yes && <Icon name="check" size={16} color={C.onRed} bold />}</View>}
            <Text style={{ flex: 1, color: tone.text, fontSize: 15, lineHeight: 25, fontWeight: '500', writingDirection: 'rtl', textAlign: 'right' }}>{x}</Text>
            {!many && <View style={{ transform: [{ scaleX: -1 }] }}><Icon name="back" size={15} color={tone.sub} /></View>}
          </Pressable>
        ); })}
      </View>
      {many && on.length > 0 && <View style={{ flexDirection: 'row' }}><Answer main label={`أرسل ${on.length}`} say={`أرسل اختيارك ل${who}`} onPress={() => onPick(picks.filter((x) => on.includes(x)).join('، '))} /></View>}
    </View>
  );
}

export function Goes({ links }: { links: Go[] }) {
  const { dial } = useCall(), tone = useTone();
  const open = ({ to }: Go) => {
    buzz();
    if (to === 'files') goTo('/files');
    else if (to.startsWith('call:')) dial(to.slice(5) as EmpId);
    else if (employee(to)) goTo(`/chat/${to}` as '/chat/[id]');
    else openLink(to);
  };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {links.filter((x) => FULL || x.to !== 'files').map((x) => (
        <Pressable key={x.label} accessibilityRole={x.to.startsWith('http') ? 'link' : 'button'} accessibilityLabel={x.label} onPress={() => open(x)} style={({ pressed }) => ({ maxWidth: '100%', minHeight: 44, borderRadius: 13, borderCurve: 'continuous', borderWidth: 1.3, borderColor: tone.ink ? '#4A4A48' : C.text, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 15, opacity: pressed ? 0.6 : 1 })}>
          <Icon name={/^(tel|call):/.test(x.to) ? 'phone' : x.to === 'files' ? 'folder' : x.to.startsWith('http') ? 'link' : 'chat'} size={17} color={tone.text} />
          <Text numberOfLines={1} style={{ flexShrink: 1, color: tone.text, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>{x.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
