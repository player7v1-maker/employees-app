import { useEffect } from 'react';
import { AppState } from 'react-native';
import native, { FILES } from '@modules/employee-call';
import * as api from './api';
import { after, brief, date, onPlan, plus, tasks, today } from './plan';

const SLOTS = 6;
let set = '', sent = '';

function ring() {
  if (!FILES || !native) return;
  const now = Date.now() / 1000, end = plus(today(), 6), near = tasks().filter((t) => t.d && t.h != null && !t.done).flatMap((t) => { const days = [t.d!]; if (t.r) for (let d = after(t, t.d!); d <= end && days.length < 400; d = after(t, d)) days.push(d);  return days.map((d) => ({ t: t.t, at: new Date(date(d).setHours(0, t.h!)).getTime() / 1000 })); }).filter((x) => x.at > now + 5).sort((a, b) => a.at - b.at).slice(0, SLOTS), sign = JSON.stringify(near);
  if (sign === set) return; set = sign;
  for (let i = 0; i < SLOTS; i++) native.remind(`plan${i}`, near[i]?.t ?? '', near[i]?.at ?? 0).catch(() => {});
}

export function usePlanNear(paired: boolean, pc: boolean) {
  useEffect(() => {
    if (!paired) { set = sent = ''; return; }
    if (api.DEMO) return;
    let t: ReturnType<typeof setTimeout>;
    const go = () => { ring(); const text = brief(); if (pc && text !== sent && (sent || tasks().length)) api.planned(text).then(() => { sent = text; }, () => {}); }, soon = () => { clearTimeout(t); t = setTimeout(go, 2500); };
    soon(); const off = onPlan(soon), s = AppState.addEventListener('change', (x) => { if (x === 'active') soon(); }), day = setInterval(soon, 1_800_000);
    return () => { clearTimeout(t); clearInterval(day); off(); s.remove(); };
  }, [paired, pc]);
}
