import { requireOptionalNativeModule, type NativeModule } from 'expo';

export type CallState = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'held';
export type CallEvent = {
  state: CallState; emp: string; startedAt: number; muted: boolean; speaker: boolean;
  heard: string; saying: string; error: string;

  doing?: string;

  hearing?: boolean;

  manual?: boolean;

  unsent?: boolean;
};
type Events = { onChange: (e: CallEvent) => void; onVoice: (e: { level: number }) => void; onLevel: (e: { level: number }) => void; onOpen: (e: { emp: string }) => void; onShare: () => void; onHere: () => void; onGo: (e: { emp: string }) => void; onDevices: () => void; onReply: (e: { emp: string; text: string; ask?: string; yes?: boolean }) => void };
type Sound = { id: string; name: string };
declare class EmployeeCall extends NativeModule<Events> {
  start(emp: string, name: string, base: string, token: string): Promise<void>;
  end(): void;

  transfer(emp: string): void;

  keep(text: string | null): Promise<void>;
  kept(): Promise<string | null>;
  setMuted(on: boolean): void;
  setSpeaker(on: boolean): void;
  current(): CallEvent;
  readonly simulator: boolean;

  readonly version: string;
  copyTrace(): Promise<void>;
  allowNotifications(): Promise<boolean>;

  watch(base: string, token: string, names: Record<string, string>): Promise<void>;
  unwatch(): Promise<void>;
  seen(rev: number): Promise<void>;

  takeOpened(): Promise<string | null>;
  ping(): Promise<void>;

  sendNow(): void;

  hold(on: boolean): void;

  hush(): void;
  setManual(on: boolean): void;

  tell(text: string, photo: string | null): Promise<void>;

  photo(uri: string, id: string): Promise<string>;
  photos(): Promise<Record<string, string>>;

  sendPhoto(base: string, token: string, emp: string, id: string): Promise<void>;

  noteStart(): Promise<void>;
  noteStop(base: string, token: string, emp: string, keep: boolean): Promise<string>;

  banner(id: string, emp: string, text: string, sound: boolean): Promise<void>;

  pickFile(id: string): Promise<{ uri: string; name: string } | null>;
  files(): Promise<Record<string, string>>;
  sendFile(base: string, token: string, emp: string, id: string): Promise<void>;

  showFile(id: string): Promise<void>;

  takeShared(id: string): Promise<{ text: string; uri?: string; name?: string; id?: string; more?: { id: string; uri: string; name?: string }[] } | null>;

  remind(emp: string, text: string, at: number): Promise<void>;

  pickFiles(most: number): Promise<{ files: { id: string; uri: string; name: string }[]; error?: string }>;

  forget(id: string): Promise<void>;

  getFile(base: string, token: string, id: string, name: string): Promise<{ uri: string; name: string }>;

  share(id: string): Promise<void>;

  canPaste(): boolean;
  paste(id: string): Promise<string | null>;

  locked(): boolean;
  setLock(on: boolean): Promise<boolean>;

  noteCut(base: string, token: string, emp: string): Promise<string>;

  here?(): boolean;

  arrived?(m: { emp: string; text: string; id: string; here: boolean; hush: boolean; ask?: string; need?: boolean }): void;

  read?(emp: string): void;

  devices?(): Promise<{ mics: Sound[]; speakers: Sound[]; mic: string; speaker: string }>;
  setDevice?(kind: 'mic' | 'speaker', id: string): Promise<void>;

  add?(file: Blob, name?: string): Promise<{ id: string; uri: string; name?: string }>;

  speak?(emp: string, text: string): Promise<void>;
  quiet?(): void;
}
const native = requireOptionalNativeModule<EmployeeCall>('EmployeeCall');
export default native;

export const FULL = !native || typeof native.sendNow === 'function';

export const FILES = !native || typeof native.pickFile === 'function';

export const MORE = !native || typeof native.getFile === 'function';
