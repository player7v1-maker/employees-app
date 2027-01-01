import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { FULL } from '@modules/employee-call';
import { useCall } from '@/lib/call';
import type { Employee } from '@/lib/employees';
import { C, WHO } from '@/lib/theme';
import { Icon, type IconName } from './icon';
import { buzz } from './tap';
import { Text } from './text';
import { Voice as Pills } from './wave';

export type Voice = ReturnType<typeof useVoice>;
export function useVoice(e: Employee, tip?: string, typing?: boolean) {
  const { call, sendNow, hold, hush, mute } = useCall();
  const [sent, setSent] = useState(false), [holding, setHolding] = useState(false), [note, setNote] = useState(''), [idle, setIdle] = useState(false);
  const now = call.state, muted = !!call.muted && now === 'listening' && !holding, unsent = !!call.unsent && !call.hearing;

  const busy = now === 'connecting' || now === 'thinking' || (sent && now === 'listening');
  const his = now === 'speaking' && !holding, held = now === 'held', mine = !busy && !his && !held && !muted;
  const live = holding || (mine && (!!call.hearing || !FULL));

  const changed = useRef(0), job = `${busy}${his}${muted}`;
  useEffect(() => { changed.current = Date.now(); }, [job]);
  useEffect(() => { if (now !== 'listening') { setSent(false); setNote(''); } }, [now]);
  useEffect(() => { if (tip) setNote(tip); }, [tip]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 3200); return () => clearTimeout(t); }, [note]);
  useEffect(() => { setIdle(false); if (!mine || live) return; const t = setTimeout(() => setIdle(true), 7000); return () => clearTimeout(t); }, [mine, live]);

  useEffect(() => { if (!sent) return; const t = setTimeout(() => { setSent(false); setNote('ما سمعت شي، تكلم وأرسل'); }, FULL ? 900 : 1400); return () => clearTimeout(t); }, [sent]);

  const stop = now === 'thinking' && !holding && FULL;
  const tap = () => {

    if (stop) { if (Date.now() - changed.current > 900) { buzz(); hush(); } return; }
    if (busy || held || Date.now() - changed.current < 500) return;
    if (muted) { buzz(); return mute(false); }
    if (his) { if (FULL) { buzz(); hush(); } return; }
    if (process.env.EXPO_OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSent(true); sendNow();
  };
  const press = (on: boolean) => {
    if (on === holding || (on && (!FULL || held || now === 'connecting'))) return;
    if (process.env.EXPO_OS === 'ios') Haptics.impactAsync(on ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium);
    setHolding(on); hold(on);
    if (!on) setSent(true);
  };

  const text = holding ? 'تكلم، وأول ما تفك أرسل'
    : note && !busy ? note
    : held ? FULL ? 'واقفة مؤقتًا، وترجع لحالها' : 'واقفة مؤقتًا'
    : now === 'connecting' ? 'يتصل…'
    : busy ? call.doing ? `${call.doing}…` : 'يفكر…'
    : his ? 'يتكلم'
    : typing && muted ? 'تكتب، والمايك مقفول'
    : muted ? 'المايك مكتوم'
    : unsent ? 'كلامك ما وصل'
    : call.hearing ? (call.manual ? 'أسمعك، وأرسل إذا خلصت' : 'أسمعك')
    : !FULL ? 'أسمعك، وأرسل إذا خلصت'
    : idle ? 'كلامك طويل؟ اضغط مطولًا' : 'تكلم، أسمعك';
  const hint = stop ? `وقّف ${e.name}` : muted ? 'فك الكتم' : his ? `سكّت ${e.name} ويسمعك` : unsent ? 'أعد إرسال كلامك' : 'أرسل كلامك الحين';

  const icon: IconName | undefined = stop ? 'x' : muted ? 'micOff' : his && FULL ? 'hand' : unsent || holding || (live && (call.manual || !FULL)) ? 'up' : undefined;
  const alert = muted || (unsent && mine) || holding;
  return { e, text, hint, icon, tap, press, busy, his, held, muted, holding, alert, stop };
}

export function VoicePill({ v, reading, onStop }: { v: Voice;  reading?: boolean; onStop?: () => void }) {
  const { wave } = useCall();
  const grow = useSharedValue(1);
  useEffect(() => { grow.value = withSpring(v.holding ? 1.06 : 1, { damping: 14, stiffness: 260 }); }, [v.holding, grow]);
  const body = useAnimatedStyle(() => ({ transform: [{ scale: grow.value }] }));
  const icon = reading ? 'x' : v.icon, { a, b } = WHO[v.e.id];
  return (
    <Animated.View entering={FadeIn.duration(200)} style={body}>
      <Pressable accessibilityRole="button" accessibilityLabel={reading ? 'وقّف القراية' : !v.stop && (v.busy || v.held || (v.his && !FULL)) ? v.text : v.hint} accessibilityHint={!reading && FULL ? 'ضغطة مطولة: تتكلم براحتك، وأول ما تفك ينرسل' : undefined} delayLongPress={260} pressRetentionOffset={400}
        onPress={reading ? () => { buzz(); onStop?.(); } : v.tap} onLongPress={reading ? undefined : () => v.press(true)} onPressOut={reading ? undefined : () => v.press(false)}
        style={({ pressed }) => ({ height: 46, borderRadius: 23, borderCurve: 'continuous', backgroundColor: a, backgroundImage: `linear-gradient(100deg, ${a}, ${b})`, padding: 1.5, opacity: pressed && !v.holding ? 0.75 : 1 })}>
        <View style={{ height: 43, borderRadius: 21.5, borderCurve: 'continuous', backgroundColor: v.holding ? a : C.solid, flexDirection: 'row', alignItems: 'center', gap: 8, paddingStart: icon ? 12 : 15, paddingEnd: 15 }}>
        {icon && <Animated.View key={icon} entering={FadeIn.duration(140)} exiting={FadeOut.duration(90)} pointerEvents="none"><Icon name={icon} size={17} color={v.alert ? C.alert : C.text} bold={icon === 'up' || icon === 'x'} /></Animated.View>}
        <View pointerEvents="none"><Pills wave={wave} id={v.e.id} busy={v.busy} his={v.his || !!reading} off={v.muted || v.held} /></View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function Asks({ e, onAsk, pad = 14 }: { e: Employee; onAsk: (text: string) => void; pad?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: pad }}>
      {e.asks.map(([label, text]) => (
        <Pressable key={label} accessibilityRole="button" accessibilityLabel={text} onPress={() => { buzz(); onAsk(text); }} style={({ pressed }) => ({ minHeight: 44, borderRadius: 24, borderCurve: 'continuous', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: C.card, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ color: C.text, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>{label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
