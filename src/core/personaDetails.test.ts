import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  DETAIL_FIELDS, DETAIL_KEYS, ITEM_MAX, applySuggestion, createInitialState, detailFilled, detailsFilledCount, emptyPersona, normaliseDetails,
  setDetailText, toggleDetailItem,
} from '.';

const fresh = () => createInitialState('2026-12-07');

describe('persona details', () => {
  it('has the seven fields, all optional and empty to start', () => {
    expect(DETAIL_KEYS).toEqual(['pronouns', 'becoming', 'values', 'strengths', 'habit', 'why', 'favourites']);
    const p = emptyPersona();
    expect(detailsFilledCount(p)).toBe(0);
    expect(p.values).toEqual([]);
    expect(p.pronouns).toBe('');
  });

  it('every field has suggestion chips, marked as sample, in the editable data file', () => {
    const raw = JSON.parse(readFileSync('src/data/personaSuggestions.json', 'utf8'));
    for (const f of DETAIL_FIELDS) {
      expect(f.suggestions.length).toBeGreaterThanOrEqual(3);
      expect(f.sample).toBe(true);
      expect(raw.fields[f.key].sample).toBe(true);
      for (const x of f.suggestions) expect(x.length).toBeLessThanOrEqual(f.kind === 'pick' ? ITEM_MAX : f.max);
    }
    expect(raw._readme).toMatch(/replace/i);
  });

  it('tapping a suggestion fills a one-line field, and typing replaces it', () => {
    let s = fresh();
    s = applySuggestion(s, 'habit', 'Meditate every morning');
    expect(s.persona.habit).toBe('Meditate every morning');
    s = applySuggestion(s, 'habit', 'A glass of water first thing');
    expect(s.persona.habit).toBe('A glass of water first thing');
    s = setDetailText(s, 'why', 'x'.repeat(500));
    expect(s.persona.why.length).toBe(120);
  });

  it('Favourites adds to the list without repeats; values and strengths toggle up to 3', () => {
    let s = fresh();
    s = applySuggestion(s, 'favourites', 'Tea');
    s = applySuggestion(s, 'favourites', 'Glitter');
    s = applySuggestion(s, 'favourites', 'tea');
    expect(s.persona.favourites).toBe('Tea, Glitter');
    for (const v of ['Kindness', 'Honesty', 'Freedom', 'Curiosity']) s = applySuggestion(s, 'values', v);
    expect(s.persona.values).toEqual(['Kindness', 'Honesty', 'Freedom']);
    s = applySuggestion(s, 'values', 'Honesty');
    expect(s.persona.values).toEqual(['Kindness', 'Freedom']);
    s = toggleDetailItem(s, 'values', '  My own value  ');
    expect(s.persona.values).toContain('My own value');
    expect(toggleDetailItem(s, 'strengths', '   ')).toBe(s);
  });

  it('counts the filled fields', () => {
    let s = fresh();
    s = applySuggestion(s, 'pronouns', 'she/her');
    s = applySuggestion(s, 'strengths', 'Listening');
    expect(detailFilled(s.persona, 'pronouns')).toBe(true);
    expect(detailFilled(s.persona, 'why')).toBe(false);
    expect(detailsFilledCount(s.persona)).toBe(2);
  });

  it('migrates an old persona: adds the new fields empty and keeps everything that was there', () => {
    const old = { name: 'Nova', abilities: ['calm'], look: { face: '🦊', color: '#e07aa8', accessory: '👑' }, problemId: 'overwhelm', goalFeeling: 'Calm', goalLong: 'Calm, one thing at a time', complete: true };
    const m = normaliseDetails(old);
    expect(m).toMatchObject(old);
    expect(m.values).toEqual([]);
    expect(m.why).toBe('');
    // wrong types from a damaged save are fixed, good values kept
    const odd = normaliseDetails({ ...old, values: ["Kind", 3, ""], habit: 42, strengths: "nope", why: "ok" });
    expect(odd.values).toEqual(['Kind']);
    expect(odd.habit).toBe('');
    expect(odd.strengths).toEqual([]);
    expect(odd.why).toBe('ok');
  });
});
