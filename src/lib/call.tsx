import * as Haptics from 'expo-haptics';
import { router, usePathname } from 'expo-router';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import native, { FULL, type CallEvent, type CallState } from '@modules/employee-call';
import { ask2read, BASE, DEMO, getToken, untag, withFile, type Message } from './api';
import { answer, script, type Step } from './demo-call';
import { employee, type EmpId } from './employees';
import { useStore } from './store';

const LOUD = String.fromCodePoint(0xe0026);
const IDLE: CallEvent = { state: 'idle', emp: '', startedAt: 0, muted: false, speaker: false, heard: '', saying: '', error: '' };

export const BARS = 30;
const FLAT = Array<number>(BARS).fill(0);

const fake = () => !native || (DEMO && native.simulator);
export type Line = Message & { emp: EmpId };
type Call = {
  call: CallEvent; lines: Line[];

  talk: SharedValue<number>;

  wave: SharedValue<number[]>;

  dial: (id: EmpId, read?: Message, brief?: boolean) => void;

  brief: boolean;

  dialing: string; fault: { emp: string; text: string } | null;
  end: () => void; mute: (on: boolean) => void; speaker: () => void;

  sendNow: () => void;

  hold: (on: boolean) => void;

  hush: () => void;

  manual: (on: boolean) => void;

  tell: (text: string, file?: { id: string; name?: string }) => Promise<void>;
};
const Ctx = createContext<Call | null>(null);
export const useCall = () => use(Ctx)!;

