import { describe, expect, it } from 'vitest';
import { syncVisualViewportInset, type ViewportLike } from './viewport';

function fake(innerHeight: number, visual: { height: number; offsetTop: number } | null): { win: ViewportLike; get: () => string } {
  const props = new Map<string, string>();
  const win: ViewportLike = {
    innerHeight,
    visualViewport: visual,
    document: {
      documentElement: {
        style: {
          setProperty: (k, v) => void props.set(k, v),
        },
      },
    },
  };
  return { win, get: () => props.get('--vv-bottom') ?? '' };
}

describe('visual viewport inset', () => {
  it('is 0 when the visual viewport fills the window (no toolbar covering the bottom)', () => {
    const { win, get } = fake(844, { height: 844, offsetTop: 0 });
    expect(syncVisualViewportInset(win)).toBe(0);
    expect(get()).toBe('0px');
  });
  it('lifts the tab bar by the gap when a browser toolbar covers the bottom of the layout viewport', () => {
    // 844 layout height, 760 visible: 84px of chrome at the bottom (Edge/Chrome Android).
    const { win, get } = fake(844, { height: 760, offsetTop: 0 });
    expect(syncVisualViewportInset(win)).toBe(84);
    expect(get()).toBe('84px');
  });
  it('accounts for a top toolbar (offsetTop) as well as a bottom one', () => {
    const { win, get } = fake(844, { height: 700, offsetTop: 56 });
    expect(syncVisualViewportInset(win)).toBe(88); // 844 - 700 - 56
    expect(get()).toBe('88px');
  });
  it('is 0 when visualViewport is missing', () => {
    const { win, get } = fake(844, null);
    expect(syncVisualViewportInset(win)).toBe(0);
    expect(get()).toBe('0px');
  });
});
