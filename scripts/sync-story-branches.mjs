#!/usr/bin/env node
// Pulls the Notion database "Story Branches" into src/data/storyBranches.json, checks it, and writes an outline.
// No AI, no keys in the repo. Two ways to run it:
//   NOTION_TOKEN=secret_xxx node scripts/sync-story-branches.mjs           (reads Notion directly)
//   node scripts/sync-story-branches.mjs --from-file rows.json             (rows saved from Notion earlier)
// Add --sample to keep Sample rows (for testing). Without it, Sample rows are left out of the real export.
// Add --check to only check and write the outline, without touching src/data.
// Then: npm test && npm run build, commit src/data/storyBranches.json and push to main.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildGraph, flattenAny, formatReport, outlineMermaid, outlineText, validateGraph } from './story-branches-lib.mjs';

export const DATA_SOURCE_ID = process.env.STORY_BRANCHES_DS || '42d35102-3fa2-8137-a6f6-000b3d8c3a23';
export const DB_URL = process.env.STORY_BRANCHES_URL || 'https://app.notion.com/p/42d351023fa281f5a1e6d6bb004784f2';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src', 'data', 'storyBranches.json');
const OUTLINE_DIR = join(ROOT, 'story-outline');

async function fetchAll(token) {
  const rows = [];
  let cursor;
  do {
    const res = await fetch(`https://api.notion.com/v1/data_sources/${DATA_SOURCE_ID}/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Notion-Version': '2025-09-03', 'Content-Type': 'application/json' },
      body: JSON.stringify({ page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
    });
    if (!res.ok) throw new Error(`Notion said ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    rows.push(...data.results);
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  return rows;
}

function knownTags() {
  const persona = readFileSync(join(ROOT, 'src', 'core', 'persona.ts'), 'utf8');
  const block = persona.slice(persona.indexOf('export const PROBLEMS'));
  const problems = [...block.slice(0, block.indexOf('];')).matchAll(/\{ id: '([^']+)'/g)].map((m) => m[1]);
  const tools = Object.keys(JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'toolDescriptions.json'), 'utf8')).descriptions);
  return [...problems, ...tools];
}

const args = process.argv.slice(2);
const sample = args.includes('--sample');
const checkOnly = args.includes('--check');
const fileIdx = args.indexOf('--from-file');
let raw;
if (fileIdx >= 0) raw = JSON.parse(readFileSync(args[fileIdx + 1], 'utf8'));
else if (process.env.NOTION_TOKEN) raw = await fetchAll(process.env.NOTION_TOKEN);
else {
  console.error('Set NOTION_TOKEN (an internal integration that the database is shared with) or pass --from-file rows.json');
  process.exit(1);
}
const content = JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'sampleContent.json'), 'utf8'));
const scenes = Object.fromEntries(content.story.map((s) => [s.id, s]));
const { graph, skipped } = buildGraph(flattenAny(raw), { sample, scenes, source: DB_URL, syncedAt: new Date().toISOString() });
const report = validateGraph(graph, { knownTags: knownTags() });
console.log(formatReport(report, skipped));
if (graph.nodes.length) {
  mkdirSync(OUTLINE_DIR, { recursive: true });
  writeFileSync(join(OUTLINE_DIR, 'branches.txt'), outlineText(graph));
  writeFileSync(join(OUTLINE_DIR, 'branches.mmd'), outlineMermaid(graph));
  console.log('Outline written to story-outline/branches.txt and story-outline/branches.mmd');
}
if (report.errors.length) {
  console.error(`Not writing src/data/storyBranches.json: ${report.errors.length} problem(s) to fix in Notion first.`);
  process.exit(1);
}
if (!checkOnly) {
  writeFileSync(OUT, JSON.stringify(graph, null, 2) + '\n');
  console.log(`Wrote ${graph.nodes.length} nodes (${graph.mode} mode) to src/data/storyBranches.json`);
}
