import { ActionSheetIOS, Linking } from 'react-native';
import native, { FILES, MORE } from '@modules/employee-call';

import { Alert } from './alert';

export type Photo = { id: string; uri: string; name?: string };

export const MOST = 10;
export const newId = () => Array.from({ length: 14 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');

type From = 'camera' | 'library' | 'file' | 'paste';
const from = () => new Promise<From | null>((done) => {
  if (process.env.EXPO_OS !== 'ios') return done(native && FILES ? 'file' : 'library');
  const all: [string, From | null][] = [...(MORE && native?.canPaste() ? [['الصق الصورة المنسوخة', 'paste'] as [string, From]] : []), ...(FILES ? [['الملفات', 'file'] as [string, From]] : []), ['الصور', 'library'], ['الكاميرا', 'camera'], ['إلغاء', null]];
  ActionSheetIOS.showActionSheetWithOptions({ options: all.map(([name]) => name), cancelButtonIndex: all.length - 1, userInterfaceStyle: 'light' }, (i) => done(all[i]?.[1] ?? null));
});

export async function pick(most = MOST, now?: From): Promise<Photo[]> {
  const where = now ?? await from();
  if (!where) return [];
  if (where === 'file') {
    try {
      if (!MORE || most < 2) { const id = newId(), file = await native!.pickFile(id); return file ? [{ id, ...file }] : []; }
      const { files, error } = await native!.pickFiles(most);
      if (error) Alert.alert(files.length ? 'فيه ملف ما انضاف' : 'ما قدرت أفتح الملف', error);
      return files;
    } catch (x) {
      Alert.alert('ما قدرت أفتح الملف', x instanceof Error && x.message ? x.message : 'جرب مرة ثانية.');
      return [];
    }
  }
  try {
    if (where === 'paste') { const id = newId(), uri = await native!.paste(id); return uri ? [{ id, uri }] : []; }

    const ImagePicker = require('expo-image-picker') as typeof import('expo-image-picker');
    if (where === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      Alert.alert('الكاميرا مقفولة', 'اسمح للتطبيق يستخدمها من إعدادات الآيفون.', [{ text: 'إلغاء', style: 'cancel' }, { text: 'الإعدادات', onPress: () => { Linking.openSettings(); } }]);
      return [];
    }
    const r = await (where === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync)({ mediaTypes: ['images'], quality: 1, ...(where === 'library' && most > 1 && { allowsMultipleSelection: true, orderedSelection: true, selectionLimit: most }) });
    if (r.canceled) return [];
    const out: Photo[] = [], all = r.assets.slice(0, most);

    for (const { uri } of all) { const id = newId(); try { out.push({ id, uri: native ? await native.photo(uri, id) : uri }); } catch {  } }
    if (out.length < all.length) Alert.alert(out.length ? 'فيه صورة ما انضافت' : 'ما قدرت أفتح الصورة', 'جرب مرة ثانية.');
    return out;
  } catch {
    Alert.alert('ما قدرت أفتح الصورة', 'جرب مرة ثانية.');
    return [];
  }
}
