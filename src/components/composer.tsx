import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, useSharedValue } from 'react-native-reanimated';
import native, { FULL, MORE } from '@modules/employee-call';
import { BASE, DEMO, getToken, type Quote } from '@/lib/api';
import { BARS, useCall } from '@/lib/call';
import type { Employee } from '@/lib/employees';
import { DESK, onCommand, type Command } from '@/lib/desk';
import { MOST, pick, type Photo } from '@/lib/photo';
import { drafts, files, onDraft, write } from '@/lib/share';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { length } from '@/lib/time';
import { FileCard } from './file';
import { Icon } from './icon';
import { QuoteLine } from './quote';
import { buzz, RoundButton } from './tap';
import { Text, TextInput } from './text';
import { Wave } from './wave';

type Note = 'off' | 'on' | 'writing';
const REAL = () => !!native && !(DEMO && native.simulator);
const drop = () => { if (REAL()) native!.noteStop('', '', '', false).catch(() => {}); };
const SHOW = ['ذكرني بكرة العصر', 'أكلم المورد عن الكرتون'];
const PAUSE = 900, LONGEST = 100_000, FORGOT = 60_000;
const LONG = 7000;
const pauseFor = (ms: number) => new Promise((r) => setTimeout(r, ms));

function useNote(e: Employee, add: (text: string) => void) {
  const [note, setNote] = useState<Note>('off'), [error, setError] = useState(''), [seconds, setSeconds] = useState(0);
  const wave = useSharedValue<number[]>(Array(BARS).fill(0)), on = useRef(false), put = useRef(add);
  const part = useRef({ from: 0, voice: 0, heard: false, floor: 1 }), sending = useRef<Promise<void> | null>(null), got = useRef(0), opening = useRef<Promise<void> | null>(null), gone = useRef(false);
  useEffect(() => { put.current = add; });
  useEffect(() => { if (!error) return; const t = setTimeout(() => setError(''), 4500); return () => clearTimeout(t); }, [error]);

  const fresh = () => { part.current = { ...part.current, from: Date.now(), voice: Date.now(), heard: false }; };

  const write = (more = false) => {
    const said = REAL() ? (more ? native!.noteCut(BASE, getToken(), e.id) : native!.noteStop(BASE, getToken(), e.id, true)) : pauseFor(500).then(() => SHOW[got.current % SHOW.length]);
    const p = said.then((t) => { if (t.trim()) { got.current++; put.current(t.trim()); } }).finally(() => { if (sending.current === p) sending.current = null; });
    return (sending.current = p);
  };
  const open = async () => {
    for (let i = 0; REAL(); i++) { try { await native!.noteStart(); break; } catch (x) { if (i > 4 || !on.current) throw x; await pauseFor(80); } }
    if (gone.current) drop(); else fresh();
  };
  const why = (x: unknown, other: string) => (x instanceof Error && x.message ? x.message : other);
  const fail = (x: unknown, other: string) => { if (on.current) { on.current = false; drop(); } setNote('off'); setError(why(x, other)); };
  const start = () => { opening.current = begin(); };
  const begin = async () => {
    if (on.current || note !== 'off') return;
    on.current = true; got.current = 0; part.current.floor = 1; setError(''); setSeconds(0); setNote('on');
    try { if (REAL()) await native!.noteStart(); if (gone.current) drop(); else fresh(); } catch (x) { on.current = false; fail(x, 'ما قدرت أشغل المايك.'); }
  };

  const stop = async () => {
    if (!on.current) return true;
    on.current = false; setNote('writing');
    let ok = true;
    await opening.current?.catch(() => {});
    try { await sending.current; } catch {  }
    try { await write(); if (!got.current) setError('ما سمعت شي، جرب مرة ثانية.'); } catch (x) { if (!got.current || part.current.heard) { ok = false; setError(why(x, 'ما وصل كلامك، جرب مرة ثانية.')); } }
    setNote('off');
    return ok;
  };

  const cut = () => { const p = write(MORE); fresh(); if (!MORE) { opening.current = open(); opening.current.catch((x) => fail(x, 'المايك وقف، افتحه مرة ثانية.')); } p.catch((x) => fail(x, 'ما وصل كلامك، جرب مرة ثانية.')); };
  const hear = useRef((_: number) => {});
  useEffect(() => { hear.current = (v) => {
    const p = part.current, now = Date.now();
    p.floor = Math.min(0.08, v < p.floor ? v : p.floor * 1.01 + 0.0002);
    if (v > Math.max(0.05, p.floor * 2.5)) { p.voice = now; p.heard = true; }
    if (!on.current || sending.current) return;
    if (p.heard ? now - p.voice > PAUSE || now - p.from > LONGEST : false) cut();
    else if (!p.heard && now - p.from > FORGOT) stop();
  }; });
  useEffect(() => {
    if (note !== 'on') return;
    let bars = Array<number>(BARS).fill(0);
    const push = (v: number) => { bars = [...bars.slice(1), v ** 0.7]; wave.value = bars; hear.current(v); };
    const s = native?.addListener('onLevel', (x) => push(x.level));
    const t0 = Date.now(), fake = REAL() ? undefined : setInterval(() => push((Date.now() - t0) % 3600 < 2000 ? 0.15 + Math.random() * 0.6 : 0.01), 80);
    const t = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => { s?.remove(); clearInterval(t); clearInterval(fake); wave.value = Array(BARS).fill(0); };
  }, [note, wave]);
  useEffect(() => { gone.current = false; return () => { gone.current = true; if (on.current) { on.current = false; drop(); } }; }, []);
  return { note, error, setError, seconds, wave, start, stop };
}

