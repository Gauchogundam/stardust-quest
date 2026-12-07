import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP_IDS, clearStoryPopup, createInitialState, markStepDone, rollover, storyLog } from '../core';
import { LocalStorageAdapter } from './index';

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  } as Storage;
});
afterEach(() => {
  delete (globalThis as { localStorage?: Storage }).localStorage;
});

describe('LocalStorageAdapter', () => {
  it('round-trips state and clears', async () => {
    const a = new LocalStorageAdapter('k');
    const s = createInitialState('2026-12-01');
    await a.save({ ...s, level: 3 });
    expect((await a.load())?.level).toBe(3);
    await a.clear();
    expect(await a.load()).toBeNull();
  });
  it('returns null for junk', async () => {
    mem.set('k', '{not json');
    expect(await new LocalStorageAdapter('k').load()).toBeNull();
  });
  it('migrates a save from the first test build (single spellToolId, no added tools, no theme setting)', async () => {
    const s = createInitialState('2026-12-01');
    const old = JSON.parse(JSON.stringify(s));
    delete old.day.spellToolIds;
    delete old.day.addedTools;
    old.day.spellToolId = 'tool2';
    delete old.settings.themeOverride;
    mem.set('k', JSON.stringify(old));
    const loaded = await new LocalStorageAdapter('k').load();
    expect(loaded?.day.spellToolIds).toEqual(['tool2']);
    expect(loaded?.day.addedTools).toEqual([]);
    expect(loaded?.settings.themeOverride).toBe('auto');
    expect((loaded?.day as unknown as Record<string, unknown>).spellToolId).toBeUndefined();
  });
  it('an invalid or missing theme choice becomes Auto', async () => {
    const s = createInitialState('2026-12-01');
    const old = JSON.parse(JSON.stringify(s));
    old.settings.themeOverride = 'Day';
    mem.set('k', JSON.stringify(old));
    expect((await new LocalStorageAdapter('k').load())?.settings.themeOverride).toBe('auto');
    delete old.settings.themeOverride;
    mem.set('k', JSON.stringify(old));
    expect((await new LocalStorageAdapter('k').load())?.settings.themeOverride).toBe('auto');
  });
  it('migrates a round-2 save: pasted music link dropped, track pick empty, progress kept', async () => {
    const s = createInitialState('2026-12-01');
    const old = JSON.parse(JSON.stringify({ ...s, level: 3, totalJoules: 77 }));
    delete old.settings.musicTrackId;
    old.settings.musicUrl = 'https://youtu.be/dQw4w9WgXcQ';
    old.day.steps.elixir.status = 'started';
    mem.set('k', JSON.stringify(old));
    const loaded = await new LocalStorageAdapter('k').load();
    expect(loaded?.settings.musicTrackId).toBe('');
    expect((loaded?.settings as unknown as Record<string, unknown>).musicUrl).toBeUndefined();
    expect(loaded?.level).toBe(3);
    expect(loaded?.totalJoules).toBe(77);
    expect(loaded?.day.steps.elixir.status).toBe('started');
    expect(loaded?.day.completedAt).toEqual({});
  });
  it('persona saves in the adapter and an older save without a persona loads an empty one', async () => {
    const a = new LocalStorageAdapter('p');
    let s = createInitialState('2026-12-03');
    s = { ...s, persona: { ...s.persona, name: 'Nova', abilities: ['calm'], problemId: 'overwhelm', goalFeeling: 'Calm, one thing at a time', complete: true } };
    await a.save(s);
    expect((await a.load())?.persona).toMatchObject({ name: 'Nova', abilities: ['calm'], complete: true });
    const old = JSON.parse(JSON.stringify(createInitialState('2026-12-03')));
    delete old.persona;
    delete old.tools.tool39;
    old.tools.tool1.starred = true;
    mem.set('o', JSON.stringify(old));
    const loaded = await new LocalStorageAdapter('o').load();
    expect(loaded?.persona.complete).toBe(false);
    expect(loaded?.persona.look.face).toBeTruthy();
    expect(loaded?.tools.tool1.starred).toBe(true);
    expect(loaded?.tools.tool39).toBeDefined();
  });
  it('older persona with a long goal feeling gets the short title and keeps the long text; mirror progress defaults to 0', async () => {
    const old = JSON.parse(JSON.stringify(createInitialState('2026-12-03')));
    old.persona = { ...old.persona, name: 'Nova', problemId: 'overwhelm', goalFeeling: 'Calm, one thing at a time', complete: true };
    delete old.persona.goalLong;
    delete old.mirror;
    delete old.day.mirror;
    mem.set('m', JSON.stringify(old));
    const loaded = await new LocalStorageAdapter('m').load();
    expect(loaded?.persona.goalFeeling).toBe('Calm');
    expect(loaded?.persona.goalLong).toBe('Calm, one thing at a time');
    expect(loaded?.mirror.completedDays).toBe(0);
    expect(loaded?.day.mirror.stage).toBe(1);
    expect(loaded?.day.mirror.actionIds.length).toBeGreaterThan(0);
  });
  it('migrates a save from before sound and buzz: mute starts off, a saved mute stays', async () => {
    const s = createInitialState('2026-12-01');
    const old = JSON.parse(JSON.stringify(s));
    delete old.settings.feedbackMuted;
    mem.set('k', JSON.stringify(old));
    expect((await new LocalStorageAdapter('k').load())?.settings.feedbackMuted).toBe(false);
    await new LocalStorageAdapter('k').save({ ...s, settings: { ...s.settings, feedbackMuted: true } });
    expect((await new LocalStorageAdapter('k').load())?.settings.feedbackMuted).toBe(true);
  });
  it('migrates a save from before the wardrobe: start pieces owned, no looks; old chests and envelopes still load', async () => {
    const s = createInitialState('2026-12-01');
    const old = JSON.parse(JSON.stringify(s));
    delete old.wardrobe;
    old.chests = [{ id: 'chest1', level: 2, rewardType: 'portal', opened: true }];
    mem.set('k', JSON.stringify(old));
    const loaded = await new LocalStorageAdapter('k').load();
    expect(loaded?.wardrobe.owned).toEqual(s.wardrobe.owned);
    expect(loaded?.wardrobe.looks).toEqual([]);
    expect(loaded?.chests[0].rewardType).toBe('portal');
  });
  it('migrates a save from before the story: line 0, no visit yet, old envelopes without a scene still load', async () => {
    const s = createInitialState('2026-12-01');
    const old = JSON.parse(JSON.stringify(s));
    delete old.story;
    delete old.day.visit;
    old.envelopes = [{ id: 'env1', dayKey: '2026-11-30', base: 5, multiplier: 1, joules: 5, opened: false }];
    mem.set('k', JSON.stringify(old));
    const loaded = await new LocalStorageAdapter('k').load();
    expect(loaded?.story).toMatchObject({ line: 0, seen: 0, endSeen: false, dates: [], path: ['s1'], choices: [] });
    expect(loaded?.day.visit).toEqual({ seen: false, sideQuest: 'none' });
    expect(loaded?.envelopes[0].sceneId).toBeUndefined();
  });
  it('migrates an older chapter-based story save into a line index', async () => {
    const { STORY } = await import('../core');
    const s = createInitialState('2026-12-01');
    const old = JSON.parse(JSON.stringify(s));
    old.story = { chapter: 1 };
    old.day.steps.elixir.status = 'done';
    old.day.steps.movement.status = 'done';
    mem.set('k', JSON.stringify(old));
    const loaded = await new LocalStorageAdapter('k').load();
    // Previous scene fully read, plus today's old visible lines of the current scene (1 morning + 1 at 2 steps).
    const line = STORY[0].lines.length + 2;
    expect(loaded?.story.line).toBe(line);
    expect(loaded?.story.seen).toBe(line);
    expect(loaded?.day.storyAtStart).toBe(line - 2);
    expect(loaded?.day.storyPopup).toBeNull();
  });

  it('migrates a save from before the dress-up: no outfit today, looks only off, owned pieces kept', async () => {
    const s = createInitialState('2026-12-01');
    const old = JSON.parse(JSON.stringify(s));
    delete old.day.outfit;
    old.wardrobe = { owned: [...s.wardrobe.owned, 'w-shoes-jelly'], looks: [] };
    mem.set('k', JSON.stringify(old));
    const loaded = await new LocalStorageAdapter('k').load();
    expect(loaded?.day.outfit).toEqual({ pieces: {} });
    expect(loaded?.wardrobe.looksOnly).toBe(false);
    expect(loaded?.wardrobe.owned).toContain('w-shoes-jelly');
  });

  it('a save from before unlock dates (after a tester new day) loads with the whole story history', async () => {
    let s = createInitialState('2026-12-04');
    for (const id of STEP_IDS) s = clearStoryPopup(markStepDone(s, id));
    s = rollover(s, '2026-12-04', true);
    for (const id of STEP_IDS.slice(0, 3)) s = clearStoryPopup(markStepDone(s, id));
    const raw = JSON.parse(JSON.stringify(s));
    delete raw.story.dates;
    mem.set('k', JSON.stringify(raw));
    const loaded = await new LocalStorageAdapter('k').load();
    expect(loaded?.story.line).toBe(10);
    const log = storyLog(loaded!);
    expect(log.unlocked).toBe(10);
    expect(log.scenes[0].lines.every((l) => l.date === '2026-12-04')).toBe(true);
  });

  it("Katja's pre-branch save in s2 loads in the same spot, with her lines and dates in the Story tab", async () => {
    const s = createInitialState('2026-12-05');
    const raw = JSON.parse(JSON.stringify(s));
    const dates = [...Array(7).fill('2026-12-03'), ...Array(10).fill('2026-12-04')];
    raw.story = { line: 17, seen: 17, endSeen: false, dates };
    raw.day.storyAtStart = 17;
    delete raw.day.choicePrompt;
    mem.set('k', JSON.stringify(raw));
    const loaded = (await new LocalStorageAdapter('k').load())!;
    expect(loaded.story.path).toEqual(['s1', 's2']);
    expect(loaded.story.line).toBe(17);
    expect(loaded.story.dates).toEqual(dates);
    expect(loaded.day.choicePrompt).toBe(false);
    const log = storyLog(loaded);
    expect(log.scenes.map((g) => g.nodeId)).toEqual(['s1', 's2']);
    expect(log.scenes[1].lines).toHaveLength(5);
    expect(log.scenes[1].scene.title).toBe('The record shop on Elm Street');
  });
});

