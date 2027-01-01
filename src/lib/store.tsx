import { usePathname } from 'expo-router';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import * as api from './api';
import type { Message } from './api';
import { desk, DESK, HERE } from './desk';
import { demo, demoJobs, demoPhotos, demoPlan, demoShop, demoWorks } from './demo';
import { EMPLOYEES, type EmpId } from './employees';
import * as letters from './letters';
import type { Photo } from './photo';
import { flat } from './rich';
import { drafted, drafts, files as held, stash, unstash } from './share';
import { ping } from './ping';
import * as plan from './plan';
import * as shop from './shop';
import { usePlanNear } from './plan-near';
import * as together from './together';
import * as SecureStore from './vault';
import { EMPTY, type Fill } from './form';
import { collect, isStep, type Work, type Works } from './steps';
import { open, track, type Job, type Jobs } from './work';
import native, { FILES, FULL, MORE } from '@modules/employee-call';

type Chats = Partial<Record<EmpId, Message[]>>;
type Box = { rev: number; chats: Chats; jobs?: Jobs; works?: Works; fills?: Record<string, Fill> };

const notes = () => ({ ...stash(), letters: letters.stash(), shared: together.stash(), plan: plan.stash(), shop: shop.stash() });

type Extra = { files?: { id: string; name?: string }[]; quote?: api.Quote; ask?: string; again?: string };
type Seen = Partial<Record<EmpId, number>>;
type Store = {
  ready: boolean; paired: boolean; online: boolean; pc: boolean; chats: Chats; seen: Seen; thinking: EmpId[];

  jobs: (emp: EmpId) => Job[];

  work: (id: string) => Work | undefined;
  works: Works;

  working: (emp: EmpId) => boolean;

  hurry: (emp: EmpId) => void;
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

  const last = list?.findLast((m) => m.status !== 'failed');
  if (!last || last.from === 'me') return undefined;
  const mine = list!.findLastIndex((m) => m.from === 'me' && m.status !== 'failed');
  return list!.slice(mine + 1).findLast((m) => m.need) ?? (last.at > seen && last.call == null && !last.quiet ? last : undefined);
}

export function openCard(list?: Message[]) {
  const i = list?.findLastIndex((m) => m.card) ?? -1, m = list?.[i];
  return m && Date.now() / 1000 - m.at < 86_400 && !list!.some((x) => !x.card && x.ask === m.ask && x.status !== 'failed') ? m : undefined;
}

const REFUSED = 'تمام، ما سويته.';
export const visible = (list: Message[] = []) => list.filter((m) => !m.ask || m.card || (m.from === 'me' ? m.text !== api.YES && m.text !== api.NO && !m.text.startsWith(letters.SEND) : m.text !== REFUSED));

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

const OPEN = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };
const get = async (k: string) => { for (let i = 0; ; i++) try { return await SecureStore.getItemAsync(k); } catch { if (i > 4) return null; await inFront(); await wait(400); } };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

function put(chats: Chats, emp: EmpId, msg: Message): Chats {
  const old = (chats[emp] ?? []).filter((m) => m.id !== msg.id);
  return { ...chats, [emp]: [...old, msg].sort((a, b) => a.at - b.at) };
}

function settle(chats: Chats, emp: EmpId, id: string, status?: Message['status']): Chats {
  const list = chats[emp], old = list?.find((m) => m.id === id);
  return !old?.status || old.status === status ? chats : { ...chats, [emp]: list!.map((m) => (m === old ? { ...m, status } : m)) };
}

function opened(text: string): Box | undefined {
  try {
    const { notes: n, ...b } = JSON.parse(text) as Box & { notes?: Partial<ReturnType<typeof notes>> };
    for (const [e, list] of Object.entries(b.chats)) b.chats[e as EmpId] = list!.filter((m) => !api.copied(m));
    for (const list of Object.values(b.chats)) for (const m of list!) if (m.status === 'sending' || m.status === 'waiting') m.status = !m.ask && Date.now() / 1000 - m.at < 86_400 ? 'waiting' : 'failed';
    if (!(b.rev > 0)) return undefined;
    try { unstash(n); letters.unstash(n?.letters); together.unstash(n?.shared); plan.unstash(n?.plan); shop.unstash(n?.shop); } catch {  }
    return b;
  } catch { return undefined; }
}

