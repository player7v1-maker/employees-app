import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCall } from '@/lib/call';
import { useLayout } from '@/lib/desk';
import { C } from '@/lib/theme';
import { CallBar } from './call-bar';
import { Icon } from './icon';
import { RoundButton } from './tap';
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

export const Title = ({ children }: { children: string }) => <Text accessibilityRole="header" style={{ color: C.text, fontSize: 15, lineHeight: 25, fontWeight: '700', paddingHorizontal: 20, textAlign: 'right' }}>{children}</Text>;