describe('morning sunrise and saves', () => {
  it('an older save without a sunrise date plays it once today, and the date is kept after that', async () => {
    const { markSunrise, sunriseDue } = await import('../core');
    const today = '2026-12-06';
    const old = createInitialState(today);
    delete (old as { sunriseOn?: string }).sunriseOn;
    const a = new LocalStorageAdapter('k');
    await a.save(old);
    const loaded = (await a.load())!;
    expect(sunriseDue(loaded, today)).toBe(true);
    await a.save(markSunrise(loaded, today));
    expect(sunriseDue((await a.load())!, today)).toBe(false);
  });
});

describe('persona details migration', () => {
  it("an older save's persona and outfit load unchanged, with the new fields empty", async () => {
    const today = '2026-12-07';
    const s = createInitialState(today);
    const old = { ...s, persona: { name: 'Nova', abilities: ['calm', 'brave'], look: { face: '🦊', color: '#e07aa8', accessory: '👑' }, problemId: 'overwhelm', goalFeeling: 'Calm', goalLong: 'Calm, one thing at a time', complete: true } };
    old.day = { ...old.day, outfit: { pieces: { top: 'w-top-sweater', shoes: 'w-shoes-boots' } } };
    mem.set('k', JSON.stringify(old));
    const loaded = (await new LocalStorageAdapter('k').load())!;
    expect(loaded.persona).toMatchObject({ name: 'Nova', abilities: ['calm', 'brave'], problemId: 'overwhelm', goalFeeling: 'Calm', complete: true, look: { face: '🦊', color: '#e07aa8', accessory: '👑' } });
    expect(loaded.persona.values).toEqual([]);
    expect(loaded.persona.pronouns).toBe('');
    expect(loaded.day.outfit.pieces).toEqual({ top: 'w-top-sweater', shoes: 'w-shoes-boots' });
  });
  it('filled details survive a save and load', async () => {
    const s = createInitialState('2026-12-07');
    const a = new LocalStorageAdapter('k');
    await a.save({ ...s, persona: { ...s.persona, values: ['Kindness'], why: 'To feel proud', favourites: 'Tea, Glitter' } });
    const p = (await a.load())!.persona;
    expect(p.values).toEqual(['Kindness']);
    expect(p.why).toBe('To feel proud');
    expect(p.favourites).toBe('Tea, Glitter');
  });
});

describe('side quest plans migration', () => {
  it('an older save with an accepted visit side quest loads with no plans and keeps "accepted" (it gets the new Add buttons)', async () => {
    const s = createInitialState('2026-12-07');
    const old = { ...s, day: { ...s.day, visit: { seen: true, sideQuest: 'accepted' } } } as Record<string, unknown>;
    delete old.plannedQuests;
    mem.set('k', JSON.stringify(old));
    const loaded = await new LocalStorageAdapter('k').load();
    expect(loaded?.plannedQuests).toEqual([]);
    expect(loaded?.day.visit.sideQuest).toBe('accepted');
  });
});
