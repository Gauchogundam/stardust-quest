import { afterEach, describe, expect, it, vi } from 'vitest';
import { buzz } from './feedback';

describe('buzz', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('calls navigator.vibrate when the phone has it', () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal('navigator', { vibrate });
    buzz([30]);
    expect(vibrate).toHaveBeenCalledWith([30]);
  });
  it('does nothing (and does not throw) where vibrate is missing, like iOS', () => {
    vi.stubGlobal('navigator', {});
    expect(() => buzz([30])).not.toThrow();
  });
  it('swallows errors from vibrate', () => {
    vi.stubGlobal('navigator', { vibrate: () => { throw new Error('blocked'); } });
    expect(() => buzz([30])).not.toThrow();
  });
});
