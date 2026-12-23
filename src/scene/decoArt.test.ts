import { describe, expect, it } from 'vitest';
import { SHOP } from '../data/catalog';
import { DECO_ART, DECO_ORDER, decoScene } from './decoArt';

describe('shop decorations', () => {
  it('has art for everything the shop sells', () => {
    const sold = SHOP.filter((x) => x.kind === 'deco').map((x) => x.id);
    expect([...DECO_ORDER].sort()).toEqual(sold.sort());
  });
  it('keeps every drawing inside the 96 x 84 scene', () => {
    for (const id of DECO_ORDER) {
      const { x, y, rows } = DECO_ART[id];
      expect(new Set(rows.map((r) => r.length)).size, id).toBe(1);
      expect(y + rows.length, id).toBeLessThanOrEqual(84);
      const right = Math.max(...rows.map((r) => r.trimEnd().replace(/\.+$/, '').length));
      expect(x + right, id).toBeLessThanOrEqual(96);
    }
  });
  it('draws nothing for an empty list or an unknown id', () => {
    expect(decoScene()).toBe('');
    expect(decoScene(['d-gone'])).toBe('');
  });
});
