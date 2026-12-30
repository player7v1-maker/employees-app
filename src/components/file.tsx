import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '@/components/text';
import native, { MORE } from '@modules/employee-call';
import { DEMO } from '@/lib/api';
import { useStore } from '@/lib/store';
import { Alert } from '@/lib/alert';
import { desk, HERE } from '@/lib/desk';
import { useRight } from '@/lib/right';
import { C } from '@/lib/theme';
import { Icon } from './icon';
import { buzz } from './tap';

export const showFile = (id: string) => { buzz(); native?.showFile(id).catch(() => Alert.alert('ما قدرت أفتح الملف', 'جرب مرة ثانية.')); };

export function useFetch() {
  const { fetchFile } = useStore(), [going, setGoing] = useState('');
  const get = (id: string, name: string) => {
    if (going) return;
    buzz(); setGoing(id);
    fetchFile(id, name).then(() => showFile(id), (x) => Alert.alert('ما وصل الملف', x instanceof Error && x.message ? x.message : 'تأكد إن جهازك شغال، وجرب مرة ثانية.')).finally(() => setGoing(''));
  };
  return { going, get };
}

export function FileCard({ name, id, here = true }: { name: string; id?: string; here?: boolean }) {
  const { going, get } = useFetch(), can = here || (MORE && !DEMO), note = here ? '' : going ? 'يوصل…' : can ? 'اضغط يوصلك وينفتح' : `مو محفوظ على هذا ${HERE}`;
  const ref = useRef<ComponentRef<typeof View>>(null);
  useRight(ref, () => (!id ? [] : here ? [['افتحه', () => showFile(id)], ['احفظه باسم…', () => { desk?.save(id).catch(() => Alert.alert('ما انحفظ الملف', 'جرب مكان ثاني، أو افتحه واحفظه من برنامجه.')); }]] : [['جيبه وافتحه', () => get(id, name)]]), id && here ? id : undefined);
  return (
    <Pressable ref={ref} accessibilityRole={id && can ? 'button' : 'text'} accessibilityLabel={`ملف ${name}${note && `، ${note}`}`} disabled={!id || !can || !!going} onPress={() => (here ? showFile(id!) : get(id!, name))}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, maxWidth: 288, minHeight: 60, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, borderCurve: 'continuous', backgroundColor: C.card, opacity: pressed ? 0.7 : 1 })}>
      {going ? <ActivityIndicator color={C.text} /> : <View style={{ flexShrink: 0 }}><Icon name="doc" size={24} color={can ? C.text : C.sub} /></View>}
      <View style={{ flexShrink: 1, gap: 2 }}>
        <Text numberOfLines={2} ellipsizeMode="middle" style={{ color: can ? C.text : C.sub, fontSize: 15, lineHeight: 24, fontWeight: '500', textAlign: 'right' }}>{name}</Text>
        {!!note && <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21, textAlign: 'right' }}>{note}</Text>}
      </View>
    </Pressable>
  );
}