export function Composer({ e, bottom, focus, quote, unquote, onOpen, onSend }: { e: Employee; bottom: number; focus: boolean; quote?: Quote; unquote: () => void; onOpen: () => void; onSend: (text: string, files: Photo[]) => void }) {
  const [text, change] = useState(() => drafts.get(e.id) ?? ''), [pics, hold] = useState<Photo[]>(() => files.get(e.id) ?? []);
  const latest = useRef(text);
  const typed = useRef(0);
  const setText = (v: string) => { latest.current = v; typed.current = v ? Date.now() : 0; change(v); write(e.id, v, v ? 700 : undefined); };

  useEffect(() => onDraft((emp) => { if (emp !== e.id) return; hold(files.get(e.id) ?? []); if (Date.now() - typed.current < 3000) return; const v = drafts.get(e.id) ?? ''; latest.current = v; change(v); }), [e.id]);
  const setPics = (p: Photo[]) => { hold(p); if (p.length) files.set(e.id, p); else files.delete(e.id); };
  const { call } = useCall();
  const { keepPhoto, photos } = useStore();
  const { note, error, setError, seconds, wave, start, stop } = useNote(e, (said) => { const was = latest.current; setText(was && !/\s$/.test(was) ? `${was} ${said}` : was + said); onOpen(); });
  const live = note !== 'off', idle = call.state === 'idle';
  useEffect(() => { if (!idle && note === 'on') stop(); }, [idle]);
  const submit = (v = text.trim()) => {
    const all = files.get(e.id) ?? [];
    if (!v && !all.length) return;
    if (v.length > LONG) return setError('الرسالة طويلة وما تنرسل. قسمها رسالتين، أو أرسلها ملف.');
    all.forEach(keepPhoto); onSend(v, all); setText(''); setPics([]);
  };
  const go = async () => { if (note === 'writing') return; if (note === 'on' && !(await stop())) return; submit(latest.current.trim()); };
  const attach = async () => { const p = await pick(MOST - pics.length); if (p.length) { setPics([...(files.get(e.id) ?? []), ...p].slice(0, MOST)); onOpen(); } };
  const box = useRef<TextInputInstance>(null);
  useEffect(() => { if (quote) box.current?.focus(); }, [quote]);

  const keys = DESK && { onKeyPress: (x: { nativeEvent: object; preventDefault(): void }) => { const k = x.nativeEvent as KeyboardEvent; if (k.key === 'Enter' && !k.shiftKey && !k.isComposing) { x.preventDefault(); go(); } } };
  const act = useRef<Record<Command, () => unknown>>({ mic: () => {}, attach: () => {}, focus: () => {}, back: () => false });
  useEffect(() => { act.current = { mic: () => { if (!idle) return; if (note === 'on') stop(); else if (note === 'off') start(); }, attach: () => { if (pics.length < MOST) attach(); else setError(`أكثر شي ${MOST} مرفقات في الرسالة.`); }, focus: () => box.current?.focus(), back: () => { if (note === 'on') { stop(); return true; } if (quote) { unquote(); return true; } return false; } }; });
  useEffect(() => onCommand((what) => act.current[what]?.()), []);
  const full = !!text.trim() || pics.length > 0;
  const send = <RoundButton label="إرسال" size={58} color={C.ink} disabled={note === 'writing' || (!full && !seconds)} onPress={go}><Icon name="up" size={24} color={C.onInk} /></RoundButton>;
  const talk = (size: number, color?: string) => <RoundButton label={note === 'on' ? 'وقّف المايك' : 'تكلم وينكتب كلامك'} size={size} color={note === 'on' ? C.red : color} selected={note === 'on'} disabled={note === 'writing'} onPress={() => { if (note === 'on') stop(); else start(); }}><Icon name="mic" size={size > 50 ? 25 : 22} color={note === 'on' ? '#fff' : C.onInk} /></RoundButton>;
  const mic = FULL && idle, field = full || live || !mic;
  return (
    <View style={{ paddingTop: 8, paddingBottom: bottom, gap: 8 }}>
      {!!error && <Animated.View entering={FadeInDown.duration(180)} exiting={FadeOut}><Text accessibilityRole="alert" style={{ color: C.alert, fontSize: 14, lineHeight: 23, textAlign: 'center', paddingHorizontal: 20 }}>{error}</Text></Animated.View>}
      {live && (
        <Animated.View entering={FadeInDown.duration(180)} exiting={FadeOut.duration(120)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 26, minHeight: 30 }}>
          {note === 'on' ? <><Text accessibilityLiveRegion="polite" style={{ color: C.alert, fontSize: 13.5, lineHeight: 22, fontWeight: '500' }}>تكلم، وكلامك ينكتب</Text><View style={{ flex: 1 }}><Wave wave={wave} color={C.text} height={22} /></View><Text accessibilityLabel={`يسجل ${length(seconds)}`} style={{ color: C.sub, fontSize: 13.5, lineHeight: 22, fontVariant: ['tabular-nums'] }}>{length(seconds)}</Text></>
            : <><ActivityIndicator color={C.text} /><Text accessibilityLiveRegion="polite" style={{ color: C.sub, fontSize: 13.5, lineHeight: 22 }}>يكتب آخر كلامك…</Text></>}
        </Animated.View>
      )}
      {quote && <Animated.View entering={FadeInDown.duration(180)} style={{ paddingStart: 22, paddingEnd: 14 }}><QuoteLine q={quote} who={quote.mine ? 'ترد على كلامك' : `ترد على ${e.name}`} drop={unquote} /></Animated.View>}
      {pics.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingHorizontal: 22, paddingTop: 10, alignItems: 'center' }}>{pics.map((photo) => (
        <View key={photo.id}>
          <Animated.View entering={FadeInDown.duration(200)}>{photo.name ? <FileCard name={photo.name} /> : <Image source={photos[photo.id] ?? photo.uri} contentFit="cover" style={{ width: 92, height: 92, borderRadius: 18 }} />}</Animated.View>
          <Pressable accessibilityRole="button" accessibilityLabel={photo.name ? 'شيل الملف' : 'شيل الصورة'} hitSlop={10} onPress={() => { buzz(); if (MORE) native?.forget(photo.id).catch(() => {}); setPics(pics.filter((x) => x.id !== photo.id)); }} style={{ position: 'absolute', top: -8, end: -8, width: 28, height: 28, borderRadius: 14, backgroundColor: C.ink, borderWidth: 2, borderColor: C.bg, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={13} color={C.onInk} bold /></Pressable>
        </View>
      ))}</ScrollView>}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 14 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', backgroundColor: C.ink, borderRadius: 29, borderCurve: 'continuous', padding: 6 }}>
          <TextInput ref={box} value={text} onChangeText={setText} onFocus={onOpen} autoFocus={focus || DESK} {...keys} multiline rows={process.env.EXPO_OS === 'web' ? 1 : undefined} placeholder={`اكتب ل${e.name}`} placeholderTextColor={C.dim} accessibilityLabel={`رسالة ل${e.name}`} selectionColor={C.red}
            style={{ flex: 1, minWidth: 0, minHeight: 46, maxHeight: 150, color: C.onInk, fontSize: 15.5, lineHeight: 25, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, textAlign: 'right', writingDirection: 'rtl' }} />
          {mic && field && talk(46)}
          {FULL && <RoundButton label="أرسل ملف أو صورة" size={46} disabled={pics.length >= MOST} onPress={attach}><Icon name="plus" size={24} color={C.onInk} /></RoundButton>}
        </View>
        {field ? send : talk(58, C.ink)}
      </View>
    </View>
  );
}
