import * as Haptics from 'expo-haptics';
import native from '@modules/employee-call';
import { inApp } from '@/components/inapp';
import { DESK } from './desk';
import type { EmpId } from './employees';

export function ping(emp: EmpId, text: string, id: string, path: string, hush = false, ask?: string, need = false, picks?: string[]) {
  if (DESK) { const m = { emp, text, id, here: path === `/chat/${emp}`, hush, ask, need, picks }; native?.arrived?.(m); return; }
  if (process.env.EXPO_OS !== 'ios') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  const now = native?.current(), quiet = hush || (!!now && now.state !== 'idle');
  const here = path === `/chat/${emp}`;
  if (!here) inApp(emp, text);
  if (!quiet) native!.ping();
}
