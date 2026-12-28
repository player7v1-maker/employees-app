import * as Haptics from 'expo-haptics';
import native, { FULL } from '@modules/employee-call';
import { DESK } from './desk';
import type { EmpId } from './employees';

export function ping(emp: EmpId, text: string, id: string, path: string, hush = false, ask?: string, need = false) {
  if (DESK) { native?.arrived?.({ emp, text, id, here: path === `/chat/${emp}`, hush, ask, need }); return; }
  if (process.env.EXPO_OS !== 'ios') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  const now = native?.current(), quiet = hush || (!!now && now.state !== 'idle');
  const here = path === `/chat/${emp}`;
  if (!here && FULL) native?.banner(id, emp, text, !quiet).catch(() => {});
  else if (!quiet) native!.ping();
}
