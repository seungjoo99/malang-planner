/**
 * Turns a design component (markup with {{bindings}} + a vals() function) into an HTML string.
 * Nested <dc-import name="X" ...> tags are rendered recursively.
 */
import * as Art from './generated';
import type { ArtComponent, Vals } from './generated';

const REGISTRY: Record<string, ArtComponent> = {
  Character: Art.Character,
  Shop: Art.Shop,
  Make: Art.Make,
  Sky: Art.Sky,
};

let uid = 0;

function lookup(vals: Vals, expr: string): unknown {
  const e = expr.trim();
  if (/^-?\d+(\.\d+)?$/.test(e)) return Number(e);
  if (e === 'true') return true;
  if (e === 'false') return false;
  return e.split('.').reduce<any>((acc, k) => (acc == null ? undefined : acc[k]), vals);
}

function esc(v: unknown): string {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function parseAttrs(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/([\w-]+)="([^"]*)"/g)) out[m[1]] = m[2];
  return out;
}

export function renderArt(name: keyof typeof REGISTRY, props: Record<string, unknown>, override?: Vals): string {
  const comp = REGISTRY[name];
  const vals = { ...comp.vals(props), ...(override ?? {}) };
  let html = comp.markup;

  // nested components first (their attributes reference our vals)
  html = html.replace(/<dc-import\s+([^>]*?)>\s*<\/dc-import>/g, (_m, attrStr: string) => {
    const attrs = parseAttrs(attrStr);
    const child = attrs.name;
    const childProps: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'name' || k.startsWith('hint-')) continue;
      const whole = v.match(/^\{\{([^}]+)\}\}$/);
      childProps[k] = whole ? lookup(vals, whole[1]) : v;
    }
    const childOverride = (override as any)?.[`__${child}`];
    return REGISTRY[child] ? renderArt(child as keyof typeof REGISTRY, childProps, childOverride) : '';
  });

  html = html.replace(/\{\{([^}]+)\}\}/g, (_m, expr: string) => esc(lookup(vals, expr)));

  // make gradient/clip ids unique per instance so many copies can live on one page
  const n = ++uid;
  html = html.replace(/\bid="([^"]+)"/g, (_m, id) => `id="${id}-${n}"`).replace(/url\(#([^)]+)\)/g, (_m, id) => `url(#${id}-${n})`);
  return html;
}
