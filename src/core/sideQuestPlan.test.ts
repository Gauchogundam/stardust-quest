import { describe, expect, it } from 'vitest';
import {
  SIDE_QUEST_JOULES, activePlan, addSideQuest, completeSideQuest, createInitialState, dayJoules, endDay, nextDate, normalisePlans, openSideQuests,
  removeSideQuest, rollover, setSideQuest, storyRef, todayScene, todaySideQuests, todaysPlannedQuests, undoSideQuest, type GameState,
} from '.';
import { todaysCards } from '../notify/cards';
import { getSkin, DEFAULT_SKIN_ID } from '../skins';

const D = '2026-12-03';
const visitQuest = (s: GameState) => ({ source: 'visit' as const, ref: `scene:${todayScene(s).id}`, text: todayScene(s).sideQuest ?? '', sample: true });
const accepted = () => setSideQuest(createInitialState(D), 'accepted');

describe('side quests added to a day', () => {
  it('nextDate rolls over months and years', () => {
    expect(nextDate('2026-12-03')).toBe('2026-12-04');
    expect(nextDate('2026-12-31')).toBe('2027-01-01');
    expect(nextDate('2028-02-28')).toBe('2028-02-29');
  });

  it('a visit quest must be accepted before it can be added', () => {
    const s = createInitialState(D);
    expect(todayScene(s).sideQuest).toBeTruthy();
    expect(addSideQuest(s, visitQuest(s), 'today')).toBe(s);
    const a = accepted();
    const t = addSideQuest(a, visitQuest(a), 'today');
    expect(todaysPlannedQuests(t)).toHaveLength(1);
    expect(activePlan(t, visitQuest(a).ref)?.forDate).toBe(D);
  });

  it('only one plan per side quest, and "today" is closed once the day has ended', () => {
    const a = accepted();
    const t = addSideQuest(a, visitQuest(a), 'today');
    expect(addSideQuest(t, visitQuest(a), 'tomorrow')).toBe(t);
    const ended = { ...a, day: { ...a.day, ended: true } };
    expect(addSideQuest(ended, visitQuest(a), 'today')).toBe(ended);
    expect(addSideQuest(ended, visitQuest(a), 'tomorrow').plannedQuests).toHaveLength(1);
  });

  it('added to today: ticking it off in the list gives the side quest joules, undo takes them back', () => {
    const a = accepted();
    let s = addSideQuest(a, visitQuest(a), 'today');
    const before = dayJoules(s).base;
    const id = s.plannedQuests[0].id;
    s = completeSideQuest(s, id, '2026-12-03T15:00:00.000Z');
    expect(s.plannedQuests[0].doneOn).toBe(D);
    expect(dayJoules(s).base).toBe(before + SIDE_QUEST_JOULES);
    expect(s.day.completedAt[`tool:side:${id}`]).toBe('2026-12-03T15:00:00.000Z');
    s = undoSideQuest(s, id);
    expect(s.plannedQuests[0].doneOn).toBeNull();
    expect(dayJoules(s).base).toBe(before);
    expect(s.day.completedAt[`tool:side:${id}`]).toBeUndefined();
  });

  it('the old "I did it" state in older saves still counts once', () => {
    const s = setSideQuest(accepted(), 'done');
    expect(dayJoules(s).base).toBe(SIDE_QUEST_JOULES);
  });

  it('added to tomorrow: not in today\'s list, cannot be ticked today, shows up in tomorrow\'s list', () => {
    const a = accepted();
    let s = addSideQuest(a, visitQuest(a), 'tomorrow');
    const id = s.plannedQuests[0].id;
    expect(todaysPlannedQuests(s)).toEqual([]);
    expect(completeSideQuest(s, id)).toBe(s);
    s = rollover(s, '2026-12-04');
    expect(todaysPlannedQuests(s).map((p) => p.id)).toEqual([id]);
    s = completeSideQuest(s, id);
    expect(dayJoules(s).base).toBe(SIDE_QUEST_JOULES);
  });

  it('not done by the end of its day: it expires quietly with no penalty', () => {
    const a = accepted();
    let s = addSideQuest(a, visitQuest(a), 'today');
    s = endDay(s);
    const before = { total: s.totalJoules, level: s.levelJoules, envelopes: s.envelopes.length, stardust: s.lifetime };
    s = rollover(s, '2026-12-04');
    expect(s.plannedQuests).toEqual([]);
    expect({ total: s.totalJoules, level: s.levelJoules, envelopes: s.envelopes.length, stardust: s.lifetime }).toEqual(before);
  });

  it("the tester's new day keeps today's unfinished ones but drops finished ones (no double joules)", () => {
    const a = accepted();
    let s = addSideQuest(a, visitQuest(a), 'today');
    s = addSideQuest({ ...s, plannedQuests: s.plannedQuests }, { ...visitQuest(a), ref: 'scene:other' }, 'today');
    s = completeSideQuest(s, s.plannedQuests[0].id);
    s = rollover(s, D, true);
    expect(s.plannedQuests.map((p) => p.ref)).toEqual(['scene:other']);
  });

  it('can be removed before it is done', () => {
    const a = accepted();
    const s = addSideQuest(a, visitQuest(a), 'tomorrow');
    expect(removeSideQuest(s, s.plannedQuests[0].id).plannedQuests).toEqual([]);
    const done = completeSideQuest(addSideQuest(a, visitQuest(a), 'today'), `sq${a.nextId}`);
    expect(removeSideQuest(done, `sq${a.nextId}`)).toBe(done);
  });
});

