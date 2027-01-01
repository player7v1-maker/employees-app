import { useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sky } from '@/components/sky';
import { Head } from '@/components/head';
import { Agenda } from '@/components/plan';
import { Toast } from '@/components/toast';
import { DESK } from '@/lib/desk';
import { C } from '@/lib/theme';

export default function Plan() {
  const inset = useSafeAreaInsets(), { day, id } = useLocalSearchParams<{ day?: string; id?: string }>();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.page }}><Sky />
      <Head title="أيامي" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 16, paddingBottom: inset.bottom + 32 }}><Agenda key={`${day}${id}`} day={day} id={id} /></ScrollView>
      {!DESK && <Toast bottom={inset.bottom + 14} />}
    </KeyboardAvoidingView>
  );
}
