/**
 * Pixel characters (design direction A), drawn at runtime on the 96x84 board.
 * A line-for-line port of the design generator (scripts/pixel/pix.py + sprites.char), so the
 * app can show every species x outfit x mood without shipping a sprite for each.
 */
import type { Mood, Outfit, Species } from '../data/types';

type Pt = [number, number];
type Fill = string | ((x: number, y: number) => string);

export class PxCanvas {
  px = new Map<number, string>();
  constructor(public w: number, public h: number) {}
  set(x: number, y: number, c: string) {
    if (x >= 0 && x < this.w && y >= 0 && y < this.h && c) this.px.set(y * this.w + x, c);
  }
  get(x: number, y: number) { return this.px.get(y * this.w + x); }
  rect(x: number, y: number, w: number, h: number, c: string) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
  }
  pts(ps: Pt[], c: string) { for (const [x, y] of ps) this.set(x, y, c); }
  shape(ps: Pt[], fill: Fill, out: string | null = O) {
    const key = (x: number, y: number) => `${x},${y}`;
    const has = new Set(ps.map(([x, y]) => key(x, y)));
    if (out) {
      for (const [x, y] of ps) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!has.has(key(x + dx, y + dy))) this.set(x + dx, y + dy, out);
      }
    }
    for (const [x, y] of ps) this.set(x, y, typeof fill === 'function' ? fill(x, y) : fill);
  }
  /** Rect runs, one row at a time, optionally only inside a crop box. */
  svg(x0 = 0, y0 = 0, x1 = this.w, y1 = this.h): string {
    const out: string[] = [];
    for (let y = y0; y < y1; y++) {
      let x = x0;
      while (x < x1) {
        const c = this.get(x, y);
        if (!c) { x++; continue; }
        const s = x;
        while (x < x1 && this.get(x, y) === c) x++;
        out.push(`<rect x="${s}" y="${y}" width="${x - s}" height="1" fill="${c}"/>`);
      }
    }
    return out.join('');
  }
}

const trunc = Math.trunc;
export function ell(cx: number, cy: number, rx: number, ry: number): Pt[] {
  const r: Pt[] = [];
  for (let y = trunc(cy - ry) - 1; y < trunc(cy + ry) + 2; y++)
    for (let x = trunc(cx - rx) - 1; x < trunc(cx + rx) + 2; x++)
      if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) r.push([x, y]);
  return r;
}
export function box(x: number, y: number, w: number, h: number): Pt[] {
  const r: Pt[] = [];
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) r.push([i, j]);
  return r;
}
export function tri(a: Pt, b: Pt, c: Pt): Pt[] {
  const xs = [a[0], b[0], c[0]], ys = [a[1], b[1], c[1]], r: Pt[] = [];
  const sgn = (p1: number[], p2: Pt, p3: Pt) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
  for (let y = Math.min(...ys); y <= Math.max(...ys); y++)
    for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
      const p = [x + 0.5, y + 0.5];
      const d1 = sgn(p, a, b), d2 = sgn(p, b, c), d3 = sgn(p, c, a);
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) r.push([x, y]);
    }
  return r;
}

export const O = '#4a2f2a';

interface Spc { fur: string; sh: string; inner?: string; ears?: 'cat' | 'dog' | 'rabbit' | 'bear' | 'ham'; mark?: string; muzzle?: string; face?: string; hair?: string; style?: 'girl' | 'boy' }
const SPC: Record<Species, Spc> = {
  cat: { fur: '#fffaf4', sh: '#f1e2d6', inner: '#ffb3c1', ears: 'cat', mark: '#f2a447' },
  dog: { fur: '#f6dcb8', sh: '#e8c79c', inner: '#b07a4a', ears: 'dog' },
  rabbit: { fur: '#ffffff', sh: '#eee6f0', inner: '#ffb3c1', ears: 'rabbit' },
  bear: { fur: '#b07a4a', sh: '#9a663a', inner: '#e9c39a', ears: 'bear', muzzle: '#e9c39a' },
  hamster: { fur: '#f7c590', sh: '#e9b07a', inner: '#ffb3c1', ears: 'ham', muzzle: '#fff6ea' },
  penguin: { fur: '#3c4152', sh: '#2d3140', face: '#ffffff' },
  female: { fur: '#ffe2cf', sh: '#f6cfb6', hair: '#6b3d2a', style: 'girl' },
  male: { fur: '#ffe2cf', sh: '#f6cfb6', hair: '#3a2a24', style: 'boy' },
};

