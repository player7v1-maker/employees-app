import { DESK } from './desk';
import type { EmpId } from './employees';

export const C = {
  bg: '#FBF9F8', page: DESK ? 'transparent' : '#FBF9F8' , card: 'rgba(255,255,255,0.74)', solid: '#FFFFFF', side: '#F5F2F5',
  wash: 'rgba(38,30,48,0.055)', press: 'rgba(38,30,48,0.12)', line: 'rgba(38,30,48,0.09)', faint: '#D6D1DC',
  text: '#1B181F', soft: '#3F3A46', sub: '#5F5966', mine: '#77707F',
  ink: '#1B181F', onInk: '#FFFFFF', dim: '#C6C0CE', key: '#37323E', grid: '#37323E',
  data: '#6D50DC', data2: '#A893F7', rest: '#CFC4F4',
  turn: '#DDF247', onTurn: '#1B181F', live: '#6D50DC', mark: '#E3DCF8',
  red: '#C22A36', onRed: '#FFFFFF', alert: '#C22A36', alertInk: '#FF9CA2',
};

export const fill = (red?: boolean) => (red ? { backgroundColor: C.red } : { backgroundColor: C.data, backgroundImage: `linear-gradient(90deg, ${C.data2}, ${C.data})` });

export const WHO: Record<EmpId, { a: string; b: string }> = {
  wafi: { a: '#D9CDFB', b: '#6D50DC' }, khazen: { a: '#FFE0AE', b: '#AD6200' }, faisal: { a: '#BCEBE8', b: '#0B7C80' }, mujib: { a: '#CDEFC4', b: '#2C7F3E' },
  rased: { a: '#F6CDEC', b: '#A93697' }, basir: { a: '#FFCFC8', b: '#C23B38' }, taqni: { a: '#C5DFFF', b: '#2466C9' }, tabea: { a: '#FFD9C2', b: '#B54E15' },
};
