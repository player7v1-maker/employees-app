import { DefaultTheme, router, Stack, ThemeProvider, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { I18nManager, View } from 'react-native';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { InApp } from '@/components/inapp';
import { Desktop } from '@/components/desktop';
import { FONTS } from '@/components/text';
import { CallProvider, useCall } from '@/lib/call';
import { covered, onOpened } from '@/lib/opened';
import { onShared } from '@/lib/share';
import { StoreProvider, useStore } from '@/lib/store';
import { DESK, PAGE, useLayout } from '@/lib/desk';
import { C } from '@/lib/theme';
import { useCloudUpdate } from '@/lib/update';
import { standing } from '@/lib/go';

const THEME = DESK ? { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.page } } : DefaultTheme;
I18nManager.allowRTL(true);
I18nManager.forceRTL(true);
const WEB = process.env.EXPO_OS === 'web', RTL = { dir: 'rtl', lang: 'ar' } as object;
if (WEB && typeof document !== 'undefined') { document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar'; }

function Screens() {
  const { ready, paired } = useStore(), [loaded, failed] = useFonts(FONTS);
  const up = ready && paired && (loaded || !!failed);
  const { dial } = useCall();
  const { wide } = useLayout(), path = usePathname(), at = useRef(path);
  useCloudUpdate(path === '/');
  const latest = useRef(dial);
  useEffect(() => { standing(path); at.current = path; latest.current = dial; }, [path, dial]);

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
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.page, ...(wide && { width: '100%', maxWidth: PAGE, alignSelf: 'center' }) }  }}>
      <Stack.Protected guard={paired}>
        <Stack.Screen name="index" options={{ contentStyle: { backgroundColor: C.page } }} />

        <Stack.Screen name="chat/[id]" options={({ route }) => ({ fullScreenGestureEnabled: false, animation: (route.params as { call?: string } | undefined)?.call ? 'fade' : 'default' })} />

        <Stack.Screen name="search" options={{ animation: 'fade', animationDuration: 220 }} />
        <Stack.Screen name="files" options={({ route }) => ((route.params as { emp?: string } | undefined)?.emp ? {} : { animation: 'fade', animationDuration: 220 })} />
        <Stack.Screen name="alerts" />
        <Stack.Screen name="work" />
        <Stack.Screen name="plan" />
        <Stack.Screen name="store" options={{ contentStyle: { backgroundColor: C.page } }} />
        <Stack.Screen name="fill" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="share" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="edit" options={{ presentation: 'fullScreenModal' }} />
      </Stack.Protected>
      <Stack.Protected guard={!paired}><Stack.Screen name="pair" /></Stack.Protected>
    </Stack>
  );
  const shown = <>{all}<InApp /></>;
  return DESK ? <Desktop up={up}>{all}</Desktop> : shown;
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={THEME}>
        <StoreProvider><CallProvider>{WEB ? <View {...RTL} style={{ flex: 1 }}><Screens /></View> : <Screens />}<StatusBar style="dark" /></CallProvider></StoreProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
