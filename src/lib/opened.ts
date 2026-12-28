import native from '@modules/employee-call';
import { employee, type EmpId } from './employees';

let link = '', tell = () => {};

export function fromLink(path: string) {
  if (/(?:^|\/)share\/?$/.test(path)) return true;
  const emp = /(?:^|\/)call\/([a-z]+)/.exec(path)?.[1];
  if (!emp || !employee(emp)) return false;
  link = `call:${emp}`;
  tell();
  return true;
}

export const covered = (path: string) => path === '/share' || path === '/edit';

export function onOpened(go: (emp: EmpId, call: boolean) => void) {
  const check = async () => {
    const what = link || (await native?.takeOpened()) || '';
    link = '';
    const e = employee(what.replace('call:', ''));
    if (e) go(e.id, what.startsWith('call:'));
  };
  tell = check;
  check();
  const s = native?.addListener('onOpen', check);
  return () => { s?.remove(); tell = () => {}; };
}
