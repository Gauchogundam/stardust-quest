import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { TOOLS } from './toolbox';

const bundled = JSON.parse(readFileSync('src/data/toolDescriptions.json', 'utf8')) as {
  descriptions: Record<string, string>;
};

describe('tool descriptions in the app', () => {
  it('wires her wording onto the matching tools, 13 with a page and 26 still empty', () => {
    const desc = bundled.descriptions;
    expect(Object.keys(desc)).toHaveLength(39);
    const filled = Object.entries(desc).filter(([, t]) => t);
    const empty = Object.entries(desc).filter(([, t]) => !t).map(([id]) => id);
    expect(filled).toHaveLength(13);
    expect(empty).toHaveLength(26);
    expect(desc.tool1).toContain('Sometimes it takes a bit of water to prime the pump');
    expect(desc.tool22).toContain('Put on a playlist of your favourite feel good songs');
    for (const t of TOOLS) {
      expect(t.about).toBe(desc[t.id] ?? '');
      expect(t.about.includes('PLACEHOLDER')).toBe(false);
      expect(t.about.includes('TBD')).toBe(false);
    }
    expect(TOOLS.filter((t) => t.about)).toHaveLength(13);
    expect(TOOLS.filter((t) => !t.about)).toHaveLength(26);
  });
});
