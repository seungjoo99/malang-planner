import { describe, expect, it } from 'vitest';
import type { WidgetCfg, WidgetType } from './types';
import { DEFAULT_WIDGETS, emptyState, HOME_V, normalize } from './defaults';

const shown = (ws: WidgetCfg[]) => ws.filter((w) => w.visible).map((w) => w.type);
const old = (types: WidgetType[], hidden: WidgetType[] = ['water', 'sleep']) => ({
  ...emptyState('ko'),
  homeV: undefined,
  widgets: [...types.map((type) => ({ type, visible: true })), ...hidden.map((type) => ({ type, visible: false }))],
});

describe('home layout', () => {
  it('starts with sleep and water on the home screen', () => {
    expect(shown(emptyState('ko').widgets)).toEqual(expect.arrayContaining(['sleep', 'water']));
  });
  it('gives an untouched older home the new default order', () => {
    const s = normalize(old(['schedule', 'summary', 'exercise', 'meal']));
    expect(shown(s.widgets)).toEqual(shown(DEFAULT_WIDGETS));
    expect(new Set(s.widgets.map((w) => w.type)).size).toBe(s.widgets.length);
    expect(s.homeV).toBe(HOME_V);
  });
  it('keeps an arranged home and only adds what is missing', () => {
    const s = normalize(old(['mood', 'summary', 'water', 'meal'], ['sleep', 'schedule']));
    expect(shown(s.widgets)).toEqual(['mood', 'summary', 'water', 'sleep', 'meal']);
    expect(new Set(s.widgets.map((w) => w.type)).size).toBe(s.widgets.length);
  });
  it('leaves them hidden when they are taken off afterwards', () => {
    const s = normalize(old(['schedule', 'summary', 'exercise', 'meal']));
    const off = { ...s, widgets: s.widgets.map((w) => (w.type === 'water' ? { ...w, visible: false } : w)) };
    expect(shown(normalize(off).widgets)).not.toContain('water');
  });
});