/** Outfit colours: main, stripe, accent, and which cut it uses. The last three are app extras in the same style. */
const OUT: Record<Outfit, [string, string, string, 'apron' | 'coat' | 'school' | 'stripe']> = {
  apron: ['#f59ca6', '#ffd0d6', '#e8485f', 'apron'],
  coat: ['#ffffff', '#e8eef6', '#5fa0d8', 'coat'],
  scrubs: ['#6cc4b0', '#5ab0a0', '#3a8a7a', 'stripe'],
  school: ['#3d4a7a', '#2f3a64', '#e8604c', 'school'],
  casual: ['#ffd877', '#f2c04a', '#5fb2e6', 'stripe'],
  lab: ['#ffffff', '#eef3e6', '#5dbb9b', 'coat'],
  pajama: ['#c9b8f0', '#e6dcfa', '#8f78d6', 'stripe'],
  sport: ['#e8604c', '#f59c8c', '#ffffff', 'stripe'],
};

export type Arm = 'rest' | 'ladle';

/** Draw one character on the board, head centre at (48,36). Port of sprites.char. */
export function drawChar(c: PxCanvas, sp: Species, outfit: Outfit, mood: Mood, arm: Arm = 'rest', ox = 0, oy = 0) {
  const s = SPC[sp] ?? SPC.cat;
  const [m, st, ac, cut] = OUT[outfit] ?? OUT.apron;
  const mv = (ps: Pt[]): Pt[] => ps.map(([x, y]) => [x + ox, y + oy]);
  const S = (ps: Pt[], f: Fill, o: string | null = O) => c.shape(mv(ps), typeof f === 'function' ? (x, y) => f(x, y) : f, o);
  const P = (ps: Pt[], col: string) => c.pts(mv(ps), col);
  const R = (x: number, y: number, w: number, h: number, col: string) => c.rect(x + ox, y + oy, w, h, col);
  const E = s.ears;
  if (E === 'cat') {
    S([...tri([37, 31], [39, 21], [46, 27]), ...tri([59, 31], [57, 21], [50, 27])], s.fur);
    P([...tri([39, 28], [40, 24], [43, 27]), ...tri([57, 28], [56, 24], [53, 27])], s.inner!);
  }
  if (E === 'rabbit') { S([...ell(42, 20, 2.6, 8), ...ell(54, 20, 2.6, 8)], s.fur); P([...ell(42, 21, 1, 6), ...ell(54, 21, 1, 6)], s.inner!); }
  if (E === 'bear') { S([...ell(39, 27, 4, 4), ...ell(57, 27, 4, 4)], s.fur); P([...ell(39, 27, 2, 2), ...ell(57, 27, 2, 2)], s.inner!); }
  if (E === 'ham') { S([...ell(39, 28, 3.2, 3.2), ...ell(57, 28, 3.2, 3.2)], s.fur); P([...ell(39, 28, 1.5, 1.5), ...ell(57, 28, 1.5, 1.5)], s.inner!); }
  // body
  S(box(40, 45, 16, 14), sp === 'penguin' ? '#3c4152' : '#fff1dc');
  if (cut === 'coat') {
    R(40, 46, 16, 13, m); R(47, 46, 2, 13, st); R(42, 49, 3, 1, ac); P([[44, 47], [45, 48], [51, 47], [50, 48]], '#d6dde8');
  } else if (cut === 'school') {
    R(41, 46, 14, 13, m); P([[46, 46], [47, 47], [48, 47], [49, 46], [47, 48], [48, 48]], '#ffffff'); R(47, 49, 2, 4, ac);
  } else {
    R(42, 47, 12, 12, m);
    for (const x of [44, 47, 50]) R(x, 48, 1, 11, st);
    R(42, 47, 12, 1, ac);
    if (cut === 'apron') P([[47, 51], [49, 51], [46, 52], [47, 52], [48, 52], [49, 52], [50, 52], [47, 53], [48, 53], [49, 53], [48, 54]], ac);
  }
  // head
  if (s.style) S(ell(48, 35, 12, 10.5), s.hair!);
  S(ell(48, 36, 11.5, 9.5), (x, y) => ((y - oy) >= 42 || (x - ox) >= 57 ? s.sh : s.fur));
  if (E === 'dog') { S(ell(37, 36, 3, 6), '#b07a4a'); S(ell(59, 36, 3, 6), '#b07a4a'); }
  if (s.face) P(ell(48, 38, 8, 6.5), s.face);
  if (s.muzzle) P(sp !== 'hamster' ? ell(48, 40, 3.5, 2.2) : ell(48, 40, 7, 3.2), s.muzzle);
  if (s.style) {
    const hair = ell(48, 35, 12, 10.5);
    P(hair.filter(([, y]) => y <= 31), s.hair!);
    P(hair.filter(([x, y]) => y <= 33 && (x < 42 || x > 54)), s.hair!);
    if (s.style === 'girl') {
      S([...ell(36, 41, 2.5, 5), ...ell(60, 41, 2.5, 5)], s.hair!);
      S([[56, 26], [57, 26], [58, 27], [57, 25], [59, 26], [59, 27]], '#e8485f');
    } else P([[44, 32], [45, 32], [46, 33]], s.hair!);
  }
  if (s.mark) P([[45, 27], [45, 28], [48, 26], [48, 27], [48, 28], [51, 27], [51, 28]], s.mark);
  const ink = '#2b1d1d';
  if (mood === 'happy') for (const ex of [42, 51]) P([[ex, 38], [ex + 1, 37], [ex + 2, 37], [ex + 3, 38]], ink);
  else if (mood === 'sleepy') for (const ex of [42, 51]) P([[ex, 38], [ex + 1, 38], [ex + 2, 38], [ex + 3, 38]], ink);
  else for (const ex of [43, 51]) { R(ex, 36, 2, 3, ink); P([[ex, 36]], '#ffffff'); }
  R(40, 40, 2, 1, '#ff9aa8'); R(55, 40, 2, 1, '#ff9aa8');
  if (sp === 'penguin') S([[47, 39], [48, 39], [49, 39], [48, 40]], '#f2a93b', null);
  else R(47, 39, 2, 1, sp !== 'dog' && sp !== 'bear' ? '#ff7f95' : '#4a2f2a');
  if (mood === 'happy') { P([[46, 40], [47, 41], [48, 41], [49, 40], [47, 42], [48, 42]], ink); P([[47, 42], [48, 42]], '#e8485f'); }
  else P([[46, 40], [49, 40], [47, 41], [48, 41]], ink);
  // arms
  const armc = sp === 'penguin' ? '#3c4152' : cut === 'coat' || cut === 'school' ? m : '#fff1dc';
  S(ell(39, 52, 2.5, 3), armc);
  if (arm === 'rest') S(ell(57, 52, 2.5, 3), armc);
  else {
    // pouring batter with a ladle (from the making scene)
    S(ell(59, 47, 3, 2.5), armc);
    for (let i = 0; i < 6; i++) c.set(61 + i + ox, 46 - Math.floor(i / 3) + oy, '#9a9da8');
    S(ell(68, 45, 2, 1.6), '#c4c7d0');
    c.set(68 + ox, 47 + oy, '#ffe9a8'); c.set(68 + ox, 49 + oy, '#ffe9a8'); c.set(68 + ox, 50 + oy, '#ffe9a8');
  }
}

