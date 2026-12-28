import { createContext, use, type Ref } from 'react';
import { StyleSheet, Text as Plain, TextInput as Field, type TextInputInstance, type TextInputProps, type TextProps, type TextStyle } from 'react-native';

export const FONTS = { A4: require('../../assets/fonts/Alexandria-Regular.ttf'), A5: require('../../assets/fonts/Alexandria-Medium.ttf'), A6: require('../../assets/fonts/Alexandria-SemiBold.ttf') };
const Inside = createContext(false);
const face = (w: TextStyle['fontWeight']) => (+(w ?? 400) >= 700 || w === 'bold' ? 'A6' : +(w ?? 400) >= 500 ? 'A5' : 'A4');
const dress = (style: TextProps['style'], inside: boolean) => {
  const { fontWeight, ...rest } = StyleSheet.flatten(style) ?? {};
  return fontWeight || !inside ? { ...rest, fontFamily: face(fontWeight) } : rest;
};

const CAP = 1.3;

const low = (style: TextStyle, lines: number) => { const room = lines > 1 ? 4 : Math.max(4, Math.ceil((style.fontSize ?? 14) * 0.32)); return { paddingBottom: room, marginBottom: ((style.marginBottom as number) ?? 0) - room }; };

const align = ({ textAlign, ...rest }: TextStyle): TextStyle => (textAlign && (textAlign !== 'right' || process.env.EXPO_OS === 'web') ? { textAlign, ...rest } : rest);

export function Text({ style, ...props }: TextProps) {
  const inside = use(Inside), look = align(dress(style, inside));
  return <Inside value={true}><Plain maxFontSizeMultiplier={inside ? undefined : CAP} {...props} style={[look, props.numberOfLines && !inside ? low(look, props.numberOfLines) : undefined]} /></Inside>;
}
export function TextInput({ style, ...props }: Omit<TextInputProps, 'ref'> & { rows?: number; ref?: Ref<TextInputInstance> }) {
  return <Inside value={true}><Field maxFontSizeMultiplier={CAP} {...props} style={dress(style, false)} /></Inside>;
}
