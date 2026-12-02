import { describe, expect, it } from 'vitest';
import {
  addStar, addTimedProgress, canComplete, canStart, chooseSpell, completeStep, completeTool, createInitialState,
  createSection, dayJoules, deleteSection, endDay, moveTool, openChest, openEnvelope, pickRewardType, pinTool,
  rollover, selectVersion, setStepData, startStep, starTool, wandCharged, updateSettings, renameSection, stepsDone,
} from './engine';
import { REWARD_TYPES, STEP_IDS } from './types';
import { joulesForLevel, TOOL_IDS } from './rules';
import { parseMusicLink } from './music';

const fresh = () => createInitialState('2026-12-01');
const seq = (...vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};

function meditateFull(s = fresh()) {
  s = selectVersion(s, 'meditate', 'long');
  s = startStep(s, 'meditate');
  return addTimedProgress(s, 'meditate', 15 * 60);
}

describe('meditate / stardust', () => {
  it('15 minutes fills the bar completely and finishes the step', () => {
    const s = meditateFull();
    expect(s.day.stardust).toBeCloseTo(100);
    expect(s.day.steps.meditate.status).toBe('done');
  });
  it('partial meditation gives a partial bar and does not finish', () => {
    let s = startStep(selectVersion(fresh(), 'meditate', 'long'), 'meditate');
    s = addTimedProgress(s, 'meditate', 5 * 60);
    expect(s.day.stardust).toBeCloseTo(100 / 3);
    expect(s.day.steps.meditate.status).toBe('started');
  });
  it('short version (placeholder 5 min) finishes at 5 minutes', () => {
    let s = startStep(fresh(), 'meditate');
    s = addTimedProgress(s, 'meditate', 5 * 60);
    expect(s.day.steps.meditate.status).toBe('done');
  });
  it('never exceeds the max and ignores progress before starting', () => {
    expect(addTimedProgress(fresh(), 'meditate', 100).day.stardust).toBe(0);
    const s = addTimedProgress(meditateFull(), 'meditate', 9999);
    expect(s.day.stardust).toBeLessThanOrEqual(100.0001);
  });
  it('version cannot change after beginning', () => {
    const s = startStep(fresh(), 'meditate');
    expect(selectVersion(s, 'meditate', 'long').day.steps.meditate.version).toBe('short');
  });
});

describe('stardust costs', () => {
  it('blocks a step without enough stardust, allows after meditating', () => {
    expect(canStart(fresh(), 'momentum')).toBe(false);
    expect(startStep(fresh(), 'momentum').day.steps.momentum.status).toBe('idle');
    const s = meditateFull();
    expect(canStart(s, 'momentum')).toBe(true);
    const after = startStep(s, 'momentum');
    expect(after.day.stardust).toBeCloseTo(90);
    expect(after.lifetime.stardustSpent).toBe(10);
  });
  it('tester setting ignores cost', () => {
    const s = updateSettings(fresh(), { ignoreStardustCost: true });
    expect(startStep(s, 'momentum').day.steps.momentum.status).toBe('started');
    expect(startStep(s, 'momentum').day.stardust).toBe(0);
  });
});

describe('momentum / 2x', () => {
  it('a charged wand doubles the day\'s joules, whatever the order', () => {
    let s = updateSettings(fresh(), { ignoreStardustCost: true });
    s = startStep(s, 'elixir');
    s = setStepData(s, 'elixir', 'water', true);
    s = completeStep(s, 'elixir');
    expect(dayJoules(s)).toEqual({ base: 5, multiplier: 1, total: 5 });
    s = startStep(s, 'momentum');
    s = addTimedProgress(s, 'momentum', 60);
    expect(wandCharged(s)).toBe(false);
    s = addTimedProgress(s, 'momentum', 120);
    expect(wandCharged(s)).toBe(true);
    expect(dayJoules(s)).toEqual({ base: 10, multiplier: 2, total: 20 });
  });
});

