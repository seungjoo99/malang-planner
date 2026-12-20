import type { Lang } from '../data/types';
import { en } from './en';
import { ko, type Dict } from './ko';

export type TKey = keyof Dict;
export type T = (key: TKey, vars?: Record<string, string | number>) => string;

const DICTS: Record<Lang, Dict> = { ko, en };
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function makeT(lang: Lang): T {
  const d = DICTS[lang];
  return (key, vars) => {
    let s: string = d[key] ?? ko[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}

export function monthName(lang: Lang, m0: number): string {
  return lang === 'ko' ? `${m0 + 1}월` : MONTHS_EN[m0];
}

/** "12월 20일 (일)" / "Sun, Dec 20" */
export function formatDay(lang: Lang, ymdStr: string): string {
  const [y, m, d] = ymdStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (lang === 'ko') {
    const wd = '일월화수목금토'[date.getDay()];
    return `${m}월 ${d}일 (${wd})`;
  }
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