function merge(chats: Chats, rows: api.Sync['messages']): Chats {
  const next = { ...chats }, by = new Map<EmpId, Map<string, Message>>();
  for (const { emp, ...m } of rows) {
    if (!by.has(emp)) by.set(emp, new Map((chats[emp] ?? []).map((x) => [x.id, x])));
    by.get(emp)!.set(m.id, { ...m, ...api.untag(m.text, m.from === 'me') });
  }
  for (const [emp, all] of by) next[emp] = [...all.values()].sort((a, b) => a.at - b.at);
  return next;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(() => { if (api.DEMO) { demoPlan(); demoShop(); } return api.DEMO; });
  const [paired, setPaired] = useState(api.DEMO);
  const [online, setOnline] = useState(true);
  const [pc, setPc] = useState(true);

  const [box, draw] = useState<Box>(() => ((api.DEMO ? { rev: 0, chats: demo(), jobs: demoJobs(), works: demoWorks() } : { rev: 0, chats: {} })));

  const live = useRef(box), setBox = useCallback((f: Box | ((b: Box) => Box)) => { live.current = typeof f === 'function' ? f(live.current) : f; draw(live.current); }, []);
  const chats = box.chats;
  const setChats = useCallback((f: (c: Chats) => Chats) => setBox((b) => ({ ...b, chats: f(b.chats) })), [setBox]);
  const [seen, setSeen] = useState<Seen>(() => (api.DEMO ? allSeen() : {}));
  const [thinking, setThinking] = useState<EmpId[]>([]);
  const [later, setLater] = useState<Later>({});
  const [photos, setPhotos] = useState<Record<string, string>>(() => (api.DEMO ? demoPhotos() : {}));
  const keepPhoto = useCallback((p: Photo) => setPhotos((all) => (all[p.id] ? all : { ...all, [p.id]: p.uri })), []);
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
    if (api.DEMO || !MORE || !native) throw new Error(`الملف مو على هذا ${HERE}.`);
    const { uri } = await api.album(() => native!.getFile(api.BASE, api.getToken(), id, name));
    setPhotos((all) => ({ ...all, [id]: uri }));
  }, []);
  useEffect(() => {
    const add = (all: Record<string, string>) => setPhotos((now) => ({ ...all, ...now }));
    if (FULL) native?.photos().then(add).catch(() => {});
    if (FILES) native?.files().then(add).catch(() => {});
  }, []);
  const dirty = useRef(0), was = useRef('');
  const rev = useRef(0), turn = useRef<Partial<Record<EmpId, number>>>({});

  useEffect(() => {
    if (api.DEMO) return;
    (async () => {
      try {
        const [t, s, l] = await Promise.all([get('token'), get('seen'), get('later')]), k = await native?.kept().catch(() => null);

        const read = (x: string | null) => { try { const v = x ? JSON.parse(x) : undefined; return v && typeof v === 'object' ? v : undefined; } catch { return undefined; } };
        const [old, then] = [read(s), read(l)];
        if (old) { seenRef.current = old; setSeen(old); }
        if (then) { laterRef.current = then; setLater(then); }
        together.connect(api.share);
        if (t && k) { const b = opened(k); if (b) { rev.current = b.rev; was.current = JSON.stringify(notes()); setBox(b); } }
        if (t) { api.setToken(t); setPaired(true); }
      } finally { setReady(true); }
    })();
  }, [setBox]);

  const save = useCallback(() => { const n = notes(); dirty.current = 0; was.current = JSON.stringify(n); native?.keep(JSON.stringify({ ...live.current, notes: n })).catch(() => {}); }, []);
  useEffect(() => {
    if (api.DEMO || !paired || !box.rev) return;
    dirty.current ||= Date.now();
    const t = setTimeout(save, Math.max(0, 1200 - (Date.now() - dirty.current)));
    return () => clearTimeout(t);
  }, [box, paired, save]);

  useEffect(() => {
    if (api.DEMO || !paired) return;
    const s = AppState.addEventListener('change', (x) => { if (x !== 'active' && live.current.rev && (dirty.current || was.current !== JSON.stringify(notes()))) save(); });
    return () => s.remove();
  }, [paired, save]);

  useEffect(() => {
    if (!desk || !paired) return;
    const go = () => { if (live.current.rev && (dirty.current || was.current !== JSON.stringify(notes()))) save(); }, t = setInterval(go, 3000), off = desk.on('saveNow', go);
    return () => { clearInterval(t); off(); };
  }, [paired, save]);

  const path = usePathname(), at = useRef(path);
  useEffect(() => { at.current = path; }, [path]);
  const front = useRef(0), hushed = useRef(false);
  useEffect(() => { const s = AppState.addEventListener('change', (x) => { if (x === 'background') front.current = Infinity; else if (x === 'active' && front.current === Infinity) front.current = Date.now() / 1000; }); return () => s.remove(); }, []);

  const arrived = useCallback((emp: EmpId, text: string, id: string, when: number, ask?: string, need?: boolean, picks?: string[]) => { if (when > front.current - 2) ping(emp, text, id, at.current, hushed.current, ask, need, picks); }, []);

  const seenRef = useRef(seen), laterRef = useRef(later);
  const keepSeen = useCallback((next: Seen) => { seenRef.current = next; setSeen(next); if (!api.DEMO) SecureStore.setItemAsync('seen', JSON.stringify(next), OPEN).catch(() => {}); }, []);
  const keepLater = useCallback((next: Later) => { laterRef.current = next; setLater(next); if (!api.DEMO) SecureStore.setItemAsync('later', JSON.stringify(next), OPEN).catch(() => {}); }, []);

  const alarm = useCallback((emp: EmpId, m: Message | undefined, when = 0) => { if (FILES) native?.remind(emp, !m ? '' : m.card ? `${api.hide(m.ask!)}${m.text}\n\n${api.HINT}` : api.gist(m), m ? when : 0).catch(() => {}); }, []);

  const join = useCallback((r: api.Sync) => {
    const got = together.receive(r);
    if (!got) return;
    const old = { ...seenRef.current }, after = { ...laterRef.current }, fills: Record<string, Fill> = {};
    let s = false, l = false;
    for (const [key, v] of Object.entries(got.news)) {
      const [kind, id] = together.parts(key), emp = id as EmpId;
      if (kind === 'seen' && typeof v === 'number') { if (v > (old[emp] ?? 0)) { old[emp] = v; s = true; if (DESK) native?.read?.(emp); } }
      else if (kind === 'later') { l = true; const x = v as Later[EmpId] | null; if (x) after[emp] = x; else delete after[emp]; const m = x?.at && x.at * 1000 > Date.now() ? live.current.chats[emp]?.find((y) => y.id === x.id) : undefined; alarm(emp, m, x?.at); }
      else if (kind === 'draft') drafted(emp, typeof v === 'string' ? v : '');
      else if (kind === 'fill' && id.startsWith('plan-')) plan.receive(id, v);
      else if (kind === 'fill' && id === 'shop') shop.receive(v);
      else if (kind === 'fill' && v) fills[id] = v as Fill;
      else if (kind === 'brief' && typeof v === 'string') SecureStore.setItemAsync('brief', v).catch(() => {});
    }
    if (s) keepSeen(old);
    if (l) keepLater(after);
    if (Object.keys(fills).length) setBox((b) => ({ ...b, fills: { ...b.fills, ...fills } }));
    if (!got.first) return;

    const has = (k: string) => k in (r.state ?? {});
    for (const [emp, v] of Object.entries(old)) if (v !== r.state?.[`seen:${emp}`]) together.tell(`seen:${emp}`, v);
    for (const [emp, v] of Object.entries(after)) if (!has(`later:${emp}`)) together.tell(`later:${emp}`, v);
    plan.offer(has);
    for (const [emp, t] of drafts) if (t.trim() && !has(together.draftKey(emp))) together.tell(together.draftKey(emp), t);
    SecureStore.getItemAsync('brief').then((v) => { if (v && !has('brief')) together.tell('brief', v); }).catch(() => {});
  }, [alarm, keepSeen, keepLater, setBox]);

  const there = useRef(new Set<string>()), tries = useRef(new Map<string, number>()), net = useRef(true), home = useRef(true);

  const deliver = useCallback(async (emp: EmpId, msg: Message) => {
    let status: Message['status'];
    try {
      for (const f of api.attached(msg)) if (!there.current.has(f.id)) { await (f.name ? native!.sendFile(api.BASE, api.getToken(), emp, f.id) : native!.sendPhoto(api.BASE, api.getToken(), emp, f.id)); there.current.add(f.id); }
      await api.send(emp, msg.id, api.wire(msg));
      tries.current.delete(msg.id);
    } catch (x) {

      const why = (x as Error)?.message ?? '', n = (tries.current.get(msg.id) ?? 0) + (/^\d{3}$/.test(why) || (msg.photo && net.current) ? 1 : 0), no = x instanceof api.AuthError || /^4(?!08|29)\d\d$/.test(why);
      tries.current.set(msg.id, n);
      status = msg.ask || no || n > 3 ? 'failed' : 'waiting';
    }
    setChats((c) => settle(c, emp, msg.id, status));
    return !live.current.chats[emp]?.some((m) => m.id === msg.id && m.status === 'waiting');
  }, [setChats]);

  const lines = useRef(new Set<EmpId>());
  const pump = useCallback(async (emp: EmpId) => {
    if (lines.current.has(emp)) return;
    lines.current.add(emp);
    try {
      for (;;) {

        const m = live.current.chats[emp]?.find((x) => !x.ask && (x.status === 'sending' || (x.status === 'waiting' && (home.current || !x.photo))));
        if (!m) return;
        setChats((c) => settle(c, emp, m.id, 'sending'));
        if (!(await deliver(emp, m)) && (home.current || !m.photo)) return setChats((c) => ({ ...c, [emp]: c[emp]?.map((x) => (x.status === 'sending' && !x.ask ? { ...x, status: 'waiting' as const } : x)) }));
      }
    } finally { lines.current.delete(emp); }
  }, [deliver, setChats]);
  const flush = useCallback(() => { for (const [emp, all] of Object.entries(live.current.chats)) if (all!.some((m) => m.status === 'waiting')) pump(emp as EmpId); }, [pump]);

  useEffect(() => {
    if (!paired || api.DEMO) return;
    let on = true;
    let fails = 0;
    let first = true;

    let wake: AbortController | undefined, rouse = () => {};
    const s = AppState.addEventListener('change', (x) => { if (x === 'active') { wake?.abort(); rouse(); } });
    const h = native?.addListener('onHere', () => { wake?.abort(); rouse(); });
    const nap = (ms: number) => new Promise<void>((done) => { const t = setTimeout(done, ms); rouse = () => { clearTimeout(t); done(); }; });
    (async () => {
      while (on) {
        await inFront();
        if (!on) return;
        try {
          wake = new AbortController();
          const r = await api.sync(rev.current, first, wake.signal, together.since(), DESK && native?.here ? native.here() : AppState.currentState === 'active');
          if (!on) return;
          const news = r.messages.filter((m) => !isStep(m)).flatMap(api.mirror);
          if (AppState.currentState === 'background') continue;
          fails = 0; hushed.current = !!r.hush;
          rev.current = r.rev;
          native?.seen(r.rev);
          net.current = true; home.current = r.pc;
          setOnline(true); setPc(r.pc); setThinking(r.thinking);

          if (!first) for (const m of new Map(news.filter((x) => x.from === 'emp' && x.call == null && !x.quiet).map((x) => [x.emp, x])).values()) { const x = { ...m, ...api.untag(m.text) }; arrived(m.emp, flat(api.gist(x)), m.id, m.at, x.card && !x.text.includes(letters.MARK) ? x.ask : undefined, !!x.need || !!x.card, x.need && !x.many && !x.form ? x.picks : undefined); }
          first = false;
          if (r.messages.length) setBox((b) => ({ ...b, rev: r.rev, chats: merge(b.chats, news), jobs: track(b.jobs, r.messages.filter((m) => !isStep(m))), works: collect(b.works, r.messages) }));
          join(r);
          for (const m of r.messages) plan.fromTeam(m);
          flush();
          if (!r.rev) await wait(3000);
        } catch (e) {
          if (!on) return;
          if (e instanceof api.AuthError) { await SecureStore.deleteItemAsync('token'); native?.unwatch(); native?.keep(null); together.forget(); plan.forget(); shop.forget(); setPaired(false); return; }
          if (wake?.signal.aborted) continue;
          net.current = false;
          if (++fails > 1) setOnline(false);
          await nap(Math.min(15_000, 1000 * 2 ** fails));
        }
      }
    })();
    return () => { on = false; s.remove(); h?.remove(); wake?.abort(); rouse(); };
  }, [paired, arrived, flush, setBox, join]);

  const link = useCallback(async (code: string) => {
    const { token } = await api.pair(code);

    await SecureStore.setItemAsync('token', token, OPEN);
    api.setToken(token);
    rev.current = 0; together.forget(); plan.forget(); shop.forget();

    asked.current.clear(); lost.current.clear(); there.current.clear(); held.clear(); setPhotos({});
    setBox({ rev: 0, chats: {} });
    setPaired(true);
  }, [setBox]);

  const tryDemo = useCallback(() => {
    api.setDemo(); demoPlan(); demoShop();
    setBox({ rev: 0, chats: demo(), jobs: demoJobs(), works: demoWorks() }); setPhotos((all) => ({ ...demoPhotos(), ...all })); setSeen(allSeen()); setPaired(true);
  }, [setBox]);

  useEffect(() => {
    if (!paired || !native) return;
    native.allowNotifications();
    native.watch(api.DEMO ? 'demo' : api.BASE, api.getToken(), NAMES);
  }, [paired]);

  useEffect(() => { if (paired && pc && native && !api.DEMO) api.hello(native.version); }, [paired, pc]);

  const tapped = useRef({ what: '', at: 0 });
  const send = useCallback((emp: EmpId, text: string, { files = [], quote, ask, again }: Extra = {}) => {
    const [file, ...extra] = files, list = live.current.chats[emp] ?? [], old = again ? list.find((m) => m.id === again) : undefined, now = Date.now() / 1000;
    if (again && old?.status !== 'failed' && old?.status !== 'waiting') return;

    if (!again && ask && list.some((m) => m.from === 'me' && m.ask === ask && m.status !== 'failed')) return;
    if (!again && !ask && !files.length && tapped.current.what === `${emp} ${text}` && now - tapped.current.at < 0.7) return;
    tapped.current = { what: `${emp} ${text}`, at: now };

    const at = old?.status === 'waiting' ? old.at : Math.max(now, (list.at(-1)?.at ?? 0) + 0.001);
    const msg: Message = { id: again ?? newId(), from: 'me', text, photo: file?.id, name: file?.name, ...(extra.length && { extra: extra.map(({ id, name }) => ({ id, name })) }), quote, ask, at, status: 'sending' };
    if (again) tries.current.delete(again);
    setChats((c) => put(c, emp, msg));
    if (api.DEMO) {
      setChats((c) => put(c, emp, { ...msg, status: undefined }));
      const now = Date.now(), due = (turn.current[emp] = Math.max(now, turn.current[emp] ?? 0) + 1800);
      setThinking((t) => [...new Set([...t, emp])]);
      const answer = !ask ? 'أبشر، وصلت.' : text === api.YES || text.startsWith(letters.SEND) ? 'انرسل ✅' : 'تمام، ما سويته.';
      const go = () => { waits.current.delete(msg.id); if (turn.current[emp] === due) setThinking((t) => t.filter((x) => x !== emp)); arrived(emp, answer, newId(), Infinity); setChats((c) => put(c, emp, { id: `re-${msg.id}`, from: 'emp', text: answer, ask, at: Date.now() / 1000 })); };
      waits.current.set(msg.id, { emp, go, timer: setTimeout(go, due - now) });
      return;
    }
    if (ask) deliver(emp, msg); else pump(emp);
  }, [setChats, arrived, deliver, pump]);

  const waits = useRef(new Map<string, { emp: EmpId; go: () => void; timer: ReturnType<typeof setTimeout> }>());
  const hurry = useCallback((emp: EmpId) => {
    if (!api.DEMO) { api.hurry(emp).catch(() => {}); return; }
    const mine = [...waits.current.entries()].filter(([, w]) => w.emp === emp).slice(1);
    for (const [, w] of mine) { clearTimeout(w.timer); w.go(); }
  }, []);
  const fill = useCallback((id: string) => box.fills?.[id] ?? EMPTY, [box.fills]);
  const setFill = useCallback((id: string, f: Fill) => { setBox((b) => ({ ...b, fills: { ...b.fills, [id]: f } })); if (!api.DEMO) together.tell(`fill:${id}`, f, 700); }, [setBox]);

  const markSeen = useCallback((emp: EmpId) => {
    const last = live.current.chats[emp]?.findLast((m) => !m.status)?.at ?? 0, was = seenRef.current[emp] ?? 0;
    if (DESK) native?.read?.(emp);
    if (was >= last) return;
    const at = last;
    keepSeen({ ...seenRef.current, [emp]: at });
    if (!api.DEMO) together.tell(`seen:${emp}`, at);
  }, [keepSeen]);

  const park = useCallback((emp: EmpId, m: Message, how: { off?: boolean; at?: number } = {}) => {
    const x = { id: m.id, ...how };
    keepLater({ ...laterRef.current, [emp]: x });
    if (!api.DEMO) together.tell(`later:${emp}`, x);
    alarm(emp, m, how.at);
  }, [keepLater, alarm]);

  useEffect(() => {
    const set = (Object.entries(later) as [EmpId, NonNullable<Later[EmpId]>][]).filter(([, l]) => l.at && l.at * 1000 > Date.now());
    if (!set.length || !box.rev) return;
    for (const [emp, l] of set) { const m = pending(box.chats[emp])?.m; if (m?.id !== l.id) { alarm(emp, undefined); keepLater({ ...laterRef.current, [emp]: { id: l.id } }); together.tell(`later:${emp}`, { id: l.id }); } }
    const t = setTimeout(() => setLater((x) => ({ ...x })), Math.min(2 ** 31 - 1, Math.min(...set.map(([, l]) => l.at! * 1000)) - Date.now() + 300));
    return () => clearTimeout(t);
  }, [later, box, alarm, keepLater]);

  const jobs = useCallback((emp: EmpId) => open(box.jobs?.[emp], box.works), [box.jobs, box.works]);
  const works = useMemo(() => box.works ?? {}, [box.works]);
  const work = useCallback((id: string) => box.works?.[id], [box.works]);
  const working = useCallback((emp: EmpId) => thinking.includes(emp) || jobs(emp).length > 0, [thinking, jobs]);
  usePlanNear(paired, pc && online);
  const value = useMemo(() => ({ ready, paired, online, pc, chats, seen, thinking, jobs, work, works, working, photos, keepPhoto, fetchPhoto, fetchFile, link, tryDemo, send, hurry, fill, setFill, markSeen, later, park }), [ready, paired, online, pc, chats, seen, thinking, jobs, work, works, working, photos, keepPhoto, fetchPhoto, fetchFile, link, tryDemo, send, hurry, fill, setFill, markSeen, later, park]);
  return <Ctx value={value}>{children}</Ctx>;
}
