import { DefaultTheme, router, Stack, ThemeProvider, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { I18nManager, View } from 'react-native';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Desktop } from '@/components/desktop';
import { FONTS } from '@/components/text';
import { CallProvider, useCall } from '@/lib/call';
import { covered, onOpened } from '@/lib/opened';
import { onShared } from '@/lib/share';
import { StoreProvider, useStore } from '@/lib/store';
import { DESK } from '@/lib/desk';
import { C } from '@/lib/theme';
import { useCloudUpdate } from '@/lib/update';

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);
const WEB = process.env.EXPO_OS === 'web', RTL = { dir: 'rtl', lang: 'ar' } as object;
if (WEB && typeof document !== 'undefined') { document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar'; }

function Screens() {
  const { ready, paired } = useStore(), [loaded, failed] = useFonts(FONTS);
  const up = ready && paired && (loaded || !!failed);
  const { dial } = useCall();
  const path = usePathname(), at = useRef(path);
  useCloudUpdate(path === '/');
  const latest = useRef(dial);
  useEffect(() => { at.current = path; latest.current = dial; }, [path, dial]);

  useEffect(() => {
    if (!up) return;
    return onOpened((emp, call) => {
      const go = () => {
        if (call) latest.current(emp);
        else if (at.current !== `/chat/${emp}`) router.navigate(`/chat/${emp}` as '/chat/[id]');
      };
      if (covered(at.current) && router.canGoBack()) { router.back(); setTimeout(go, 450); } else go();
    });
  }, [up]);

  useEffect(() => { if (up) return onShared(() => { if (at.current === '/share') router.replace('/share'); else router.push('/share'); }); }, [up]);
  if (!ready || (!loaded && !failed)) return null;
  const all = (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Protected guard={paired}>
        <Stack.Screen name="index" />

        <Stack.Screen name="chat/[id]" options={({ route }) => ({ fullScreenGestureEnabled: false, animation: (route.params as { call?: string } | undefined)?.call ? 'fade' : 'default' })} />
        <Stack.Screen name="search" />
        <Stack.Screen name="files" />
        <Stack.Screen name="alerts" />
        <Stack.Screen name="work" />
        <Stack.Screen name="fill" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="share" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="edit" options={{ presentation: 'fullScreenModal' }} />
      </Stack.Protected>
      <Stack.Protected guard={!paired}><Stack.Screen name="pair" /></Stack.Protected>
    </Stack>
  );
  return DESK ? <Desktop up={up}>{all}</Desktop> : all;
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={DefaultTheme}>
        <StoreProvider><CallProvider>{WEB ? <View {...RTL} style={{ flex: 1 }}><Screens /></View> : <Screens />}<StatusBar style="dark" /></CallProvider></StoreProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
