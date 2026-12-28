import * as SecureStore from 'expo-secure-store';
import { usePathname } from 'expo-router';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import * as api from './api';
import type { Message } from './api';
import { demo, demoJobs, demoWorks } from './demo';
import { EMPLOYEES, type EmpId } from './employees';
import type { Photo } from './photo';
import { ping } from './ping';
import { EMPTY, type Fill } from './form';
import { SEND } from './letters';
import { collect, isStep, type Work, type Works } from './steps';
import { open, track, type Job, type Jobs } from './work';
import native, { FILES, FULL, MORE } from '@modules/employee-call';

type Chats = Partial<Record<EmpId, Message[]>>;
type Box = { rev: number; chats: Chats; jobs?: Jobs; works?: Works; fills?: Record<string, Fill> };

type Extra = { files?: { id: string; name?: string }[]; quote?: api.Quote; ask?: string; again?: string };
type Seen = Partial<Record<EmpId, number>>;
type Store = {
  ready: boolean; paired: boolean; online: boolean; pc: boolean; chats: Chats; seen: Seen; thinking: EmpId[];

  jobs: (emp: EmpId) => Job[];

  work: (id: string) => Work | undefined;
  works: Works;

  working: (emp: EmpId) => boolean;
  link: (code: string) => Promise<void>;
  tryDemo: () => void;

  photos: Record<string, string>;
  keepPhoto: (p: Photo) => void;

  fetchPhoto: (id: string, again?: boolean) => Promise<void>;

  fetchFile: (id: string, name: string) => Promise<void>;
  send: (emp: EmpId, text: string, more?: Extra) => void;

  fill: (id: string) => Fill;
  setFill: (id: string, f: Fill) => void;
  markSeen: (emp: EmpId) => void;
  later: Later;

  park: (emp: EmpId, m: Message, how?: { off?: boolean; at?: number }) => void;
};

type Later = Partial<Record<EmpId, { id: string; off?: boolean; at?: number }>>;

export const parked = (l: Later[EmpId], m: Message) => (l?.id === m.id && !(l.at && l.at * 1000 <= Date.now()) ? l : undefined);
const Ctx = createContext<Store | null>(null);
export const useStore = () => use(Ctx)!;

export function waiting(list: Message[] | undefined, seen = 0) {
  const last = list?.at(-1);
  if (!last || last.from === 'me') return undefined;
  const mine = list!.findLastIndex((m) => m.from === 'me');
  return list!.slice(mine + 1).findLast((m) => m.need) ?? (last.at > seen && last.call == null && !last.quiet ? last : undefined);
}

export function openCard(list?: Message[]) {
  const i = list?.findLastIndex((m) => m.card) ?? -1, m = list?.[i];
  return m && Date.now() / 1000 - m.at < 86_400 && !list!.slice(i + 1).some((x) => x.ask === m.ask && x.status !== 'failed') ? m : undefined;
}

const REFUSED = 'تمام، ما سويته.';
export const visible = (list: Message[] = []) => list.filter((m) => !m.ask || m.card || (m.from === 'me' ? m.text !== api.YES && m.text !== api.NO && !m.text.startsWith(SEND) : m.text !== REFUSED));

export type Item = { kind: 'card' | 'ask' | 'new'; m: Message };
export function pending(list?: Message[], seen = 0): Item | undefined {
  const card = openCard(list), m = card ?? waiting(list?.filter((x) => !x.card), seen);
  if (!m) return undefined;
  if (!card && m.ask && list!.some((x) => x.from === 'me' && x.ask === m.ask && x.text === api.NO)) return undefined;
  return { kind: card ? 'card' : m.need ? 'ask' : 'new', m };
}

export function doing(list?: Message[]) {
  const m = list?.findLast((x) => x.from === 'me' && !api.isCall(x));
  return (m?.ask ? list!.find((x) => x.card && x.ask === m.ask)?.text.split('\n')[0] : m?.text || m?.name) ?? '';
}

export function useDesk() {
  const { chats, seen, later } = useStore();
  const all = EMPLOYEES.flatMap((e) => { const p = pending(chats[e.id], seen[e.id]), l = p && parked(later[e.id], p.m); return p ? [{ e, ...p, seen: p.kind !== 'new' ? l : undefined }] : []; }).sort((a, b) => b.m.at - a.m.at);
  return { need: [...all.filter((n) => n.kind === 'card'), ...all.filter((n) => n.kind === 'ask')].filter((n) => !n.seen), parked: all.filter((n) => n.seen && !n.seen.off), news: all.filter((n) => n.kind === 'new') };
}

const NAMES = Object.fromEntries(EMPLOYEES.map((e) => [e.id, e.name]));
const allSeen = () => Object.fromEntries(EMPLOYEES.map((e) => [e.id, Infinity])) as Seen;

