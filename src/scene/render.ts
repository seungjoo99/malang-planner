/**
 * Turns a design component (markup with {{bindings}} + a vals() function) into an HTML string.
 * Supports the design format's <sc-if value>, <sc-for list as> and nested <dc-import name>.
 */
import * as Art from './generated';
import { charSvg } from './pixelChar';
import type { ArtComponent, Vals } from './generated';

const REGISTRY: Record<string, ArtComponent> = {
  Character: Art.Character,
  Shop: Art.Shop,
  Make: Art.Make,
  Sky: Art.Sky,
};

export type ArtName = 'Character' | 'Shop' | 'Make' | 'Sky';

let uid = 0;

function lookup(scope: Vals, expr: string): unknown {
  const e = expr.trim();
  if (/^-?\d+(\.\d+)?$/.test(e)) return Number(e);
  if (e === 'true') return true;
  if (e === 'false') return false;
  return e.split('.').reduce<any>((acc, k) => (acc == null ? undefined : acc[k]), scope);
}

function esc(v: unknown): string {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function parseAttrs(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/([\w-]+)="([^"]*)"/g)) out[m[1]] = m[2];
  return out;
}

const camel = (k: string) => k.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase());

function attrValue(scope: Vals, v: string): unknown {
  const whole = v.match(/^\{\{([^}]+)\}\}$/);
  return whole ? lookup(scope, whole[1]) : v;
}

/** Find the first <sc-if>/<sc-for> and its matching close tag (same-name nesting aware). */
function findBlock(html: string): { start: number; end: number; tag: string; attrs: string; inner: string } | null {
  const open = /<(sc-if|sc-for)\b([^>]*)>/g;
  const m = open.exec(html);
  if (!m) return null;
  const tag = m[1];
  const re = new RegExp(`<${tag}\\b[^>]*>|</${tag}>`, 'g');
  re.lastIndex = m.index + m[0].length;
  let depth = 1;
  let t: RegExpExecArray | null;
  while ((t = re.exec(html))) {
    depth += t[0].startsWith('</') ? -1 : 1;
    if (depth === 0) {
      return { start: m.index, end: t.index + t[0].length, tag, attrs: m[2], inner: html.slice(m.index + m[0].length, t.index) };
    }
  }
  throw new Error(`unclosed <${tag}>`);
}

function renderTemplate(tpl: string, scope: Vals, override: Vals | undefined): string {
  let out = '';
  let rest = tpl;
  for (;;) {
    const b = findBlock(rest);
    if (!b) break;
    out += renderFlat(rest.slice(0, b.start), scope, override);
    const attrs = parseAttrs(b.attrs);
    if (b.tag === 'sc-if') {
      if (attrValue(scope, attrs.value ?? '')) out += renderTemplate(b.inner, scope, override);
    } else {
      const list = attrValue(scope, attrs.list ?? '');
      const as = attrs.as ?? 'item';
      if (Array.isArray(list)) for (const el of list) out += renderTemplate(b.inner, { ...scope, [as]: el }, override);
    }
    rest = rest.slice(b.end);
  }
  return out + renderFlat(rest, scope, override);
}

function renderFlat(html: string, scope: Vals, override: Vals | undefined): string {
  html = html.replace(/<dc-import\s+([^>]*?)>\s*<\/dc-import>/g, (_m, attrStr: string) => {
    const attrs = parseAttrs(attrStr);
    const child = attrs.name;
    // characters inside older scenes (the floating background) use the pixel characters too
    if (child === 'Character') {
      const v = (k: string) => attrValue(scope, attrs[k] ?? '') as never;
      return charSvg(v('species'), v('outfit'), (v('mood') || 'normal') as never, Number(v('size')) || 56);
    }
    if (!REGISTRY[child]) return '';
    const childProps: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'name' || k.startsWith('hint-')) continue;
      childProps[camel(k)] = attrValue(scope, v);
    }
    return renderInner(child as ArtName, childProps, (override as any)?.[`__${child}`]);
  });
  return html.replace(/\{\{([^}]+)\}\}/g, (_m, expr: string) => esc(lookup(scope, expr)));
}

function renderInner(name: ArtName, props: Record<string, unknown>, override?: Vals, state?: Vals): string {
  const comp = REGISTRY[name];
  const vals = { ...comp.vals(props, state ?? {}), ...(override ?? {}) };
  return renderTemplate(comp.markup, vals, override);
}

export function renderArt(name: ArtName, props: Record<string, unknown>, override?: Vals, state?: Vals): string {
  const html = renderInner(name, props, override, state);
  // make gradient/clip ids unique per instance so many copies can live on one page
  const n = ++uid;
  return html.replace(/\bid="([^"]+)"/g, (_m, id) => `id="${id}-${n}"`).replace(/url\(#([^)]+)\)/g, (_m, id) => `url(#${id}-${n})`);
}
