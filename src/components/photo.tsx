import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import native, { MORE } from '@modules/employee-call';
import { desk, DESK, useRoom } from '@/lib/desk';
import { useRight } from '@/lib/right';
import { useStore } from '@/lib/store';
import { Alert } from '@/lib/alert';
import { C } from '@/lib/theme';
import { Icon } from './icon';
import { RoundButton } from './tap';

export function Far({ id, size }: { id: string; size?: number }) {
  const { fetchPhoto } = useStore();
  const [failed, setFailed] = useState(false), [tries, setTries] = useState(0);
  const { width } = useRoom(), w = size ?? Math.min(232, width * 0.6);
  useEffect(() => { let on = true; fetchPhoto(id, tries > 0).catch(() => { if (on) setFailed(true); }); return () => { on = false; }; }, [id, fetchPhoto, tries]);
  return (
    <Pressable accessibilityRole={failed ? 'button' : 'image'} accessibilityLabel={failed ? 'صورة ما وصلت، اضغط تعيدها' : 'صورة توصل الحين'} disabled={!failed} onPress={() => { setFailed(false); setTries((t) => t + 1); }}
      style={({ pressed }) => ({ width: w, height: size ?? w * 0.75, borderRadius: size ? 16 : 20, borderCurve: 'continuous', backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12, opacity: pressed ? 0.7 : 1 })}>
      {failed ? <>
        <Icon name="alert" size={24} color={C.sub} />
        {!size && <Text style={{ color: C.sub, fontSize: 14, lineHeight: 23, textAlign: 'center' }}>ما وصلت الصورة، اضغط تعيدها</Text>}
      </> : <ActivityIndicator color={C.sub} />}
    </Pressable>
  );
}

function Zoom({ uri, width, height }: { uri: string; width: number; height: number }) {
  const ref = useRef<ComponentRef<typeof View>>(null), [z, set] = useState({ k: 1, x: 0, y: 0 });
  useEffect(() => {
    const n = ref.current as unknown as HTMLElement; let from: { x: number; y: number } | undefined;
    const to = (k: number, cx: number, cy: number) => set((o) => { const next = Math.min(8, Math.max(1, k)); if (next === 1) return { k: 1, x: 0, y: 0 }; const px = cx - width / 2, py = cy - height / 2, r = next / o.k; return { k: next, x: px - (px - o.x) * r, y: py - (py - o.y) * r }; });
    const now = { k: 1 }, wheel = (e: WheelEvent) => { e.preventDefault(); e.stopPropagation(); now.k = Math.min(8, Math.max(1, now.k * Math.exp(-e.deltaY / 400))); to(now.k, e.clientX, e.clientY); };
    const twice = (e: MouseEvent) => { now.k = now.k > 1 ? 1 : 2.5; to(now.k, e.clientX, e.clientY); };
    const down = (e: PointerEvent) => { if (e.button) return; from = { x: e.clientX, y: e.clientY }; n.setPointerCapture(e.pointerId); }, move = (e: PointerEvent) => { if (!from) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; from = { x: e.clientX, y: e.clientY }; set((o) => (o.k === 1 ? o : { ...o, x: o.x + dx, y: o.y + dy })); }, up = () => { from = undefined; };
    const all: [string, (e: never) => void][] = [['wheel', wheel], ['dblclick', twice], ['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]];
    for (const [k, f] of all) n.addEventListener(k, f as never, { passive: false }); return () => { for (const [k, f] of all) n.removeEventListener(k, f as never); };
  }, [width, height]);
  return <View ref={ref} accessibilityLabel="الصورة كبيرة" style={{ flex: 1, overflow: 'hidden' }}><View pointerEvents="none" style={{ width, height, transform: [{ translateX: z.x }, { translateY: z.y }, { scale: z.k }] }}><Image source={uri} contentFit="contain" style={{ width, height }} /></View></View>;
}

const ratios = new Map<string, number>();

export function Thumb({ uri, id, size }: { uri: string; id: string; size?: number }) {
  const [open, setOpen] = useState(false), [ratio, setRatio] = useState(ratios.get(id) ?? 1);
  const { width, height } = useWindowDimensions(), inset = useSafeAreaInsets(), top = DESK ? 46 : inset.top + 8;
  const ref = useRef<ComponentRef<typeof View>>(null);
  useRight(ref, () => [['كبّرها', () => setOpen(true)], ['انسخ الصورة', () => { desk?.copyPhoto(id).catch(() => Alert.alert('ما انتسخت الصورة', 'جرب مرة ثانية.')); }], ['احفظها باسم…', () => { desk?.save(id).catch(() => Alert.alert('ما انحفظت الصورة', 'جرب مكان ثاني.')); }]], id);
  const w = Math.min(DESK ? 340 : 232, useRoom().width * 0.6);
  return (
    <>
      <Pressable ref={ref} accessibilityRole="imagebutton" accessibilityLabel="صورة، اضغط تكبرها" onPress={() => setOpen(true)} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
        <Image source={uri} contentFit="cover" onLoad={(x) => { const r = Math.min(1.5, Math.max(0.65, x.source.width / x.source.height || 1)); ratios.set(id, r); setRatio(r); }} style={{ width: size ?? w, height: size ?? w / ratio, borderRadius: size ? 16 : 20, backgroundColor: C.card }} />
      </Pressable>
      {open && (
        <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}>
          <View style={{ flex: 1, backgroundColor: '#000' }}>
            {DESK ? <Zoom uri={uri} width={width} height={height} /> : <ScrollView maximumZoomScale={5} minimumZoomScale={1} centerContent showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false}><Image source={uri} contentFit="contain" style={{ width, height }} /></ScrollView>}
            <View style={{ position: 'absolute', top, start: 12 }}><RoundButton label="سكّر الصورة" color="rgba(255,255,255,0.16)" onPress={() => setOpen(false)}><Icon name="x" size={20} color={C.onInk} /></RoundButton></View>
            {MORE && <View style={{ position: 'absolute', top, end: 12 }}><RoundButton label="احفظ الصورة أو شاركها" color="rgba(255,255,255,0.16)" onPress={() => { native?.share(id).catch(() => Alert.alert('ما قدرت أشاركها', 'سكّر الصورة وافتحها مرة ثانية.')); }}><Icon name="share" size={20} color={C.onInk} /></RoundButton></View>}
          </View>
        </Modal>
      )}
    </>
  );
}