describe('tap steps', () => {
  const free = () => updateSettings(fresh(), { ignoreStardustCost: true });
  it('elixir: short needs water; long needs water and food', () => {
    let s = startStep(free(), 'elixir');
    expect(canComplete(s, 'elixir')).toBe(false);
    s = setStepData(s, 'elixir', 'water', true);
    expect(canComplete(s, 'elixir')).toBe(true);
    let l = selectVersion(free(), 'elixir', 'long');
    l = setStepData(startStep(l, 'elixir'), 'elixir', 'water', true);
    expect(canComplete(l, 'elixir')).toBe(false);
    l = setStepData(l, 'elixir', 'food', true);
    expect(canComplete(l, 'elixir')).toBe(true);
  });
  it('movement counts ticked moves', () => {
    let s = startStep(free(), 'movement');
    s = setStepData(setStepData(s, 'movement', 'm0', true), 'movement', 'm1', true);
    expect(canComplete(s, 'movement')).toBe(false);
    s = setStepData(s, 'movement', 'm2', true);
    expect(completeStep(s, 'movement').day.steps.movement.status).toBe('done');
  });
  it('transformation needs the feeling text', () => {
    let s = startStep(free(), 'transformation');
    expect(canComplete(s, 'transformation')).toBe(false);
    s = setStepData(s, 'transformation', 'feel', '  brave ');
    expect(canComplete(s, 'transformation')).toBe(true);
  });
  it('spell: pick an unlocked tool only, then complete', () => {
    let s = startStep(free(), 'spell');
    expect(chooseSpell(s, 'tool8').day.spellToolId).toBeNull(); // locked
    expect(canComplete(s, 'spell')).toBe(false);
    s = chooseSpell(s, 'tool2');
    expect(completeStep(s, 'spell').day.steps.spell.status).toBe('done');
  });
  it('star jar counts stars typed today; empty notes ignored', () => {
    let s = startStep(free(), 'starjar');
    s = addStar(s, '   ');
    expect(s.stars).toHaveLength(0);
    s = addStar(s, 'Good coffee');
    expect(canComplete(s, 'starjar')).toBe(true);
    let l = selectVersion(free(), 'starjar', 'long');
    l = addStar(addStar(startStep(l, 'starjar'), 'a'), 'b');
    expect(canComplete(l, 'starjar')).toBe(false);
    l = addStar(l, 'c');
    expect(canComplete(l, 'starjar')).toBe(true);
  });
  it('nothing works after the day has ended', () => {
    let s = endDay(free());
    s = startStep(s, 'elixir');
    expect(s.day.steps.elixir.status).toBe('idle');
  });
});

describe('toolbox', () => {
  it('pin, star, only unlocked tools', () => {
    let s = pinTool(fresh(), 'tool1', true);
    s = starTool(s, 'tool1', true);
    expect(s.tools.tool1).toMatchObject({ pinned: true, starred: true });
    expect(pinTool(fresh(), 'tool8', true).tools.tool8.pinned).toBe(false);
    expect(pinTool(s, 'tool1', false).tools.tool1.pinned).toBe(false);
  });
  it('sections: create, rename, move, delete sends tools back to unsorted', () => {
    let s = createSection(fresh(), '  Calm  ');
    expect(s.sections[0].name).toBe('Calm');
    expect(createSection(s, '   ').sections).toHaveLength(1);
    const id = s.sections[0].id;
    s = moveTool(s, 'tool3', id);
    expect(s.tools.tool3.sectionId).toBe(id);
    expect(moveTool(s, 'tool3', 'nope').tools.tool3.sectionId).toBe(id);
    s = renameSection(s, id, 'Chill');
    expect(s.sections[0].name).toBe('Chill');
    s = deleteSection(s, id);
    expect(s.tools.tool3.sectionId).toBeNull();
    expect(s.sections).toHaveLength(0);
  });
  it('pinned tools can be done once per day, cost stardust, earn joules', () => {
    let s = updateSettings(pinTool(fresh(), 'tool1', true), { ignoreStardustCost: true });
    s = completeTool(s, 'tool1');
    expect(dayJoules(s).base).toBe(3);
    expect(completeTool(s, 'tool1').day.toolsDone).toHaveLength(1);
    expect(completeTool(updateSettings(fresh(), { ignoreStardustCost: true }), 'tool1').day.toolsDone).toHaveLength(0); // not pinned
  });
});