export function CallProvider({ children }: { children: ReactNode }) {
  const [call, setCall] = useState<CallEvent>(() => native?.current() ?? IDLE);
  const [lines, setLines] = useState<Line[]>([]), [dialing, setDialing] = useState(''), [fault, setFault] = useState<Call['fault']>(null);

  useEffect(() => { if (!fault) return; const t = setTimeout(() => setFault(null), 12_000); return () => clearTimeout(t); }, [fault]);
  const talk = useSharedValue(0), wave = useSharedValue(FLAT);
  const last = useRef(IDLE), bars = useRef(FLAT);
  const path = usePathname(), at = useRef(path);
  useEffect(() => { at.current = path; }, [path]);
  const starting = useRef<Promise<void> | null>(null);
  const who = useRef('');
  const same = useRef(false);
  const order = useRef(0);
  const owed = useRef('');
  const { send, chats } = useStore(), post = useRef(send);

  const loudSeen = useRef(new Set<string>()), loudOwed = useRef<string[]>([]);
  const speakLoud = useCallback(() => {
    const c = last.current;
    if (c.state !== 'listening' || c.hearing || owed.current || !loudOwed.current.length || fake() || !native?.tell) return;
    const text = loudOwed.current.join('\n'); loudOwed.current = [];
    setTimeout(() => native?.tell(LOUD + text, null).catch(() => {}), 0);
  }, []);
  useEffect(() => { post.current = send; }, [send]);
  const typed = useRef('');

  const quick = useRef<'' | 'shut' | 'open'>(''), quit = useRef<ReturnType<typeof setTimeout>>(undefined);
  const calm = useCallback(() => { quick.current = ''; clearTimeout(quit.current); }, []);
  const nudge = useCallback(() => {
    if (quick.current) return;
    quick.current = 'shut';

    setTimeout(() => { if (last.current.state === 'listening') native!.setMuted(true); else calm(); }, 600);
    quit.current = setTimeout(() => { calm(); if (native!.current().muted) native!.setMuted(false); }, 1500);
  }, [calm]);

  const sound = useCallback((level: number) => { bars.current = [...bars.current.slice(1), level]; wave.value = bars.current; }, [wave]);

  const bye = useRef(false), hangUp = useRef(() => {});
  const brief = useRef(false), [short, setShort] = useState(false);
  const quick2 = useCallback((v: boolean) => { brief.current = v; setShort(v); }, []);

  const reading = useRef(false);
  const apply = useCallback((c: CallEvent) => {
    if (quick.current === 'shut' && c.muted) { quick.current = 'open'; native!.setMuted(false); } else if (quick.current === 'open' && !c.muted) calm();
    if (quick.current) c = { ...c, muted: false };
    const p = last.current;
    last.current = c;
    const said = untag(c.saying), mine = untag(c.heard, true);
    if (p.state === 'idle' && c.state !== 'idle') { setLines([]); setDialing(''); who.current = c.emp; }
    if (p.state !== 'idle' && c.state === 'idle') starting.current = null;
    if (c.emp && c.emp !== p.emp) who.current = c.emp;
    if (process.env.EXPO_OS === 'ios' && c.state !== 'idle' && ((!p.startedAt && c.startedAt) || (p.startedAt && c.emp !== p.emp))) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (c.saying && c.saying !== p.saying) who.current = said.to ?? c.emp;

    if (c.saying && c.saying !== p.saying) bye.current = !!said.bye;
    else if (c.state === 'idle' || c.hearing || c.heard !== p.heard || c.emp !== p.emp) bye.current = false;
    if (bye.current && p.state === 'speaking' && c.state === 'listening') setTimeout(() => { if (bye.current && last.current.state === 'listening' && !last.current.hearing) hangUp.current(); }, 600);
    if (c.state === 'idle' || c.hearing || (c.heard && c.heard !== p.heard)) { if (brief.current) quick2(false); }
    else if (brief.current && p.state === 'speaking' && c.state === 'listening') setTimeout(() => { if (brief.current && last.current.state === 'listening' && !last.current.hearing) { quick2(false); hangUp.current(); } }, 4000);
    if (c.state === 'idle' || c.state === 'thinking' || c.hearing || (c.heard && c.heard !== p.heard)) reading.current = false;
    const emp = (who.current || c.emp) as EmpId;
    setCall({ ...c, saying: said.text, emp });
    const more = same.current;
    const say = (from: 'me' | 'emp', text: string, photo?: string, name?: string) => setLines((l) => {
      const end = l.at(-1);
      if (end?.from === from && end.emp === emp) {

        if (from === 'me' && !photo && !end.photo) return [...l.slice(0, -1), { ...end, text }];
        if (from === 'emp' && more) return [...l.slice(0, -1), { ...end, text: `${end.text} ${text}` }];
      }
      return [...l, { id: `${Date.now()}${l.length}`, emp, from, text, photo, name, at: Date.now() / 1000, call: 0 }].slice(-400);
    });
    if (c.heard && c.heard !== p.heard) say('me', mine.text, mine.photo, mine.name);
    if (!c.saying) same.current = false;
    else if (c.saying !== p.saying && !said.loud && !reading.current) { say('emp', said.text); same.current = true; }
    if (c.state !== 'speaking') talk.value = withTiming(0, { duration: 120 });
    if (c.state !== p.state) { bars.current = FLAT; wave.value = FLAT; }
    if (c.state !== 'thinking' || c.saying) typed.current = '';
    if (owed.current && (c.state === 'listening' || c.state === 'idle')) { const text = owed.current; owed.current = ''; const to = p.emp as EmpId; if (c.state === 'listening') setTimeout(() => native?.tell(text, null).catch(() => {}), 0); else if (employee(to)) setTimeout(() => post.current(to, text), 0); }
    if (c.state === 'idle') { loudOwed.current = []; loudSeen.current.clear(); } else speakLoud();
  }, [talk, wave, calm, speakLoud, quick2]);
  useEffect(() => {
    const c = last.current;
    if (c.state === 'idle' || !c.startedAt || fake()) return;
    const emp = (who.current || c.emp) as EmpId;
    for (const m of chats[emp] ?? []) {
      if (m.from !== 'emp' || m.call != null || m.quiet || m.at < c.startedAt - 1 || loudSeen.current.has(m.id)) continue;
      loudSeen.current.add(m.id);
      if (m.loud && /\p{L}/u.test(m.text)) loudOwed.current.push(m.text);
    }
    speakLoud();
  }, [chats, call.state, call.emp, speakLoud]);

  useEffect(() => {
    if (!native) return;
    const on = [
      native.addListener('onChange', apply),
      native.addListener('onVoice', (e) => { talk.value = withTiming(e.level, { duration: e.level > talk.value ? 55 : 110 }); sound(e.level); }),
      ...(FULL ? [native.addListener('onLevel', (e) => { if (last.current.state === 'listening') sound(e.level ** 0.7); })] : []),
    ];
    apply(native.current());
    return () => on.forEach((s) => s.remove());
  }, [apply, talk, sound]);

  const demo = useRef<{ steps: Step[]; timer?: ReturnType<typeof setTimeout> }>({ steps: [] });
  const play = useCallback((steps?: Step[]) => {
    const d = demo.current;
    clearTimeout(d.timer);
    if (steps) d.steps = steps;
    if (!d.steps.length) return;
    d.timer = setTimeout(() => {
      const [, c] = d.steps.shift()!;
      if (last.current.state === 'idle') return;
      apply({ ...last.current, ...c, ...(c.startedAt ? { startedAt: Date.now() / 1000 } : {}) });
      play();
    }, d.steps[0][0]);
  }, [apply]);
  useEffect(() => {
    if (!fake() || call.state === 'idle') return;
    let n = 0;
    const t = setInterval(() => {
      const c = last.current, his = c.state === 'speaking';
      const v = his || (c.hearing && !c.muted) ? Math.max(0, Math.sin((n += 0.55)) * 0.3 + Math.sin(n * 0.37) * 0.25 + Math.random() * 0.35 + 0.1) : Math.random() * 0.05;
      if (his) talk.value = withTiming(Math.min(1, v * 1.2), { duration: 70 });
      if (his || c.state === 'listening') sound(Math.min(1, v));
    }, 65);
    return () => clearInterval(t);
  }, [call.state, sound, talk]);

  const jump = useCallback((state: CallState) => { const i = demo.current.steps.findIndex(([, c]) => c.state === state); if (i >= 0) { const s = demo.current.steps.slice(i); play([[0, s[0][1]], ...s.slice(1)]); } }, [play]);

  const begin = useCallback(async (id: EmpId, read?: string) => {
    if (native && !fake()) {
      const mine = order.current, off = () => mine !== order.current;
      if (read && !DEMO) try { await ask2read(id, read); } catch (x) { if (off()) return; throw x; }
      if (off()) return;
      await native.start(id, employee(id)!.name, DEMO ? 'demo' : BASE, getToken()).catch((x) => { if (!off()) throw x; });
      if (off() && !starting.current) native.end();
      return;
    }
    if (!DEMO) throw new Error('المكالمات تشتغل على الآيفون بس.');
    apply({ ...IDLE, state: 'connecting', emp: id });
    play(script(read));
  }, [apply, play]);
  const start = useCallback((id: EmpId, read?: string) => {
    if (starting.current) return starting.current;
    const p: Promise<void> = begin(id, read).catch((x) => { if (starting.current === p) starting.current = null; throw x; });
    return (starting.current = p);
  }, [begin]);
  useEffect(() => { hangUp.current = () => { if (fake()) apply(IDLE); else native!.end(); }; }, [apply]);
  const patch = useCallback((c: Partial<CallEvent>) => apply({ ...last.current, ...c }), [apply]);

  const later = useCallback((text: string, file?: { id: string; name?: string }) => { const to = (who.current || last.current.emp) as EmpId; if (employee(to)) post.current(to, text, file ? { files: [file] } : undefined); }, []);
  const act = useMemo(() => ({
    end: () => { setDialing(''); if (last.current.state === 'idle') { order.current++; starting.current = null; } hangUp.current(); },
    mute: (on: boolean) => { if (fake()) patch({ muted: on, hearing: false }); else native!.setMuted(on); },
    speaker: () => { const on = !last.current.speaker; if (fake()) patch({ speaker: on }); else native!.setSpeaker(on); },
    sendNow: () => { if (!fake()) (FULL ? native!.sendNow() : nudge()); else if (last.current.hearing) jump('thinking'); },
    hold: (on: boolean) => { if (!fake()) native!.hold(on); else if (on) patch({ state: 'listening', hearing: true, muted: false }); else jump('thinking'); },
    hush: () => { if (!fake()) native!.hush(); else jump('listening'); },
    manual: (on: boolean) => { if (!fake()) native!.setManual(on); else patch({ manual: on }); },
    tell: async (text: string, file?: { id: string; name?: string }) => {
      const all = file ? text : [typed.current, text].filter(Boolean).join('\n');
      const off = () => last.current.state === 'idle' || (!!file && /held|connecting/.test(last.current.state));
      if (off()) return later(text, file);
      if (fake()) play(answer(file ? withFile(file, text) : all));
      else if (file?.name) {
        try { await native!.sendFile(BASE, getToken(), last.current.emp, file.id); if (off()) return later(text, file); await native!.tell(withFile(file, text), null); } catch (x) { if (off()) return later(text, file); throw x; }
      } else if (!file && /held|connecting/.test(last.current.state)) { owed.current = [owed.current, text].filter(Boolean).join('\n'); return; }
      else native!.tell(all, file?.id ?? null).catch(() => later(text, file));
      if (!file) setTimeout(() => { if (last.current.state === 'thinking' && !last.current.saying) typed.current = all; }, 60);
    },
  }), [apply, patch, jump, play, nudge, later]);

  const dial = useCallback((id: EmpId, read?: Message, short?: boolean) => {
    const idle = last.current.state === 'idle', there = at.current === `/chat/${id}` || (!idle && at.current === `/chat/${last.current.emp}`);
    if (idle && starting.current) return;
    setFault(null);
    if (idle) { quick2(!!short && !!read); reading.current = !!read; setDialing(id); start(id, read?.text).catch((x) => { setDialing(''); setFault({ emp: id, text: x?.message || 'ما قدرت أتصل، جرب مرة ثانية.' }); }); }
    else if (who.current !== id || (read && FULL)) {
      if (fake()) { reading.current = !!read; patch({ emp: id, state: 'speaking', saying: read?.text ?? `هلا __OWNER__، معك ${employee(id)!.name}.` }); }
      else (read ? ask2read(id, read.text) : Promise.resolve()).then(() => { reading.current = !!read; native!.transfer(id); }, () => { if (last.current.emp !== id) native!.transfer(id); });
    }
    if (!there && !short) { at.current = `/chat/${id}`; router.push({ pathname: '/chat/[id]', params: { id, call: '1' } }); }
  }, [start, patch, quick2]);

  const value = useMemo(() => ({ call, lines, brief: short, dialing, fault, talk, wave, dial, ...act }), [call, lines, short, dialing, fault, talk, wave, dial, act]);
  return <Ctx value={value}>{children}</Ctx>;
}

export const LABEL: Record<CallState, string> = { idle: 'انتهت المكالمة', connecting: 'يتصل…', listening: 'يسمعك', thinking: 'يفكر…', speaking: 'يتكلم', held: 'واقفة مؤقتًا' };
