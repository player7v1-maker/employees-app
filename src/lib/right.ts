import { useEffect, useRef, type RefObject } from 'react';
import { desk } from './desk';

export type Choice = [label: string, run: () => void] | null | false | undefined;
export function useRight(ref: RefObject<unknown>, choices: () => Choice[], drag?: string) {
  const latest = useRef({ choices, drag }); useEffect(() => { latest.current = { choices, drag }; });
  useEffect(() => {
    const n = ref.current as HTMLElement | null; if (!desk || !n?.addEventListener) return;
    const open = async (x: Event) => {
      if (getSelection()?.toString().trim()) return;
      const list = latest.current.choices().filter((c): c is [string, () => void] => !!c); if (!list.length) return;
      x.preventDefault(); x.stopPropagation(); const i = await desk!.menu(list.map(([l]) => l)); list[i]?.[1]();
    };
    const pull = (x: Event) => { const id = latest.current.drag; if (!id) return; x.preventDefault(); x.stopPropagation(); desk!.drag(id); };
    n.addEventListener('contextmenu', open); n.addEventListener('dragstart', pull); if (latest.current.drag) n.draggable = true;
    return () => { n.removeEventListener('contextmenu', open); n.removeEventListener('dragstart', pull); };
  }, [ref, !!drag]);
}
