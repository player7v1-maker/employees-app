import { Image } from 'expo-image';
import { memo, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { DESK } from '@/lib/desk';
import type { EmpId } from '@/lib/employees';

const PIC = {
  morning: require('../../assets/sky/morning.webp'), noon: require('../../assets/sky/noon.webp'), night: require('../../assets/sky/night.webp'),
  wafi: require('../../assets/sky/wafi.webp'), khazen: require('../../assets/sky/khazen.webp'), faisal: require('../../assets/sky/faisal.webp'), mujib: require('../../assets/sky/mujib.webp'),
  rased: require('../../assets/sky/rased.webp'), basir: require('../../assets/sky/basir.webp'), taqni: require('../../assets/sky/taqni.webp'), tabea: require('../../assets/sky/tabea.webp'),
};
const now = (): 'morning' | 'noon' | 'night' => { const h = new Date().getHours(); return h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'noon' : 'night'; };
export const Sky = memo(function Sky({ id, whole }: { id?: EmpId;  whole?: boolean }) {
  const [at, set] = useState(now); useEffect(() => { if (id) return; const t = setInterval(() => set(now()), 300_000); return () => clearInterval(t); }, [id]);
  if (DESK && !whole) return null;
  return <Image source={PIC[id ?? at]} contentFit="fill" accessible={false} pointerEvents="none" style={StyleSheet.absoluteFill} />;
});
