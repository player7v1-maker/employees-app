import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sky } from '@/components/sky';
import { Head } from '@/components/head';
import { Store, Top, useShopNear } from '@/components/shop';
import { useLayout } from '@/lib/desk';
import { C } from '@/lib/theme';

export default function Shop() {
  const inset = useSafeAreaInsets(), { wide, room } = useLayout(), two = wide && room >= 880; useShopNear();
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}><Sky />
      <Head title="متجري" />
      <ScrollView contentContainerStyle={{ alignItems: 'center', paddingHorizontal: two ? 36 : wide ? 24 : 14, paddingTop: 14, paddingBottom: inset.bottom + 32 }}><View style={{ width: '100%', maxWidth: 1120, gap: 14 }}><Top most={wide ? 6 : 3} /><Store two={two} title="الأرقام" /></View></ScrollView>
    </View>
  );
}