const inFront = () => new Promise<void>((done) => {
  if (AppState.currentState !== 'background') return done();
  const s = AppState.addEventListener('change', (x) => { if (x !== 'background') { s.remove(); done(); } });
});
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

function put(chats: Chats, emp: EmpId, msg: Message): Chats {
  const old = (chats[emp] ?? []).filter((m) => m.id !== msg.id);
  return { ...chats, [emp]: [...old, msg].sort((a, b) => a.at - b.at) };
}

function opened(text: string): Box | undefined {
  try {
    const b = JSON.parse(text) as Box;
    for (const [e, list] of Object.entries(b.chats)) b.chats[e as EmpId] = list!.filter((m) => !api.copied(m));
    for (const list of Object.values(b.chats)) for (const m of list!) if (m.status === 'sending' || m.status === 'waiting') m.status = !m.ask && Date.now() / 1000 - m.at < 86_400 ? 'waiting' : 'failed';
    return b.rev > 0 ? b : undefined;
  } catch { return undefined; }
}

function merge(chats: Chats, rows: api.Sync['messages']): Chats {
  const next = { ...chats }, by = new Map<EmpId, Map<string, Message>>();
  for (const { emp, ...m } of rows) {
    if (!by.has(emp)) by.set(emp, new Map((chats[emp] ?? []).map((x) => [x.id, x])));
    by.get(emp)!.set(m.id, { ...m, ...api.untag(m.text) });
  }
  for (const [emp, all] of by) next[emp] = [...all.values()].sort((a, b) => a.at - b.at);
  return next;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(api.DEMO);
  const [paired, setPaired] = useState(api.DEMO);
  const [online, setOnline] = useState(true);
  const [pc, setPc] = useState(true);

  const [box, setBox] = useState<Box>(() => ((api.DEMO ? { rev: 0, chats: demo(), jobs: demoJobs(), works: demoWorks() } : { rev: 0, chats: {} })));
  const chats = box.chats;
  const setChats = useCallback((f: (c: Chats) => Chats) => setBox((b) => ({ ...b, chats: f(b.chats) })), []);
  const [seen, setSeen] = useState<Seen>(() => (api.DEMO ? allSeen() : {}));
  const [thinking, setThinking] = useState<EmpId[]>([]);
  const [later, setLater] = useState<Later>({});
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const keepPhoto = useCallback((p: Photo) => setPhotos((all) => ({ ...all, [p.id]: p.uri })), []);
  const asked = useRef(new Map<string, Promise<void>>()), lost = useRef(new Map<string, number>());
  const fetchPhoto = useCallback((id: string, again = false) => {
    if (api.DEMO) return Promise.reject(new Error('demo'));
    let p = asked.current.get(id);

    if (!p && !again && Date.now() - (lost.current.get(id) ?? 0) < 60_000) return Promise.reject(new Error('lost'));
    if (!p) {

      p = api.getPhoto(id).then(async (data) => {
        const uri = FULL && native ? await native.photo(data, id).catch(() => data) : data;
        setPhotos((all) => ({ ...all, [id]: uri }));
      });
      p.catch(() => { asked.current.delete(id); lost.current.set(id, Date.now()); });
      asked.current.set(id, p);
    }
    return p;
  }, []);
  const fetchFile = useCallback(async (id: string, name: string) => {
    if (api.DEMO || !MORE || !native) throw new Error('الملف مو على هذا الجوال.');
    const { uri } = await native.getFile(api.BASE, api.getToken(), id, name);
    setPhotos((all) => ({ ...all, [id]: uri }));
  }, []);
  useEffect(() => {
    const add = (all: Record<string, string>) => setPhotos((now) => ({ ...all, ...now }));
    if (FULL) native?.photos().then(add).catch(() => {});
    if (FILES) native?.files().then(add).catch(() => {});
  }, []);
  const flush = useRef(() => {}), flushing = useRef(false), dirty = useRef(0);
  const rev = useRef(0), turn = useRef<Partial<Record<EmpId, number>>>({});

  useEffect(() => {
    if (api.DEMO) return;
    (async () => {
      try {
        const [t, s, k, l] = await Promise.all([SecureStore.getItemAsync('token'), SecureStore.getItemAsync('seen'), native?.kept().catch(() => null), SecureStore.getItemAsync('later')]);

        const read = (x: string | null) => { try { const v = x ? JSON.parse(x) : undefined; return v && typeof v === 'object' ? v : undefined; } catch { return undefined; } };
        const [was, then] = [read(s), read(l)];
        if (was) setSeen(was);
        if (then) setLater(then);
        if (t && k) { const b = opened(k); if (b) { rev.current = b.rev; setBox(b); } }
        if (t) { api.setToken(t); setPaired(true); }
      } finally { setReady(true); }
    })();
  }, []);

  useEffect(() => {
    if (api.DEMO || !paired || !box.rev) return;
    dirty.current ||= Date.now();
    const t = setTimeout(() => { dirty.current = 0; native?.keep(JSON.stringify(box)).catch(() => {}); }, Math.max(0, 1200 - (Date.now() - dirty.current)));
    return () => clearTimeout(t);
  }, [box, paired]);

  const path = usePathname(), at = useRef(path);
  useEffect(() => { at.current = path; }, [path]);
  const front = useRef(0);
  useEffect(() => { const s = AppState.addEventListener('change', (x) => { if (x === 'background') front.current = Infinity; else if (x === 'active' && front.current === Infinity) front.current = Date.now() / 1000; }); return () => s.remove(); }, []);

  const arrived = useCallback((emp: EmpId, text: string, id: string, when: number) => { if (when > front.current - 2) ping(emp, text, id, at.current); }, []);

  useEffect(() => {
    if (!paired || api.DEMO) return;
    let on = true;
    let fails = 0;
    let first = true;

    let wake: AbortController | undefined, rouse = () => {};
    const s = AppState.addEventListener('change', (x) => { if (x === 'active') { wake?.abort(); rouse(); } });
    const nap = (ms: number) => new Promise<void>((done) => { const t = setTimeout(done, ms); rouse = () => { clearTimeout(t); done(); }; });
    (async () => {
      while (on) {
        await inFront();
        if (!on) return;
        try {
          wake = new AbortController();
          const r = await api.sync(rev.current, first, wake.signal);
          if (!on) return;
          const news = r.messages.filter((m) => !isStep(m)).flatMap(api.mirror);
          if (AppState.currentState === 'background') continue;
          fails = 0;
          rev.current = r.rev;
          native?.seen(r.rev);
          setOnline(true); setPc(r.pc); setThinking(r.thinking);

          if (!first) for (const m of new Map(news.filter((x) => x.from === 'emp' && x.call == null && !x.quiet).map((x) => [x.emp, x])).values()) arrived(m.emp, api.untag(m.text).text, m.id, m.at);
          first = false;
          flush.current();
          if (!r.rev) await wait(3000);
          if (r.messages.length) setBox((b) => ({ ...b, rev: r.rev, chats: merge(b.chats, news), jobs: track(b.jobs, r.messages.filter((m) => !isStep(m))), works: collect(b.works, r.messages) }));
        } catch (e) {
          if (!on) return;
          if (e instanceof api.AuthError) { await SecureStore.deleteItemAsync('token'); native?.unwatch(); native?.keep(null); setPaired(false); return; }
          if (wake?.signal.aborted) continue;
          if (++fails > 1) setOnline(false);
          await nap(Math.min(15_000, 1000 * 2 ** fails));
        }
      }
    })();
    return () => { on = false; s.remove(); wake?.abort(); rouse(); };
  }, [paired, arrived]);

  const link = useCallback(async (code: string) => {
    const { token } = await api.pair(code);

    await SecureStore.setItemAsync('token', token, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
    api.setToken(token);
    rev.current = 0;
    setBox({ rev: 0, chats: {} });
    setPaired(true);
  }, []);

  const tryDemo = useCallback(() => {
    api.setDemo();
    setBox({ rev: 0, chats: demo(), jobs: demoJobs(), works: demoWorks() }); setSeen(allSeen()); setPaired(true);
  }, []);

  useEffect(() => {
    if (!paired || !native) return;
    native.allowNotifications();
    if (!api.DEMO) api.hello(native.version);
    native.watch(api.DEMO ? 'demo' : api.BASE, api.getToken(), NAMES);
  }, [paired]);

  const there = useRef(new Set<string>()), tries = useRef(new Map<string, number>());
  const deliver = useCallback(async (emp: EmpId, msg: Message) => {
    try {
      for (const f of api.attached(msg)) if (!there.current.has(f.id)) { await (f.name ? native!.sendFile(api.BASE, api.getToken(), emp, f.id) : native!.sendPhoto(api.BASE, api.getToken(), emp, f.id)); there.current.add(f.id); }
      await api.send(emp, msg.id, api.wire(msg));
      tries.current.delete(msg.id);
      setChats((c) => put(c, emp, { ...msg, status: undefined }));
    } catch (x) {

      const n = (tries.current.get(msg.id) ?? 0) + 1, no = x instanceof api.AuthError || /^4(?!08|29)\d\d$/.test((x as Error)?.message ?? '');
      tries.current.set(msg.id, n);
      setChats((c) => put(c, emp, { ...msg, status: msg.ask || no || n > 3 ? 'failed' : 'waiting' }));
    }
  }, [setChats]);
  useEffect(() => { flush.current = async () => {
    const list = (Object.entries(chats) as [EmpId, Message[]][]).flatMap(([emp, all]) => all.filter((m) => m.status === 'waiting').map((m) => ({ emp, m }))).sort((a, b) => a.m.at - b.m.at);
    if (!list.length || flushing.current) return;
    flushing.current = true;
    try { for (const { emp, m } of list) { setChats((c) => put(c, emp, { ...m, status: 'sending' })); await deliver(emp, m); } } finally { flushing.current = false; }
  }; }, [chats, deliver, setChats]);

  const send = useCallback((emp: EmpId, text: string, { files = [], quote, ask, again }: Extra = {}) => {
    const [file, ...extra] = files;
    const msg: Message = { id: again ?? newId(), from: 'me', text, photo: file?.id, name: file?.name, ...(extra.length && { extra }), quote, ask, at: Date.now() / 1000, status: 'sending' };
    if (again) tries.current.delete(again);
    setChats((c) => put(c, emp, msg));
    if (api.DEMO) {
      setChats((c) => put(c, emp, { ...msg, status: undefined }));
      const now = Date.now(), due = (turn.current[emp] = Math.max(now, turn.current[emp] ?? 0) + 1800);
      setThinking((t) => [...new Set([...t, emp])]);
      const answer = !ask ? 'أبشر، وصلت.' : text === api.YES || text.startsWith(SEND) ? 'انرسل ✅' : 'تمام، ما سويته.';
      setTimeout(() => { if (turn.current[emp] === due) setThinking((t) => t.filter((x) => x !== emp)); arrived(emp, answer, newId(), Infinity); setChats((c) => put(c, emp, { id: `re-${msg.id}`, from: 'emp', text: answer, ask, at: Date.now() / 1000 })); }, due - now);
      return;
    }
    deliver(emp, msg);
  }, [setChats, arrived, deliver]);
  const fill = useCallback((id: string) => box.fills?.[id] ?? EMPTY, [box.fills]);
  const setFill = useCallback((id: string, f: Fill) => setBox((b) => ({ ...b, fills: { ...b.fills, [id]: f } })), []);

  const markSeen = useCallback((emp: EmpId) => {
    setSeen((s) => {
      const next = { ...s, [emp]: Date.now() / 1000 };
      if (!api.DEMO) SecureStore.setItemAsync('seen', JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const park = useCallback((emp: EmpId, m: Message, how: { off?: boolean; at?: number } = {}) => {
    setLater((l) => {
      const next = { ...l, [emp]: { id: m.id, ...how } };
      if (!api.DEMO) SecureStore.setItemAsync('later', JSON.stringify(next)).catch(() => {});
      return next;
    });
    if (FILES) native?.remind(emp, m.card ? `${api.hide(m.ask!)}${m.text}\n\n${api.HINT}` : m.text, how.at ?? 0).catch(() => {});
  }, []);

  useEffect(() => {
    const set = (Object.entries(later) as [EmpId, NonNullable<Later[EmpId]>][]).filter(([, l]) => l.at && l.at * 1000 > Date.now());
    if (!set.length || !box.rev) return;
    for (const [emp, l] of set) { const m = pending(box.chats[emp])?.m; if (m?.id !== l.id) { native?.remind(emp, '', 0).catch(() => {}); setLater((x) => ({ ...x, [emp]: { id: l.id } })); } }
    const t = setTimeout(() => setLater((x) => ({ ...x })), Math.min(2 ** 31 - 1, Math.min(...set.map(([, l]) => l.at! * 1000)) - Date.now() + 300));
    return () => clearTimeout(t);
  }, [later, box]);

  const jobs = useCallback((emp: EmpId) => open(box.jobs?.[emp]), [box.jobs]);
  const works = useMemo(() => box.works ?? {}, [box.works]);
  const work = useCallback((id: string) => box.works?.[id], [box.works]);
  const working = useCallback((emp: EmpId) => thinking.includes(emp) || jobs(emp).length > 0, [thinking, jobs]);
  const value = useMemo(() => ({ ready, paired, online, pc, chats, seen, thinking, jobs, work, works, working, photos, keepPhoto, fetchPhoto, fetchFile, link, tryDemo, send, fill, setFill, markSeen, later, park }), [ready, paired, online, pc, chats, seen, thinking, jobs, work, works, working, photos, keepPhoto, fetchPhoto, fetchFile, link, tryDemo, send, fill, setFill, markSeen, later, park]);
  return <Ctx value={value}>{children}</Ctx>;
}
