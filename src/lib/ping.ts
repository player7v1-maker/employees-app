import * as Haptics from 'expo-haptics';
import native, { FULL } from '@modules/employee-call';
import type { EmpId } from './employees';

export function ping(emp: EmpId, text: string, id: string, path: string) {
  if (process.env.EXPO_OS !== 'ios') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  const now = native?.current(), quiet = !!now && now.state !== 'idle';
  const here = path === `/chat/${emp}`;
  if (!here && FULL) native?.banner(id, emp, text, !quiet).catch(() => {});
  else if (!quiet) native!.ping();
}
