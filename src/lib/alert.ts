import { Alert as Native, type AlertButton } from 'react-native';
import { desk } from './desk';

export const Alert = {
  alert(title: string, text = '', buttons: AlertButton[] = [{ text: 'تمام' }]) {
    if (!desk) return Native.alert(title, text, buttons);
    desk.ask(title, text, buttons.map((b) => b.text ?? 'تمام')).then((i) => buttons[i]?.onPress?.(), () => {});
  },
};