const cache = new Map<string, string>();
/** Character rects on the full board (for scenes). */
export function charRects(sp: Species, outfit: Outfit, mood: Mood, arm: Arm = 'rest'): string {
  const k = `b|${sp}|${outfit}|${mood}|${arm}`;
  let v = cache.get(k);
  if (!v) {
    const c = new PxCanvas(96, 84);
    drawChar(c, sp, outfit, mood, arm);
    v = c.svg();
    cache.set(k, v);
  }
  return v;
}

/** Character crop (32 x 50 around the figure, ears and hair included) as a standalone SVG. */
export function charSvg(sp: Species, outfit: Outfit, mood: Mood, size: number): string {
  const k = `c|${sp}|${outfit}|${mood}`;
  let body = cache.get(k);
  if (!body) {
    const c = new PxCanvas(96, 84);
    drawChar(c, sp, outfit, mood);
    body = c.svg(32, 10, 64, 60);
    cache.set(k, body);
  }
  const h = Math.round((size * 50) / 32);
  return `<svg viewBox="32 10 32 50" width="${size}" height="${h}" shape-rendering="crispEdges" aria-hidden="true" style="display:block">${body}</svg>`;
}

/** Eyelids for a blink, drawn over normal-mood eyes. */
export function blinkRects(sp: Species): string {
  const s = SPC[sp] ?? SPC.cat;
  const lid = s.face ?? s.fur;
  return [43, 51].map((ex) => `<rect x="${ex}" y="36" width="2" height="2" fill="${lid}"/><rect x="${ex}" y="38" width="2" height="1" fill="#2b1d1d"/>`).join('');
}
