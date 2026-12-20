/**
 * Pixel scenes (design direction A): the shop counter with the person's own character,
 * and the bungeoppang making show. Static layers come from pixel.generated.ts; the character
 * is drawn by pixelChar.ts. Swap art by re-running scripts/pixel/export.py.
 */
import { memo, useMemo } from 'react';
import type { Mood, Outfit, Season, Species } from '../data/types';
import { PX } from './pixel.generated';
import { blinkRects, charRects, charSvg } from './pixelChar';

let uid = 0;
const svgOpen = (extra = '') => `<svg viewBox="0 0 96 84" width="100%" shape-rendering="crispEdges" style="display:block" aria-hidden="true"${extra}>`;

function windowSnow(season: Season, id: string) {
  const p = PX.snow[season];
  if (!p) return '';
  return `<defs><clipPath id="${id}"><rect x="7" y="15" width="22" height="22"/></clipPath></defs><g clip-path="url(#${id})"><g class="px-fall">${p}</g></g>`;
}

export const PixelShop = memo(function PixelShop(p: { species: Species; outfit: Outfit; mood: Mood; season: Season; size: number }) {
  const html = useMemo(() => {
    const id = `pxw${++uid}`;
    return svgOpen() + PX.room + PX.season[p.season] + windowSnow(p.season, id) + PX.counter
      + charRects(p.species, p.outfit, p.mood) + PX.deco[p.season]
      + (p.mood === 'normal' ? `<g class="px-blink">${blinkRects(p.species)}</g>` : '')
      + '</svg>';
  }, [p.species, p.outfit, p.mood, p.season]);
  return <div className="px-scene" style={{ width: p.size, lineHeight: 0 }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
});

const TOTAL = PX.makeDur.reduce((a, b) => a + b, 0);
/** Keyframes that show frame i for its slice of the loop, once. */
function frameCss(prefix: string) {
  let acc = 0;
  const out: string[] = [];
  PX.makeDur.forEach((d, i) => {
    const s = (acc / TOTAL) * 100, e = ((acc + d) / TOTAL) * 100;
    acc += d;
    const last = i === PX.makeDur.length - 1;
    out.push(`@keyframes ${prefix}k${i}{0%,${Math.max(0, s - 0.01).toFixed(2)}%{opacity:0}${s.toFixed(2)}%,${last ? '100' : (e - 0.01).toFixed(2)}%{opacity:1}${last ? '' : `${e.toFixed(2)}%,100%{opacity:0}`}}`);
    out.push(`.${prefix}f${i}{opacity:0;animation:${prefix}k${i} ${TOTAL}s steps(1) 1 forwards}`);
  });
  // character: ladle on frame 1, normal through baking, happy from the reveal (frame 6) on
  const at = (i: number) => (PX.makeDur.slice(0, i).reduce((a, b) => a + b, 0) / TOTAL) * 100;
  out.push(`@keyframes ${prefix}cn{0%,${(at(1) - 0.01).toFixed(2)}%{opacity:1}${at(1).toFixed(2)}%,${(at(2) - 0.01).toFixed(2)}%{opacity:0}${at(2).toFixed(2)}%,${(at(6) - 0.01).toFixed(2)}%{opacity:1}${at(6).toFixed(2)}%,100%{opacity:0}}`);
  out.push(`.${prefix}cn{animation:${prefix}cn ${TOTAL}s steps(1) 1 forwards}`);
  out.push(`.${prefix}cl{opacity:0;animation:${prefix}k1 ${TOTAL}s steps(1) 1 forwards}`);
  out.push(`@keyframes ${prefix}ch{0%,${(at(6) - 0.01).toFixed(2)}%{opacity:0}${at(6).toFixed(2)}%,100%{opacity:1}}`);
  out.push(`.${prefix}ch{opacity:0;animation:${prefix}ch ${TOTAL}s steps(1) 1 forwards}`);
  return out.join('');
}

export const MAKE_SECONDS = TOTAL;

/**
 * The making show. Winter plays the full pour, bake and reveal with the person's character;
 * other seasons (their making frames aren't drawn yet) show the counter with the dessert popping up.
 */
export const PixelMake = memo(function PixelMake(p: { species: Species; outfit: Outfit; season: Season; motion: boolean }) {
  const html = useMemo(() => {
    const n = ++uid, pre = `pxm${n}`;
    const room = PX.room + PX.season[p.season] + windowSnow(p.season, `${pre}w`);
    if (p.season !== 'winter') {
      const [w, h] = PX.dessertBox[p.season];
      return `${svgOpen()}${room}${PX.counter}${charRects(p.species, p.outfit, 'happy')}${PX.deco[p.season]}
        <g class="px-popd"><svg x="${66 - w}" y="${30 - h}" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}">${PX.dessert[p.season]}</svg></g></svg>`;
    }
    if (!p.motion) return `${svgOpen()}${room}${PX.makeBase}<g>${PX.makeFrames[5]}</g>${charRects(p.species, p.outfit, 'happy')}</svg>`;
    const frames = PX.makeFrames.map((f, i) => `<g class="${pre}f${i + 1}">${f}</g>`).join('');
    return `<style>${frameCss(pre)}</style>${svgOpen()}${room}${PX.makeBase}
      <g class="${pre}cn">${charRects(p.species, p.outfit, 'normal')}</g>
      <g class="${pre}cl">${charRects(p.species, p.outfit, 'normal', 'ladle')}</g>
      <g class="${pre}ch">${charRects(p.species, p.outfit, 'happy')}</g>${frames}</svg>`;
  }, [p.species, p.outfit, p.season, p.motion]);
  return <div className="px-scene" style={{ lineHeight: 0 }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
});

export function PixelChar(p: { species: Species; outfit: Outfit; mood?: Mood; size: number; className?: string; style?: React.CSSProperties }) {
  const html = useMemo(() => charSvg(p.species, p.outfit, p.mood ?? 'normal', p.size), [p.species, p.outfit, p.mood, p.size]);
  return <div className={p.className} style={{ lineHeight: 0, ...p.style }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function PixelDessert({ season, size = 40 }: { season: Season; size?: number }) {
  const [w, h] = PX.dessertBox[season];
  const s = size / Math.max(w, h);
  return <svg width={Math.round(w * s)} height={Math.round(h * s)} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PX.dessert[season] }} />;
}
