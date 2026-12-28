import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FULL } from '@modules/employee-call';
import { useCall } from '@/lib/call';
import { EMPLOYEES } from '@/lib/employees';
import { useLayout } from '@/lib/desk';
import { C } from '@/lib/theme';
import { Icon, type IconName } from './icon';
import { buzz, RoundButton } from './tap';
import { Text } from './text';

type Tab = 'home' | 'files' | 'search';
const TABS: { id: Tab; icon: IconName; name: string; say: string }[] = [
  { id: 'home', icon: 'home', name: 'الرئيسية', say: 'الرئيسية' }, { id: 'files', icon: 'folder', name: 'الملفات', say: 'أرشيف الملفات' }, { id: 'search', icon: 'search', name: 'البحث', say: 'ابحث في المحادثات' },
];

export const NAV = 88;

export const useNav = () => (useLayout().wide ? 0 : NAV);

export function Nav({ now }: { now: Tab }) {
  const inset = useSafeAreaInsets(), { dial } = useCall(), [boss] = EMPLOYEES;
  const go = (to: Tab) => { if (to === now) return; buzz(); if (to === 'home') { if (router.canGoBack()) router.back(); else router.replace('/'); } else if (now === 'home') router.push(`/${to}`); else router.replace(`/${to}`); };
  const bottom = Math.max(inset.bottom - 8, 12);
  if (useLayout().wide) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', bottom: 0, start: 0, end: 0, paddingHorizontal: 14, paddingBottom: bottom, paddingTop: 34, flexDirection: 'row', justifyContent: 'space-between' }}>
      <LinearGradient pointerEvents="none" colors={['#DAD9D400', C.bg]} locations={[0, 0.28]} style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }} />
      <View accessibilityRole="tablist" style={{ height: 62, borderRadius: 31, backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', padding: 6, gap: 4 }}>
        {TABS.filter((t) => FULL || t.id !== 'files').map((t) => { const on = t.id === now; return (
          <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.say} accessibilityState={{ selected: on }} onPress={() => go(t.id)} style={({ pressed }) => ({ height: 50, minWidth: 58, borderRadius: 25, paddingHorizontal: on ? 18 : 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: on ? C.onInk : undefined, opacity: pressed && !on ? 0.6 : 1 })}>
            <Icon name={t.icon} size={22} color={on ? C.ink : C.onInk} />{on && <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ color: C.ink, fontSize: 14, lineHeight: 23, fontWeight: '500' }}>{t.name}</Text>}
          </Pressable>
        ); })}
      </View>
      <RoundButton label={`اتصل على ${boss.name}`} size={62} color={C.ink} onPress={() => dial(boss.id)}><Icon name="phone" size={24} color={C.onInk} /></RoundButton>
    </View>
  );
}
