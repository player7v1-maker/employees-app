import { usePathname } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { Linking, useWindowDimensions } from 'react-native';

export type Desk = {
  base: string; version: string; name: string;
  get(key: string): Promise<string | null>; set(key: string, value: string | null): Promise<void>;

  ask(title: string, text: string, buttons: string[]): Promise<number>;

  menu(items: (string | null)[]): Promise<number>;
  setting(key: string, value?: unknown): Promise<unknown>;
  settings(): Promise<Settings>;
  lockState(): Promise<{ on: boolean; locked: boolean }>; unlock(): Promise<boolean>;
  updateNow(): Promise<boolean | void>;

  tool(what: 'ask' | 'snip' | 'side'): Promise<void>;

  bar(side: boolean): Promise<void>; sideOn(): Promise<boolean>;
  ready(): void; zoom(by: number): void; copyPhoto(id: string): Promise<void>; save(id: string): Promise<boolean>;
  open(url: string): void;

  quickSaid(text: string): Promise<void>;
  copy(text: string): void;

  tell(state: unknown): void;
  drag(id: string): void;
  on(what: string, f: (x: any) => void): () => void;
};
export type Settings = { startup: boolean; tray: boolean; top: boolean; keysOn: boolean; hotkeys: { id: string; keys: string; name: string; ok: boolean }[]; update: string; version: string };
export const desk = (globalThis as { desk?: Desk }).desk;
export const DESK = !!desk;

export const MS = (ms: number) => (DESK ? Math.round(ms * 0.3) : ms);

export const HERE = DESK ? 'الجهاز' : 'الجوال';

const subs = new Set<() => void>(), watch = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const SIDE = 296, PANEL = 324;

export function useLayout() {
  const { width, height } = useWindowDimensions(), off = useSyncExternalStore(watch, () => closed), path = usePathname();
  const wide = DESK && width >= 860, panel = wide && width >= 1220 && !off && path.startsWith('/chat/');
  return { wide, panel, room: width - (wide ? SIDE : 0), width, height };
}

let seeing = true;
desk?.on('here', (v: boolean) => { seeing = v; subs.forEach((f) => f()); });
export const useHere = () => useSyncExternalStore(watch, () => seeing);

export function useRoom() {
  const { wide, panel, room, height } = useLayout();
  return { width: wide ? Math.min(room - (panel ? PANEL : 0), PAGE) : room, height };
}

export const openLink = (url: string) => { if (desk) desk.open(url); else Linking.openURL(url).catch(() => {}); };

export const PAGE = 820;

export type Command = 'mic' | 'attach' | 'focus' | 'back';
const hears = new Set<(c: Command) => unknown>();
export const onCommand = (f: (c: Command) => unknown) => { hears.add(f); return () => { hears.delete(f); }; };

export const command = (c: Command) => { let took = false; hears.forEach((f) => { if (f(c) === true) took = true; }); return took; };

let closed = false;
export const togglePanel = (to = !closed) => { closed = to; subs.forEach((f) => f()); desk?.set('panel', closed ? '0' : '1').catch(() => {}); };
desk?.get('panel').then((v) => { if (v === '0') togglePanel(true); }).catch(() => {});
