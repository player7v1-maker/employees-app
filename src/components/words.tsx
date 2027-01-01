import { Fragment } from 'react';
import { View, type StyleProp, type TextStyle } from 'react-native';
import { Text, TextInput } from '@/components/text';
import { FILES } from '@modules/employee-call';
import { openLink } from '@/lib/desk';
import { C } from '@/lib/theme';
import { pieces, tidy, type Piece } from '@/lib/rich';

const PICK = process.env.EXPO_OS === 'ios' && FILES;

function split(all: Piece[]) {
  const out: { link: boolean; list: Piece[] }[] = [];
  let row: Piece[] = [];
  const end = () => {
    const link = row.some((p) => p.url), last = out.at(-1);
    if (last && !last.link && !link) last.list.push({ text: '\n' }, ...row); else out.push({ link, list: row });
    row = [];
  };
  for (const p of all) p.text.split('\n').forEach((text, i) => { if (i) end(); if (text) row.push({ ...p, text }); });
  end();
  return out;
}

export function Words({ text, style }: { text: string; style: StyleProp<TextStyle> }) {
  const parts = tidy(text).split(/\n\s*\n/).filter(Boolean);
  if (parts.length > 1) return <View style={{ gap: 12 }}>{parts.map((x, i) => <Block key={i} text={x} style={style} />)}</View>;
  return <Block text={parts[0] ?? ''} style={style} />;
}
function Block({ text, style }: { text: string; style: StyleProp<TextStyle> }) {
  const show = (list: Piece[]) => list.map((p, i) => p.url ? <Text key={i} accessibilityRole="link" onPress={() => { openLink(p.url!); }} style={{ fontWeight: '500', textDecorationLine: 'underline' }}>{p.text}</Text> : p.bold ? <Text key={i} style={{ fontWeight: '700' }}>{p.text}</Text> : <Fragment key={i}>{p.text}</Fragment>);
  const all = pieces(text);
  if (!PICK) return <Text selectable style={[style, { writingDirection: 'rtl', textAlign: 'right' }]}>{show(all)}</Text>;
  return (
    <View>
      {split(all).map((x, i) => x.link || !x.list.length
        ? <Text key={i} selectable style={[style, { writingDirection: 'rtl', textAlign: 'right' }]}>{show(x.list)}</Text>
        : <TextInput key={i} multiline editable={false} scrollEnabled={false} accessibilityLabel={x.list.map((p) => p.text).join('')} selectionColor={C.live} style={[style, { padding: 0, paddingTop: 0, paddingBottom: 0, margin: 0, textAlign: 'right', writingDirection: 'rtl' }]}>{show(x.list)}</TextInput>)}
    </View>
  );
}
