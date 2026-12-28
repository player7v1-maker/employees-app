import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import native from '@modules/employee-call';
import { DEMO } from './api';

const MIN = 60_000;
let asked = 0;
async function ask() {
  if (!Updates.isEnabled || Date.now() - asked < 10 * MIN) return;
  asked = Date.now();
  try { if ((await Updates.checkForUpdateAsync()).isAvailable) await Updates.fetchUpdateAsync(); } catch { asked = 0; }
}

export function useCloudUpdate(home: boolean) {
  const { isUpdatePending } = Updates.useUpdates();
  useEffect(() => {
    const s = AppState.addEventListener('change', (x) => { if (x === 'active') ask(); });
    const t = setInterval(ask, 30 * MIN);
    return () => { s.remove(); clearInterval(t); };
  }, []);
  useEffect(() => {
    if (!isUpdatePending || !native) return;
    let away = 0;
    const t = setInterval(() => {

      const quiet = AppState.currentState === 'background' && native!.current().state === 'idle' && !(DEMO && !native!.simulator);
      away = quiet ? away + 5000 : 0;
      if (away === (home ? 10_000 : 20 * MIN)) Updates.reloadAsync({ reloadScreenOptions: { backgroundColor: '#08080C', spinner: { enabled: false }, fade: true } }).catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [isUpdatePending, home]);
}