describe('end of day, envelope, levels, chests', () => {
  function bigDay() {
    let s = updateSettings(fresh(), { ignoreStardustCost: true });
    for (const id of STEP_IDS) s = selectVersion(s, id, 'long');
    s = startStep(s, 'meditate');
    s = addTimedProgress(s, 'meditate', 900);
    s = startStep(s, 'momentum');
    s = addTimedProgress(s, 'momentum', 600);
    return s;
  }
  it('end of day seals joules (with 2x) in an envelope; opening collects them', () => {
    let s = endDay(bigDay());
    expect(s.day.ended).toBe(true);
    expect(s.envelopes[0]).toMatchObject({ base: 20, multiplier: 2, joules: 40, opened: false });
    expect(s.totalJoules).toBe(0);
    s = openEnvelope(s, s.envelopes[0].id);
    expect(s.totalJoules).toBe(40);
    expect(s.levelJoules).toBe(40);
    expect(s.level).toBe(1);
    expect(s.chests).toHaveLength(0);
    expect(openEnvelope(s, s.envelopes[0].id).totalJoules).toBe(40); // no double collect
  });
  it('enough joules level up and give a chest', () => {
    let s = bigDay();
    s = { ...s, levelJoules: joulesForLevel(1) - 10 };
    s = openEnvelope(endDay(s), 'env1', seq(0));
    expect(s.level).toBe(2);
    expect(s.levelJoules).toBe(30);
    expect(s.chests).toHaveLength(1);
    expect(s.chests[0]).toMatchObject({ level: 2, opened: false });
    expect(s.envelopes[0].result).toMatchObject({ levelBefore: 1, levelAfter: 2, joulesAfter: 30 });
  });
  it('can gain several levels at once, one chest each', () => {
    let s = bigDay();
    s = { ...s, levelJoules: joulesForLevel(1) + joulesForLevel(2) + joulesForLevel(3) - 5 };
    s = openEnvelope(endDay(s), 'env1');
    expect(s.level).toBe(4);
    expect(s.levelJoules).toBe(35);
    expect(s.chests.map((c) => c.level)).toEqual([2, 3, 4]);
    for (let i = 1; i < s.chests.length; i++) expect(s.chests[i].rewardType).not.toBe(s.chests[i - 1].rewardType);
  });
  it('opening a tool chest unlocks the next locked tool; others are placeholders', () => {
    let s = bigDay();
    s = { ...s, chests: [{ id: 'c1', level: 2, rewardType: 'tool', opened: false }, { id: 'c2', level: 3, rewardType: 'song', opened: false }] };
    s = openChest(s, 'c1');
    expect(s.chests[0]).toMatchObject({ opened: true, unlockedToolId: 'tool6' });
    expect(s.tools.tool6.unlocked).toBe(true);
    s = openChest(s, 'c2');
    expect(s.chests[1].unlockedToolId).toBeUndefined();
    expect(Object.values(s.tools).filter((t) => t.unlocked)).toHaveLength(6);
  });
});

describe('reward picker', () => {
  it('has the 10 spec reward types', () => expect(new Set(REWARD_TYPES).size).toBe(10));
  it('never repeats the previous type (simulated 500 level-ups, adversarial rng)', () => {
    for (const rng of [() => 0, () => 0.999999, Math.random]) {
      const hist: (typeof REWARD_TYPES)[number][] = [];
      for (let i = 0; i < 500; i++) {
        const t = pickRewardType(hist, rng);
        expect(t).not.toBe(hist[hist.length - 1]);
        hist.push(t);
      }
    }
  });
  it('rotates through all types before repeating, when possible', () => {
    const hist: (typeof REWARD_TYPES)[number][] = [];
    for (let i = 0; i < 10; i++) hist.push(pickRewardType(hist, Math.random));
    expect(new Set(hist.slice(0, 5)).size).toBe(5);
  });
});

describe('days', () => {
  it('rollover auto-ends an unfinished day and starts a fresh one', () => {
    let s = updateSettings(fresh(), { ignoreStardustCost: true });
    s = setStepData(startStep(s, 'elixir'), 'elixir', 'water', true);
    s = completeStep(s, 'elixir');
    s = addStar(s, 'x');
    expect(rollover(s, '2026-12-01')).toBe(s); // same day: untouched
    const n = rollover(s, '2026-12-02');
    expect(n.day.dayKey).toBe('2026-12-02');
    expect(stepsDone(n)).toBe(0);
    expect(n.envelopes[0]).toMatchObject({ dayKey: '2026-12-01', joules: 5 });
    expect(n.stars).toHaveLength(1); // jar keeps stars
  });
  it('tester force-new-day gives a distinct key that does not auto-roll again', () => {
    const f = rollover(fresh(), '2026-12-01', true);
    expect(f.day.dayKey).toBe('2026-12-01~1');
    expect(rollover(f, '2026-12-01')).toBe(f);
  });
});

describe('music link parsing', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'youtube', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?si=abc', 'youtube', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    ['https://www.youtube.com/playlist?list=PL123abc', 'youtube', 'https://www.youtube-nocookie.com/embed/videoseries?list=PL123abc'],
    ['https://music.youtube.com/watch?v=dQw4w9WgXcQ', 'youtube', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    ['https://open.spotify.com/playlist/37i9dQZF1DX0XUsuxWHRQd?si=x', 'spotify', 'https://open.spotify.com/embed/playlist/37i9dQZF1DX0XUsuxWHRQd'],
    ['open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC', 'spotify', 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC'],
  ])('%s', (input, kind, src) => expect(parseMusicLink(input)).toEqual({ kind, src }));
  it.each(['', 'hello', 'https://example.com/x', 'https://youtube.com/watch?v=bad'])('rejects %s', (i) =>
    expect(parseMusicLink(i).kind).toBe('invalid'));
});

describe('sanity', () => {
  it('tool ids match toolbox state', () => expect(Object.keys(fresh().tools)).toEqual(TOOL_IDS));
});
