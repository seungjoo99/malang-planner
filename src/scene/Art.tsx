import { memo, useMemo, type CSSProperties } from 'react';
import type { Lang, Mood, Outfit, Season, Species } from '../data/types';
import { renderArt } from './render';
import './design.css';

const EN_TEXT: [string, string][] = [
  ['반죽 섞는 중…', 'Mixing the batter…'],
  ['노릇노릇 굽는 중…', 'Baking until golden…'],
  [' 완성!', ' ready!'],
  [' 코인', ' coins'],
];

function localize(html: string, lang: Lang): string {
  if (lang === 'ko') return html;
  return EN_TEXT.reduce((h, [a, b]) => h.split(a).join(b), html);
}

interface ArtProps {
  name: 'Character' | 'Shop' | 'Make' | 'Sky';
  props: Record<string, unknown>;
  override?: Record<string, unknown>;
  lang?: Lang;
  className?: string;
  style?: CSSProperties;
}

export const ArtView = memo(function ArtView({ name, props, override, lang = 'ko', className, style }: ArtProps) {
  const key = JSON.stringify([name, props, override, lang]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => localize(renderArt(name, props, override), lang), [key]);
  return <div className={className} style={{ lineHeight: 0, ...style }} dangerouslySetInnerHTML={{ __html: html }} />;
});

export function Character(p: { species: Species; outfit: Outfit; mood?: Mood; size: number; className?: string; style?: CSSProperties }) {
  return <ArtView name="Character" props={{ species: p.species, outfit: p.outfit, mood: p.mood ?? 'normal', size: p.size }} className={p.className} style={p.style} />;
}
