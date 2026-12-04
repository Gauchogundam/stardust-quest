import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { steps } from './magic/copy';
import { labels } from './magic/labels';
import { STEP_IDS, VERSION_IDS } from '../core';

const raw = readFileSync('src/data/sampleCopy.json', 'utf8');

describe('sample step copy', () => {
  it('has no PLACEHOLDER label left in the editable file or in the copy the app shows', () => {
    expect(raw).not.toMatch(/PLACEHOLDER/i);
    const shown = [
      ...STEP_IDS.flatMap((id) => {
        const s = steps[id];
        return [s.summary, ...VERSION_IDS.map((v) => s.versions[v].text), s.more.science.text, s.more.energetic.text, ...(s.moves ?? []).map((m) => m.text)];
      }),
      labels.tagline,
      labels.lockedDetail,
      labels.wandHint,
    ].join('\n');
    expect(shown).not.toMatch(/PLACEHOLDER/i);
    expect(shown).not.toMatch(/\bTBD\b/);
  });
  it('marks Version 3 and 4 as sample, and keeps the real 15-minute Meditate long version unmarked', () => {
    for (const id of STEP_IDS) {
      expect(steps[id].versions.v3.sample).toBe(true);
      expect(steps[id].versions.v4.sample).toBe(true);
      expect(steps[id].versions.v3.text).toBeTruthy();
      expect(steps[id].versions.v4.text).toBeTruthy();
    }
    expect(steps.meditate.versions.long).toEqual({ text: '15 minutes', sample: false });
    expect(steps.meditate.versions.short.sample).toBe(true);
    expect(steps.spell.versions.short.sample).toBe(false);
    expect(steps.movement.moves).toHaveLength(5);
    expect(steps.movement.moves?.every((m) => m.sample && m.text)).toBe(true);
  });
});
