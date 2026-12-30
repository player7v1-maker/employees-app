import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { FULL } from '@modules/employee-call';
import { useCall } from '@/lib/call';
import type { Employee } from '@/lib/employees';
import { useRoom } from '@/lib/desk';
import { C } from '@/lib/theme';
import { Icon, type IconName } from './icon';
import { buzz } from './tap';
import { Text } from './text';
import { WaveLine } from './wave';

export function Dock({ e, tip, compact }: { e: Employee; tip?: string; compact?: boolean }) {
  const { call, wave, sendNow, hold, hush, mute } = useCall();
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

  const tap = () => {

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
    : his ? `${e.name} يتكلم`
    : muted ? 'المايك مكتوم، ما أسمعك'
    : unsent ? 'كلامك ما وصل'
    : call.hearing ? (call.manual ? 'أسمعك، وأرسل إذا خلصت' : 'أسمعك')
    : !FULL ? 'أسمعك، وأرسل إذا خلصت'
    : idle ? 'كلامك طويل؟ اضغط مطولًا' : 'تكلم، أسمعك';
  const [label, icon, hint]: [string, IconName, string] = muted ? ['افتحه', 'mic', 'فك الكتم'] : his ? ['قاطعه', 'hand', `سكّت ${e.name} ويسمعك`] : unsent ? ['أعده', 'up', 'أعد إرسال كلامك'] : ['أرسل', 'up', 'أرسل كلامك الحين'];
  const bright = live || muted || (unsent && mine);

  const { width: w, height: h } = useRoom(), width = w - 28, height = compact ? 26 : h < 700 ? 64 : 104;
  const grow = useSharedValue(1);
  useEffect(() => { grow.value = withSpring(holding ? 1.02 : 1, { damping: 14, stiffness: 260 }); }, [holding, grow]);
  const body = useAnimatedStyle(() => ({ transform: [{ scale: grow.value }] }));
  const pill = { minHeight: 44, minWidth: 92, paddingHorizontal: 16, borderRadius: 14, borderCurve: 'continuous', flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center' } as const;

  return (
    <Animated.View style={[{ marginHorizontal: 14 }, body]}>
      <Pressable accessible={now !== 'thinking'} accessibilityRole="button" accessibilityLabel={busy || held || (his && !FULL) ? text : hint} accessibilityHint={FULL ? 'ضغطة مطولة: تتكلم براحتك، وأول ما تفك ينرسل' : undefined} accessibilityLiveRegion="polite" delayLongPress={260} pressRetentionOffset={400}
        onPress={tap} onLongPress={() => press(true)} onPressOut={() => press(false)}
        style={({ pressed }) => ({ backgroundColor: C.ink, borderRadius: 24, borderCurve: 'continuous', overflow: 'hidden', opacity: pressed && !holding ? 0.9 : 1 })}>
        <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: compact ? 48 : 64, paddingStart: 20, paddingEnd: 12, paddingTop: compact ? 6 : 10, paddingBottom: compact ? 0 : 4 }}>
          <View pointerEvents="none" style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: unsent && mine && !note ? C.alertInk : C.onInk, fontSize: 15, lineHeight: 25, writingDirection: 'rtl', textAlign: 'right' }}>{text}</Text></View>
          {now === 'thinking' && !holding ? FULL && (
            <Animated.View key="stop" entering={FadeIn.delay(700).duration(200)} exiting={FadeOut.duration(80)}>
              <Pressable accessibilityRole="button" accessibilityLabel={`وقّف ${e.name}`} hitSlop={14} onPress={() => { if (Date.now() - changed.current > 900) { buzz(); hush(); } }}
                style={({ pressed }) => [pill, { backgroundColor: C.key, opacity: pressed ? 0.6 : 1 }]}><Text style={{ color: C.onInk, fontSize: 15, lineHeight: 24, fontWeight: '500' }}>وقّفه</Text></Pressable>
            </Animated.View>
          ) : !busy && !held && (FULL || !his) ? (
            <Animated.View key="send" pointerEvents="none" entering={FadeIn.duration(160)} style={[pill, { backgroundColor: bright ? C.onInk : C.key }]}>
              <Text style={{ color: bright ? C.ink : C.onInk, fontSize: 15, lineHeight: 24, fontWeight: '700' }}>{label}</Text><Icon name={icon} size={19} color={bright ? C.ink : C.onInk} />
            </Animated.View>
          ) : null}
        </View>
        <View pointerEvents="none" style={{ paddingBottom: compact ? 6 : 10 }}><WaveLine wave={wave} busy={busy} lit={live || his} width={width} height={height} /></View>
      </Pressable>
    </Animated.View>
  );
}

export function Asks({ e, onAsk, pad = 14, ink }: { e: Employee; onAsk: (text: string) => void; pad?: number; ink?: boolean }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: pad }}>
      {e.asks.map(([label, text]) => (
        <Pressable key={label} accessibilityRole="button" accessibilityLabel={text} onPress={() => { buzz(); onAsk(text); }} style={({ pressed }) => ({ minHeight: 44, borderRadius: 14, borderCurve: 'continuous', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: ink ? C.key : C.card, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ color: ink ? C.onInk : C.text, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>{label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
