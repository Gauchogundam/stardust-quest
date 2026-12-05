import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildGraph, flattenAny, outlineMermaid, outlineText, splitLines, validateGraph } from './story-branches-lib.mjs';

const rows = JSON.parse(readFileSync(new URL('./fixtures/story-branches-sample.json', import.meta.url), 'utf8'));
const content = JSON.parse(readFileSync(new URL('../src/data/sampleContent.json', import.meta.url), 'utf8'));
const scenes = Object.fromEntries(content.story.map((s) => [s.id, s]));
const build = (r, sample = true) => buildGraph(flattenAny(r), { sample, scenes });
const edit = (id, patch) => rows.map((r) => (r['Node ID'] === id ? { ...r, ...patch } : r));

describe('Story Branches sync checks', () => {
  it('the sample graph passes, leaves out Draft rows, keeps Retired ones, and has even paths', () => {
    const { graph, skipped } = build(rows);
    expect(skipped.draft).toEqual(['draft1']);
    expect(graph.nodes.find((n) => n.id === 'old1').status).toBe('Retired');
    expect(graph.start).toBe('s1');
    const r = validateGraph(graph);
    expect(r.errors).toEqual([]);
    expect(r.paths).toHaveLength(8);
    expect(r.stats.minDays).toBe(r.stats.maxDays);
  });

  it('Sample rows are left out of the real export', () => {
    const { graph, skipped } = build(rows, false);
    expect(graph.nodes).toEqual([]);
    expect(skipped.sample).toContain('s1');
    expect(validateGraph(graph).errors[0]).toMatch(/no Ready rows that are not Sample/);
  });

  it('a choice pointing at a node that does not exist is named in plain words', () => {
    const r = validateGraph(build(edit('s3', { 'Choice B next': 'zzz' })).graph);
    expect(r.errors.some((e) => e.includes('"s3" Choice B points to "zzz"'))).toBe(true);
  });

  it('finds dead ends, loops, unreachable nodes and a missing ending', () => {
    const dead = validateGraph(build(edit('p1', { 'Choice A next': '' })).graph);
    expect(dead.errors.some((e) => e.includes('"p1" is a dead end'))).toBe(true);
    const loop = validateGraph(build(edit('p5', { 'Choice A next': 's5' })).graph);
    expect(loop.errors.some((e) => e.startsWith('There is a loop'))).toBe(true);
    const orphan = validateGraph(build([...rows, { ...rows.find((r) => r['Node ID'] === 'p1'), 'Node ID': 'lonely' }]).graph);
    expect(orphan.errors.some((e) => e.includes('"lonely"'))).toBe(true);
    const noB = validateGraph(build(edit('endB', { Ending: 'none' })).graph);
    expect(noB.errors.some((e) => e.includes('no Ending B'))).toBe(true);
  });

  it('warns when the paths are very uneven, and about unknown quest tags', () => {
    const long = Array.from({ length: 60 }, (_, i) => `Sample line ${i}`).join('\n');
    const r = validateGraph(build(edit('p6', { Text: long })).graph, { knownTags: ['overwhelm'] });
    expect(r.warnings.some((w) => w.startsWith('The paths are very uneven'))).toBe(true);
    expect(r.warnings.some((w) => w.includes('quest tag "worry"'))).toBe(true);
  });

  it('writes an indented outline and a mermaid file', () => {
    const { graph } = build(rows);
    const txt = outlineText(graph);
    expect(txt).toContain('s1 - The jukebox at the rink');
    expect(txt).toContain('  A "Sample choice A"');
    expect(txt).toContain('[Ending A]');
    const mmd = outlineMermaid(graph);
    expect(mmd.startsWith('flowchart TD')).toBe(true);
    expect(mmd).toContain('n_s2 -->|"A: Sample choice A"| n_s3');
  });

  it('reads public Notion API pages too', () => {
    const page = {
      properties: {
        'Node ID': { type: 'title', title: [{ plain_text: 'x1' }] },
        Status: { type: 'select', select: { name: 'Ready' } },
        Text: { type: 'rich_text', rich_text: [{ plain_text: 'a\nb' }] },
        Sample: { type: 'checkbox', checkbox: false },
        Ending: { type: 'select', select: { name: 'A' } },
        'Choice A quest tags': { type: 'multi_select', multi_select: [{ name: 'fear' }] },
      },
    };
    const [flat] = flattenAny({ results: [page] });
    expect(flat['Node ID']).toBe('x1');
    expect(flat['Choice A quest tags']).toEqual(['fear']);
    const { graph } = buildGraph([flat], {});
    expect(graph.nodes[0].lines).toEqual(['a', 'b']);
  });

  it('splits connector text on <br /> and unescapes it', () => {
    expect(splitLines('One &amp; two<br />Three &quot;four&quot;<br/>')).toEqual(['One & two', 'Three "four"']);
  });
});
