import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import { Text } from '@/components/text';
import native, { MORE } from '@modules/employee-call';
import { DEMO } from '@/lib/api';
import { useStore } from '@/lib/store';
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
  const { going, get } = useFetch(), can = here || (MORE && !DEMO), note = here ? '' : going ? 'يوصل…' : can ? 'اضغط يوصلك وينفتح' : 'مو محفوظ على هذا الجوال';
  return (
    <Pressable accessibilityRole={id && can ? 'button' : 'text'} accessibilityLabel={`ملف ${name}${note && `، ${note}`}`} disabled={!id || !can || !!going} onPress={() => (here ? showFile(id!) : get(id!, name))}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, maxWidth: 280, minHeight: 60, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, borderCurve: 'continuous', backgroundColor: C.card, opacity: pressed ? 0.7 : 1 })}>
      {going ? <ActivityIndicator color={C.text} /> : <Icon name="doc" size={24} color={can ? C.text : C.sub} />}
      <View style={{ flexShrink: 1, gap: 2 }}>
        <Text numberOfLines={2} style={{ color: can ? C.text : C.sub, fontSize: 15, lineHeight: 24, fontWeight: '500', textAlign: 'right' }}>{name}</Text>
        {!!note && <Text style={{ color: C.sub, fontSize: 12.5, lineHeight: 20 }}>{note}</Text>}
      </View>
    </Pressable>
  );
}