describe('story side quests added to a day', () => {
  const withQuest = (openedOn: string) => {
    const s = createInitialState(D);
    return { ...s, story: { ...s.story, sideQuests: [{ node: 's2', pick: 'A' as const, openedOn, doneOn: null }] } };
  };
  const storyQuest = { source: 'story' as const, ref: storyRef('s2', 'A'), text: 'Sample quest', sample: true };

  it('ticking it off in the list unlocks the bonus line (like the old "I did it")', () => {
    let s = addSideQuest(withQuest(D), storyQuest, 'today');
    s = completeSideQuest(s, s.plannedQuests[0].id);
    expect(s.story.sideQuests[0].doneOn).toBe(D);
    expect(openSideQuests(s)).toEqual([]);
    expect(dayJoules(s).base).toBe(0);
    s = undoSideQuest(s, s.plannedQuests[0].id);
    expect(s.story.sideQuests[0].doneOn).toBeNull();
  });

  it('a scheduled one stays open at least through its day, even past the usual 3 days', () => {
    // opened Dec 1: last normal day is Dec 3. Added to tomorrow (Dec 4) on Dec 3.
    let s = addSideQuest(withQuest('2026-12-01'), storyQuest, 'tomorrow');
    expect(openSideQuests(s)[0]).toMatchObject({ plannedFor: '2026-12-04', daysLeft: 2 });
    s = rollover(s, '2026-12-04');
    expect(openSideQuests(s)).toHaveLength(1);
    expect(todaysPlannedQuests(s)).toHaveLength(1);
    // not done: after its day it expires quietly
    s = rollover(s, '2026-12-05');
    expect(openSideQuests(s)).toEqual([]);
    expect(s.plannedQuests).toEqual([]);
  });

  it('still at most 2 story cards, planned ones included', () => {
    const s0 = createInitialState(D);
    const s1 = { ...s0, story: { ...s0.story, sideQuests: ['s2', 's3', 's5'].map((node) => ({ node, pick: 'A' as const, openedOn: D, doneOn: null })) } };
    const s = addSideQuest(s1, { ...storyQuest, ref: storyRef('s5', 'A') }, 'tomorrow');
    expect(todaySideQuests(s)).toHaveLength(2);
  });
});

describe('reminders and saves', () => {
  it("an added side quest is a reminder card on its day, right after the Spell tools, before the Star Jar", () => {
    const a = accepted();
    let s = addSideQuest(a, visitQuest(a), 'today');
    s = addSideQuest(s, { ...visitQuest(a), ref: 'scene:later' }, 'tomorrow');
    const cards = todaysCards(s, getSkin(DEFAULT_SKIN_ID));
    const side = cards.filter((c) => c.id.startsWith('tool:side:'));
    expect(side).toHaveLength(1);
    expect(side[0]).toMatchObject({ id: `tool:side:${s.plannedQuests[0].id}`, title: 'Side quest', done: false });
    const ids = cards.map((c) => c.id);
    expect(ids.indexOf(side[0].id)).toBeGreaterThan(ids.indexOf('spell'));
    expect(ids.indexOf(side[0].id)).toBeLessThan(ids.indexOf('starjar'));
  });

  it('normalisePlans keeps good entries and drops junk', () => {
    expect(normalisePlans(undefined)).toEqual([]);
    const good = { id: 'sq1', source: 'visit', ref: 'scene:x', text: 't', sample: true, forDate: D, addedOn: D, doneOn: null };
    expect(normalisePlans([good, { id: 2 }, null, { ...good, source: 'nope' }])).toEqual([good]);
    expect(normalisePlans([{ ...good, addedOn: undefined, sample: undefined }])[0]).toMatchObject({ addedOn: D, sample: false });
  });
});
