import { router, type Href } from 'expo-router';

let here = '', was = '', at = 0;

export const standing = (path: string) => { here = path; };

export function goTo(href: Href) {
  const k = JSON.stringify(href), now = Date.now(), to = (typeof href === 'string' ? { pathname: href } : href) as { pathname: string; params?: Record<string, string> };
  if (now - at < (k === was ? 800 : 250)) return;
  was = k; at = now;
  const { id, ...more } = to.params ?? {}, path = to.pathname.replace('[id]', id ?? '');
  if (path === here && path.startsWith('/chat/')) { if (Object.keys(more).length) router.setParams(more); return; }
  router.push(href);
}
