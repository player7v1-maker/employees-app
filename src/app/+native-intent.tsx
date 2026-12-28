import { fromLink } from '@/lib/opened';

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {

  if (/^(employees:\/\/)?\/?share\/?(\?.*)?$/.test(path)) return initial ? '/' : '';
  return fromLink(path) ? (initial ? '/' : '') : path;
}
