import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { aboutFromRow, buildDescriptions, notionBodyToText } from './tool-descriptions-lib.mjs';

const pages = JSON.parse(readFileSync('scripts/fixtures/toolbox-pages.json', 'utf8'));

describe('tool description extract', () => {
  it('turns Notion tags into paragraphs, bullets and a heading, and skips empty tags', () => {
    const src = '<p>Hello there.</p>\n<p />\n- <i>First</i>\n- <b>Second</b>\n\n<toggle heading="h2">\nWhy it works\n\nMore words.\n</toggle>\n<quote>A short quote</quote>';
    const text = notionBodyToText(src);
    expect(text).toContain('Hello there.');
    expect(text).toContain('- *First*');
    expect(text).toContain('- **Second**');
    expect(text).toContain('## Why it works');
    expect(text).toContain('> A short quote');
    expect(text).not.toContain('<p');
  });
  it('leaves a page with no body empty, even if the title is long', () => {
    expect(aboutFromRow({ id: 'x', content: '', hook: '', outline: '' })).toBe('');
    expect(aboutFromRow({ id: 'x', content: '<p />\n<p></p>', hook: '  ', outline: '' })).toBe('');
  });
  it('keeps a hook or outline when the body is empty', () => {
    expect(aboutFromRow({ id: 'x', content: '', hook: 'How I actually drink enough water', outline: '' })).toBe('How I actually drink enough water');
  });
  it('rebuilds the same bundled file from the fixture', () => {
    const desc = buildDescriptions(pages);
    const bundled = JSON.parse(readFileSync('src/data/toolDescriptions.json', 'utf8')).descriptions;
    expect(desc).toEqual(bundled);
    expect(Object.keys(desc)).toHaveLength(39);
  });
});
