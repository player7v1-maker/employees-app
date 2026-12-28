import * as Updates from 'expo-updates';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { Text } from '@/components/text';
import native from '@modules/employee-call';
import { C } from '@/lib/theme';
import { clock, day } from '@/lib/time';
import { buzz } from './tap';

export function Version() {
  const [copied, setCopied] = useState(false);
  if (!native) return null;
  const at = Updates.isEmbeddedLaunch || !Updates.createdAt ? 0 : Updates.createdAt.getTime() / 1000;
  return (
    <Pressable accessibilityRole="button" accessibilityHint="ينسخ سجل التطبيق عشان ترسله لتقني الجوال" hitSlop={8} onPress={async () => { buzz(); try { await native!.copyTrace(); } catch { return; } setCopied(true); setTimeout(() => setCopied(false), 4000); }} style={{ alignSelf: 'center', padding: 12 }}>
      <Text style={{ color: C.sub, fontSize: 13, lineHeight: 21 }}>{copied ? 'انتسخ السجل، الصقه لتقني الجوال' : `النسخة ${native.version}${at ? `، تحديث ${day(at)} ${clock(at)}` : ''}`}</Text>
    </Pressable>
  );
}
