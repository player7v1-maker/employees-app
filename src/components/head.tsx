import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCall } from '@/lib/call';
import { useLayout } from '@/lib/desk';
import { C } from '@/lib/theme';
import { CallBar } from './call-bar';
import { Icon } from './icon';
import { buzz, RoundButton } from './tap';
import { Text } from './text';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export function Head({ title, sub, back = 'رجوع', children }: { title?: string; sub?: string; back?: string; children?: ReactNode }) {
  const inset = useSafeAreaInsets(), { call } = useCall(), { wide } = useLayout();
  return (
    <>
      <CallBar top={inset.top} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: (call.state === 'idle' ? inset.top : 0) + 4, paddingBottom: 10, paddingStart: 6, paddingEnd: title ? 20 : 14, borderBottomWidth: 1, borderColor: C.line }}>
        {wide ? <View style={{ width: 14 }} /> : <RoundButton label={back} onPress={goBack}><Icon name="back" size={24} color={C.text} /></RoundButton>}
        {children ?? <View style={{ flex: 1, minWidth: 0, minHeight: 50, justifyContent: 'center' }}>
          <Text accessibilityRole="header" numberOfLines={2} style={{ color: C.text, fontSize: 19, lineHeight: 30, fontWeight: '700', textAlign: 'right' }}>{title}</Text>
          {!!sub && <Text numberOfLines={1} style={{ color: C.sub, fontSize: 13, lineHeight: 20, textAlign: 'right' }}>{sub}</Text>}
        </View>}
      </View>
    </>
  );
}

export const Title = ({ children, n, more, flush }: { children: string; n?: number; more?: ReactNode; flush?: boolean }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 28, paddingHorizontal: flush ? 0 : 20 }}>
    <Text accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, color: C.text, fontSize: 17, lineHeight: 28, fontWeight: '700', textAlign: 'right' }}>{children}</Text>
    {!!n && <View style={{ height: 22, minWidth: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.onRed, fontSize: 12.5, lineHeight: 20, fontWeight: '700' }}>{n}</Text></View>}
    {!!more && <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 18 }}>{more}</View>}
  </View>
);

export const More = ({ label, say, onPress, red, plain }: { label: string; say?: string; onPress: () => void; red?: boolean; plain?: boolean }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={say ?? label} hitSlop={12} onPress={() => { buzz(); onPress(); }} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({ flexDirection: 'row', alignItems: 'center', gap: 3, opacity: pressed || hovered ? 0.6 : 1 })}>
    <Text numberOfLines={1} style={{ color: red ? C.alert : C.sub, fontSize: 13.5, lineHeight: 22, fontWeight: '500' }}>{label}</Text>{!plain && <Icon name="next" size={13} color={red ? C.alert : C.sub} bold />}
  </Pressable>
);
