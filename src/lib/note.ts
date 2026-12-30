import { useEffect, useRef, useState } from 'react';
import { useSharedValue } from 'react-native-reanimated';
import native, { MORE } from '@modules/employee-call';
import { BASE, DEMO, getToken } from './api';
import { BARS } from './call';
import type { Employee } from './employees';

type Note = 'off' | 'on' | 'writing';
const REAL = () => !!native && !(DEMO && native.simulator);
const drop = () => { if (REAL()) native!.noteStop('', '', '', false).catch(() => {}); };
const SHOW = ['ذكرني بكرة العصر', 'أكلم المورد عن الكرتون'];
const PAUSE = 900, LONGEST = 100_000, FORGOT = 60_000;
const pauseFor = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function useNote(e: Employee, add: (text: string) => void) {
  const [note, setNote] = useState<Note>('off'), [error, setError] = useState(''), [seconds, setSeconds] = useState(0);
  const wave = useSharedValue<number[]>(Array(BARS).fill(0)), on = useRef(false), put = useRef(add);
  const part = useRef({ from: 0, voice: 0, heard: false, floor: 1 }), sending = useRef<Promise<void> | null>(null), got = useRef(0), opening = useRef<Promise<void> | null>(null), gone = useRef(false);
  useEffect(() => { put.current = add; });
  useEffect(() => { if (!error) return; const t = setTimeout(() => setError(''), 4500); return () => clearTimeout(t); }, [error]);

  const fresh = () => { part.current = { ...part.current, from: Date.now(), voice: Date.now(), heard: false }; };

  const write = (more = false) => {
    const said = REAL() ? (more ? native!.noteCut(BASE, getToken(), e.id) : native!.noteStop(BASE, getToken(), e.id, true)) : pauseFor(500).then(() => SHOW[got.current % SHOW.length]);
    const p = said.then((t) => { if (t.trim()) { got.current++; put.current(t.trim()); } }).finally(() => { if (sending.current === p) sending.current = null; });
    return (sending.current = p);
  };
  const open = async () => {
    for (let i = 0; REAL(); i++) { try { await native!.noteStart(); break; } catch (x) { if (i > 4 || !on.current) throw x; await pauseFor(80); } }
    if (gone.current) drop(); else fresh();
  };
  const why = (x: unknown, other: string) => (x instanceof Error && x.message ? x.message : other);
  const fail = (x: unknown, other: string) => { if (on.current) { on.current = false; drop(); } setNote('off'); setError(why(x, other)); };
  const start = () => { opening.current = begin(); };
  const begin = async () => {
    if (on.current || note !== 'off') return;
    on.current = true; got.current = 0; part.current.floor = 1; setError(''); setSeconds(0); setNote('on');
    try { if (REAL()) await native!.noteStart(); if (gone.current) drop(); else fresh(); } catch (x) { on.current = false; fail(x, 'ما قدرت أشغل المايك.'); }
  };

  const stop = async () => {
    if (!on.current) return true;
    on.current = false; setNote('writing');
    let ok = true;
    await opening.current?.catch(() => {});
    try { await sending.current; } catch {  }
    try { await write(); if (!got.current) setError('ما سمعت شي، جرب مرة ثانية.'); } catch (x) { if (!got.current || part.current.heard) { ok = false; setError(why(x, 'ما وصل كلامك، جرب مرة ثانية.')); } }
    setNote('off');
    return ok;
  };

  const cut = () => { const p = write(MORE); fresh(); if (!MORE) { opening.current = open(); opening.current.catch((x) => fail(x, 'المايك وقف، افتحه مرة ثانية.')); } p.catch((x) => fail(x, 'ما وصل كلامك، جرب مرة ثانية.')); };
  const hear = useRef((_: number) => {});
  useEffect(() => { hear.current = (v) => {
    const p = part.current, now = Date.now();
    p.floor = Math.min(0.08, v < p.floor ? v : p.floor * 1.01 + 0.0002);
    if (v > Math.max(0.05, p.floor * 2.5)) { p.voice = now; p.heard = true; }
    if (!on.current || sending.current) return;
    if (p.heard ? now - p.voice > PAUSE || now - p.from > LONGEST : false) cut();
    else if (!p.heard && now - p.from > FORGOT) stop();
  }; });
  useEffect(() => {
    if (note !== 'on') return;
    let bars = Array<number>(BARS).fill(0);
    const push = (v: number) => { bars = [...bars.slice(1), v]; wave.value = bars; hear.current(v); };
    const s = native?.addListener('onLevel', (x) => push(x.level));
    const t0 = Date.now(), fake = REAL() ? undefined : setInterval(() => push((Date.now() - t0) % 3600 < 2000 ? 0.15 + Math.random() * 0.6 : 0.01), 80);
    const t = setInterval(() => setSeconds(Math.round((Date.now() - t0) / 1000)), 1000);
    return () => { s?.remove(); clearInterval(t); clearInterval(fake); wave.value = Array(BARS).fill(0); };
  }, [note, wave]);
  useEffect(() => { gone.current = false; return () => { gone.current = true; if (on.current) { on.current = false; drop(); } }; }, []);
  return { note, error, setError, seconds, wave, start, stop };
}
