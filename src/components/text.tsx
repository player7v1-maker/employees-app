import { createContext, use, type Ref } from 'react';
import { StyleSheet, Text as Plain, TextInput as Field, type TextInputInstance, type TextInputProps, type TextProps, type TextStyle } from 'react-native';

export const FONTS = { A4: require('../../assets/fonts/Alexandria-Regular.ttf'), A5: require('../../assets/fonts/Alexandria-Medium.ttf'), A6: require('../../assets/fonts/Alexandria-SemiBold.ttf') };
const Inside = createContext(false);
const face = (w: TextStyle['fontWeight']) => (+(w ?? 400) >= 700 || w === 'bold' ? 'A6' : +(w ?? 400) >= 500 ? 'A5' : 'A4');
const dress = (style: TextProps['style'], inside: boolean) => {
  const { fontWeight, ...rest } = StyleSheet.flatten(style) ?? {};
  return fontWeight || !inside ? { ...rest, fontFamily: face(fontWeight) } : rest;
};

const low = { paddingBottom: 4, marginBottom: -4 };

export function Text({ style, ...props }: TextProps) {
  const inside = use(Inside);
  return <Inside value={true}><Plain {...props} style={[props.numberOfLines && !inside ? low : undefined, dress(style, inside)]} /></Inside>;
}
export function TextInput({ style, ...props }: Omit<TextInputProps, 'ref'> & { rows?: number; ref?: Ref<TextInputInstance> }) {
  return <Inside value={true}><Field {...props} style={dress(style, false)} /></Inside>;
}
