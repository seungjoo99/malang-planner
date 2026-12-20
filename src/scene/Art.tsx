import { memo, useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { Lang, Mood, Outfit, Season, Species } from '../data/types';
import { renderArt } from './render';
import './design.css';

const EN_TEXT: [string, string][] = [
  ['반죽 섞는 중…', 'Mixing the batter…'],
  ['노릇노릇 굽는 중…', 'Baking until golden…'],
  [' 완성!', ' ready!'],
  [' 코인', ' coins'],
  ['가게<span', 'shop<span'],
  ['오늘의 메뉴 · ', "Today's menu · "],
];

function localize(html: string, lang: Lang): string {
  if (lang === 'ko') return html;
  return EN_TEXT.reduce((h, [a, b]) => h.split(a).join(b), html);
}

interface ArtProps {
  name: 'Character' | 'Shop' | 'Make' | 'Sky';
  props: Record<string, unknown>;
  override?: Record<string, unknown>;
  state?: Record<string, unknown>;
  lang?: Lang;
  className?: string;
  style?: CSSProperties;
}

export const ArtView = memo(function ArtView({ name, props, override, state, lang = 'ko', className, style }: ArtProps) {
  const key = JSON.stringify([name, props, override, state, lang]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => localize(renderArt(name, props, override, state), lang), [key]);
  return <div aria-hidden="true" className={className} style={{ lineHeight: 0, ...style }} dangerouslySetInnerHTML={{ __html: html }} />;
});

export function Character(p: { species: Species; outfit: Outfit; mood?: Mood; size: number; className?: string; style?: CSSProperties }) {
  return <ArtView name="Character" props={{ species: p.species, outfit: p.outfit, mood: p.mood ?? 'normal', size: p.size }} className={p.className} style={p.style} />;
}

const ALL: Season[] = ['spring', 'summer', 'fall', 'winter'];

/** Index into spring..winter that advances every few seconds (stays still when motion is off). */
export function useSeasonCycle(active: boolean, motion: boolean, start: Season): number {
  const [si, setSi] = useState(ALL.indexOf(start));
  useEffect(() => {
    if (!active || !motion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setSi((i) => (i + 1) % 4), 2800);
    return () => window.clearInterval(id);
  }, [active, motion]);
  return si;
}

export const seasonAt = (i: number): Season => ALL[i % 4];
