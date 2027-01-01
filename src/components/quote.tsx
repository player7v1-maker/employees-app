import { useRef, type ReactNode } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { Quote } from '@/lib/api';
import { DESK } from '@/lib/desk';
import { C } from '@/lib/theme';
import { Icon } from './icon';
import { buzz, RoundButton } from './tap';
import { Text } from './text';

export function QuoteLine({ q, who, onPress, drop }: { q: Quote; who: string; onPress?: () => void; drop?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' }}>
      <Pressable accessibilityRole={onPress ? 'button' : 'text'} accessibilityLabel={`رد على ${who}: ${q.text}`} disabled={!onPress} onPress={onPress} hitSlop={6} style={({ pressed }) => ({ flexShrink: 1, flexGrow: drop ? 1 : 0, borderStartWidth: 3, borderColor: C.faint, paddingStart: 10, opacity: pressed ? 0.6 : 1 })}>
        <Text numberOfLines={1} style={{ color: C.text, fontSize: 13, lineHeight: 21, fontWeight: '500', textAlign: 'right' }}>{who}</Text>
        <Text numberOfLines={drop ? 1 : 2} style={{ color: C.sub, fontSize: 13, lineHeight: 21, writingDirection: 'rtl', textAlign: 'right' }}>{q.text}</Text>
      </Pressable>
      {drop && <RoundButton label="لا ترد عليها" onPress={drop}><Icon name="x" size={17} color={C.sub} /></RoundButton>}
    </View>
  );
}

const FAR = 56;

export function Swipe(p: { onReply: () => void; children: ReactNode }) { return DESK ? <>{p.children}</> : <Pull {...p} />; }
function Pull({ onReply, children }: { onReply: () => void; children: ReactNode }) {
  const x = useSharedValue(0), go = useRef(onReply), felt = useRef(false);
  go.current = onReply;
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 2.2,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { felt.current = false; },
    onPanResponderMove: (_, g) => { x.value = Math.max(-FAR * 1.3, Math.min(FAR * 1.3, g.dx * 0.7)); const far = Math.abs(g.dx) > FAR; if (far && !felt.current) buzz(); felt.current = far; },
    onPanResponderRelease: (_, g) => { x.value = withSpring(0, { damping: 22, stiffness: 260 }); if (Math.abs(g.dx) > FAR) go.current(); },
    onPanResponderTerminate: () => { x.value = withSpring(0); },
  })).current;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] })), one = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (x.value - 14) / 26)) })), two = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (-x.value - 14) / 26)) }));
  return (
    <View {...pan.panHandlers}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, end: 0, justifyContent: 'center' }, one]}><Icon name="reply" size={20} color={C.live} /></Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, start: 0, justifyContent: 'center' }, two]}><Icon name="reply" size={20} color={C.live} /></Animated.View>
      <Animated.View style={style}>{children}</Animated.View>
    </View>
  );
}
