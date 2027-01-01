import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import native, { FULL, MORE } from '@modules/employee-call';
import type { Quote } from '@/lib/api';
import { useCall } from '@/lib/call';
import type { Employee } from '@/lib/employees';
import { DESK, onCommand, type Command } from '@/lib/desk';
import { useNote } from '@/lib/note';
import { MOST, pick, type Photo } from '@/lib/photo';
import { drafts, files, onDraft, write } from '@/lib/share';
import { useStore } from '@/lib/store';
import { C, WHO } from '@/lib/theme';
import { length } from '@/lib/time';
import { FileCard } from './file';
import { Icon } from './icon';
import { QuoteLine } from './quote';
import { buzz, RoundButton } from './tap';
import { Text, TextInput } from './text';
import { Wave } from './wave';

const LONG = 7000;

export type Line = { muted: boolean; mute: () => void; end: () => void; onType: (yes: boolean) => void;  speaker?: { on: boolean; flip: () => void } };
export function Composer({ e, bottom, focus, still, quote, unquote, onOpen, onSend, line, reading, speak }: { e: Employee;  speak?: boolean; bottom: number; focus: boolean;  still?: boolean; quote?: Quote; unquote: () => void; onOpen: () => void; onSend: (text: string, files: Photo[]) => void; line?: Line;  reading?: () => void }) {
  const [text, change] = useState(() => drafts.get(e.id) ?? ''), [pics, hold] = useState<Photo[]>(() => files.get(e.id) ?? []);
  const tone = C.text, { a, b } = WHO[e.id];
  const latest = useRef(text);
  const typed = useRef(0);
  const setText = (v: string) => { latest.current = v; typed.current = v ? Date.now() : 0; change(v); write(e.id, v, v ? 700 : undefined); typeNow.current(!!v.trim()); };
  const typeNow = useRef((_: boolean) => {});

  useEffect(() => onDraft((emp) => { if (emp !== e.id) return; hold(files.get(e.id) ?? []); if (Date.now() - typed.current < 3000) return write(e.id, latest.current, 700);  const v = drafts.get(e.id) ?? ''; latest.current = v; change(v); }), [e.id]);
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
  const attach = async () => { const p = await pick(line ? MOST : MOST - pics.length); if (p.length && line) { p.forEach(keepPhoto); return onSend('', p); } if (p.length) { setPics([...(files.get(e.id) ?? []), ...p].slice(0, MOST)); onOpen(); } };
  const box = useRef<TextInputInstance>(null);
  useEffect(() => { if (quote) box.current?.focus(); }, [quote]);

  const keys = DESK && { onKeyPress: (x: { nativeEvent: object; preventDefault(): void }) => { const k = x.nativeEvent as KeyboardEvent; if (k.key === 'Enter' && !k.shiftKey && !k.isComposing) { x.preventDefault(); go(); } } };
  const act = useRef<Record<Command, () => unknown>>({ mic: () => {}, attach: () => {}, focus: () => {}, back: () => false });
  useEffect(() => { act.current = { mic: () => { if (!idle) return; if (note === 'on') stop(); else if (note === 'off') start(); }, attach: () => { if (pics.length < MOST) attach(); else setError(`أكثر شي ${MOST} مرفقات في الرسالة.`); }, focus: () => box.current?.focus(), back: () => { if (note === 'on') { stop(); return true; } if (quote) { unquote(); return true; } return false; } }; });
  useEffect(() => onCommand((what) => act.current[what]?.()), []);
  useEffect(() => { if (!speak || !FULL) return; const t = setTimeout(() => act.current.mic(), 450); return () => clearTimeout(t); }, []);
  const full = !!text.trim() || pics.length > 0;
  const send = <RoundButton label="إرسال" size={58} color={C.ink} disabled={note === 'writing' || (!full && !seconds)} onPress={go}><Icon name="up" size={24} color={C.onInk} /></RoundButton>;
  const talk = (size: number, color?: string) => <RoundButton label={note === 'on' ? 'وقّف المايك' : 'تكلم وينكتب كلامك'} size={size} color={note === 'on' ? C.red : color} selected={note === 'on'} disabled={note === 'writing'} onPress={() => { if (note === 'on') stop(); else if (reading && !idle) { reading(); setTimeout(start, 700); } else start(); }}><Icon name="mic" size={size > 50 ? 25 : 22} color={note === 'on' || color ? C.onInk : tone} /></RoundButton>;
  const mic = FULL && (idle || !!reading), field = full || live || (!mic && !line);

  const shut = line && <RoundButton label={line.muted ? 'فك الكتم' : 'كتم المايك'} size={46} selected={line.muted} color={line.muted ? C.ink : undefined} onPress={line.mute}><Icon name={line.muted ? 'micOff' : 'mic'} size={22} color={line.muted ? C.onInk : tone} /></RoundButton>;
  const loud = line?.speaker && <RoundButton label="السماعة الخارجية" size={46} selected={line.speaker.on} color={line.speaker.on ? C.ink : undefined} onPress={line.speaker.flip}><Icon name="speaker" size={22} color={line.speaker.on ? C.onInk : tone} /></RoundButton>;
  const hang = line && <RoundButton label="إنهاء المكالمة" size={58} color={C.red} onPress={line.end}><Icon name="hangup" size={27} color={C.onRed} /></RoundButton>;
  const typing = useRef(false);
  typeNow.current = (yes: boolean) => { if (!line || typing.current === yes) return; typing.current = yes; line.onType(yes); };
  useEffect(() => { if (!line) typing.current = false; }, [!line]);
  return (
    <View style={{ paddingTop: 8, paddingBottom: bottom, gap: 8 }}>
      {!!error && <Animated.View entering={FadeInDown.duration(180)} exiting={FadeOut}><Text accessibilityRole="alert" style={{ color: C.alert, fontSize: 14, lineHeight: 23, textAlign: 'center', paddingHorizontal: 20 }}>{error}</Text></Animated.View>}
      {live && (
        <Animated.View entering={FadeInDown.duration(180)} exiting={FadeOut.duration(120)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 26, minHeight: 30 }}>
          {note === 'on' ? <><Text accessibilityLiveRegion="polite" style={{ color: b, fontSize: 13.5, lineHeight: 22, fontWeight: '500' }}>تكلم، وكلامك ينكتب</Text><View style={{ flex: 1 }}><Wave wave={wave} color={b} height={34} /></View><Text accessibilityLabel={`يسجل ${length(seconds)}`} style={{ color: C.sub, fontSize: 13.5, lineHeight: 22, fontVariant: ['tabular-nums'] }}>{length(seconds)}</Text></>
            : <><ActivityIndicator color={C.text} /><Text accessibilityLiveRegion="polite" style={{ color: C.sub, fontSize: 13.5, lineHeight: 22 }}>يكتب آخر كلامك…</Text></>}
        </Animated.View>
      )}
      {quote && <Animated.View entering={FadeInDown.duration(180)} style={{ paddingStart: 22, paddingEnd: 14 }}><QuoteLine q={quote} who={quote.mine ? 'ترد على كلامك' : `ترد على ${e.name}`} drop={unquote} /></Animated.View>}
      {pics.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingHorizontal: 22, paddingTop: 10, alignItems: 'center' }}>{pics.map((photo) => (
        <View key={photo.id}>
          <Animated.View entering={FadeInDown.duration(200)}>{photo.name ? <FileCard name={photo.name} /> : <Image source={photos[photo.id] ?? photo.uri} contentFit="cover" style={{ width: 92, height: 92, borderRadius: 18 }} />}</Animated.View>
          <Pressable accessibilityRole="button" accessibilityLabel={photo.name ? 'شيل الملف' : 'شيل الصورة'} hitSlop={10} onPress={() => { buzz(); if (MORE) native?.forget(photo.id).catch(() => {}); setPics(pics.filter((x) => x.id !== photo.id)); }} style={{ position: 'absolute', top: -8, end: -8, width: 28, height: 28, borderRadius: 14, backgroundColor: C.ink, borderWidth: 2, borderColor: C.solid, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={13} color={C.onInk} bold /></Pressable>
        </View>
      ))}</ScrollView>}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 14 }}>

        <View style={{ flex: 1, backgroundColor: a, backgroundImage: `linear-gradient(100deg, ${a}, ${b})`, borderRadius: 29, borderCurve: 'continuous', padding: 1.5 }}><View style={{ flexDirection: 'row', alignItems: 'flex-end', backgroundColor: C.solid, borderRadius: 27.5, borderCurve: 'continuous', padding: 4.5 }}>
          <TextInput ref={box} value={text} onChangeText={setText} onFocus={onOpen} onBlur={() => typeNow.current(false)} autoFocus={!still && (focus || DESK)} {...keys} multiline rows={process.env.EXPO_OS === 'web' ? 1 : undefined} placeholder={`اكتب ل${e.name}`} placeholderTextColor={C.sub} accessibilityLabel={`رسالة ل${e.name}`} selectionColor={C.live}
            style={{ flex: 1, minWidth: 0, minHeight: 46, maxHeight: 150, color: tone, fontSize: 15.5, lineHeight: 25, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, textAlign: 'right', writingDirection: 'rtl' }} />
          {mic && field && talk(46)}
          {shut}
          {loud}
          {FULL && <RoundButton label="أرسل ملف أو صورة" size={46} disabled={pics.length >= MOST} onPress={attach}><Icon name="plus" size={24} color={tone} /></RoundButton>}
        </View></View>
        {field ? send : hang || talk(58, C.ink)}
      </View>
    </View>
  );
}
