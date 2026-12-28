import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import native, { MORE } from '@modules/employee-call';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { Icon } from './icon';
import { RoundButton } from './tap';

export function Far({ id, size }: { id: string; size?: number }) {
  const { fetchPhoto } = useStore();
  const [failed, setFailed] = useState(false), [tries, setTries] = useState(0);
  const { width } = useWindowDimensions(), w = size ?? Math.min(232, width * 0.6);
  useEffect(() => { let on = true; fetchPhoto(id, tries > 0).catch(() => { if (on) setFailed(true); }); return () => { on = false; }; }, [id, fetchPhoto, tries]);
  return (
    <Pressable accessibilityRole={failed ? 'button' : 'image'} accessibilityLabel={failed ? 'صورة ما وصلت، اضغط تعيدها' : 'صورة توصل الحين'} disabled={!failed} onPress={() => { setFailed(false); setTries((t) => t + 1); }}
      style={({ pressed }) => ({ width: w, height: size ?? w * 0.75, borderRadius: size ? 16 : 20, borderCurve: 'continuous', backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12, opacity: pressed ? 0.7 : 1 })}>
      {failed ? <>
        <Icon name="alert" size={24} color={C.sub} />
        {!size && <Text style={{ color: C.sub, fontSize: 14, textAlign: 'center' }}>ما وصلت الصورة، اضغط تعيدها</Text>}
      </> : <ActivityIndicator color={C.sub} />}
    </Pressable>
  );
}

export function Thumb({ uri, id, size }: { uri: string; id: string; size?: number }) {
  const [open, setOpen] = useState(false), [ratio, setRatio] = useState(1);
  const { width, height } = useWindowDimensions(), inset = useSafeAreaInsets();
  const w = Math.min(232, width * 0.6);
  return (
    <>
      <Pressable accessibilityRole="imagebutton" accessibilityLabel="صورة، اضغط تكبرها" onPress={() => setOpen(true)} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
        <Image source={uri} contentFit="cover" onLoad={(x) => setRatio(Math.min(1.5, Math.max(0.65, x.source.width / x.source.height || 1)))} style={{ width: size ?? w, height: size ?? w / ratio, borderRadius: size ? 16 : 20, backgroundColor: C.card }} />
      </Pressable>
      {open && (
        <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}>
          <View style={{ flex: 1, backgroundColor: '#000' }}>
            <ScrollView maximumZoomScale={5} minimumZoomScale={1} centerContent showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false}><Image source={uri} contentFit="contain" style={{ width, height }} /></ScrollView>
            <View style={{ position: 'absolute', top: inset.top + 8, start: 12 }}><RoundButton label="سكّر الصورة" color="#2E2E2D" onPress={() => setOpen(false)}><Icon name="x" size={20} color="#fff" /></RoundButton></View>
            {MORE && <View style={{ position: 'absolute', top: inset.top + 8, end: 12 }}><RoundButton label="احفظ الصورة أو شاركها" color="#2E2E2D" onPress={() => { native?.share(id).catch(() => Alert.alert('ما قدرت أشاركها', 'سكّر الصورة وافتحها مرة ثانية.')); }}><Icon name="share" size={20} color="#fff" /></RoundButton></View>}
          </View>
        </Modal>
      )}
    </>
  );
}
