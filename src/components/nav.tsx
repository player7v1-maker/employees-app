import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FULL } from '@modules/employee-call';
import { useCall } from '@/lib/call';
import { EMPLOYEES } from '@/lib/employees';
import { useLayout } from '@/lib/desk';
import { C } from '@/lib/theme';
import { Icon, type IconName } from './icon';
import { RoundButton, tock } from './tap';
import { Text } from './text';
import { goTo } from '@/lib/go';

type Tab = 'home' | 'files' | 'search';
const TABS: { id: Tab; icon: IconName; name: string; say: string }[] = [
  { id: 'home', icon: 'home', name: 'الرئيسية', say: 'الرئيسية' }, { id: 'files', icon: 'folder', name: 'الملفات', say: 'أرشيف الملفات' }, { id: 'search', icon: 'search', name: 'البحث', say: 'ابحث في المحادثات' },
];
let was: Tab = 'home';

export const NAV = 88;

export const useNav = () => (useLayout().wide ? 0 : NAV);

export function Nav({ now }: { now: Tab }) {
  const inset = useSafeAreaInsets(), { dial } = useCall(), [boss] = EMPLOYEES;
  const go = (to: Tab) => { if (to === now) return; tock(); if (to === 'home') { if (router.canGoBack()) router.back(); else router.replace('/'); } else if (now === 'home') goTo(`/${to}`); else router.replace(`/${to}`); };
  const bottom = Math.max(inset.bottom - 8, 12);

  const box = useRef<Partial<Record<Tab, { x: number; w: number }>>>({}), all = useRef(0), x = useSharedValue(0), w = useSharedValue(0), [moves, setMoves] = useState(false), stop = useRef<ReturnType<typeof setTimeout>>(undefined);
  const slide = useCallback(() => {
    const a = box.current[was], b = box.current[now]; if (!all.current || !b) return;
    if (a && was !== now) { x.value = a.x + a.w - all.current; w.value = a.w; const t = { duration: 280, easing: Easing.out(Easing.cubic) }; x.value = withTiming(b.x + b.w - all.current, t); w.value = withTiming(b.w, t); setMoves(true); clearTimeout(stop.current); stop.current = setTimeout(() => setMoves(false), 320); }
    was = now;
  }, [now, x, w]);
  useFocusEffect(useCallback(() => { slide(); }, [slide])); useEffect(() => () => clearTimeout(stop.current), []);
  const pill = useAnimatedStyle(() => ({ width: w.value, transform: [{ translateX: x.value }] })), tabs = TABS.filter((t) => FULL || t.id !== 'files');
  if (useLayout().wide) return null;
  return (
    <View style={{ position: 'absolute', bottom: 0, start: 0, end: 0, paddingHorizontal: 14, paddingBottom: bottom, paddingTop: 10, backgroundColor: C.bg, borderTopWidth: 1, borderColor: C.line, flexDirection: 'row', justifyContent: 'space-between' }}>
      <View accessibilityRole="tablist" onLayout={(e) => { all.current = e.nativeEvent.layout.width; if (Object.keys(box.current).length === tabs.length) slide(); }} style={{ height: 62, borderRadius: 31, backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', padding: 6, gap: 4 }}>
        {moves && <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 6, start: 0, height: 50, borderRadius: 25, backgroundColor: C.onInk }, pill]} />}
        {tabs.map((t) => { const on = t.id === now; return (
          <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.say} accessibilityState={{ selected: on }} onPress={() => go(t.id)} onLayout={(e) => { box.current[t.id] = { x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width }; if (Object.keys(box.current).length === tabs.length) slide(); }} style={({ pressed }) => ({ height: 50, minWidth: 58, borderRadius: 25, paddingHorizontal: on ? 18 : 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: on && !moves ? C.onInk : undefined, opacity: pressed && !on ? 0.6 : 1 })}>
            <Icon name={t.icon} size={22} color={on ? C.ink : C.onInk} />{on && <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ color: C.ink, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>{t.name}</Text>}
          </Pressable>
        ); })}
      </View>
      <RoundButton label={`اتصل على ${boss.name}`} size={62} color={C.ink} onPress={() => dial(boss.id)}><Icon name="phone" size={24} color={C.onInk} /></RoundButton>
    </View>
  );
}
