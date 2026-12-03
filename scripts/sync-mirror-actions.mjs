#!/usr/bin/env node
// Pulls the Notion database "Stardust Quest - Mirror Actions" into src/data/mirrorActions.json.
// No AI, no keys in the repo. Two ways to run it:
//   NOTION_TOKEN=secret_xxx node scripts/sync-mirror-actions.mjs          (reads Notion directly)
//   node scripts/sync-mirror-actions.mjs --from-file rows.json            (rows saved from Notion earlier, no token)
// Then: npm test && npm run build, commit src/data/mirrorActions.json and push to main.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildActions, buildFile, flattenAny } from './mirror-actions-lib.mjs';

const DATA_SOURCE_ID = '42b35102-3fa2-81b2-9bfc-000b1dbbadd4';
const DB_URL = 'https://app.notion.com/p/42b351023fa281968632ed71e0ec5f6a';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'mirrorActions.json');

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

const args = process.argv.slice(2);
const fileIdx = args.indexOf('--from-file');
let raw;
if (fileIdx >= 0) {
  raw = JSON.parse(readFileSync(args[fileIdx + 1], 'utf8'));
} else if (process.env.NOTION_TOKEN) {
  raw = await fetchAll(process.env.NOTION_TOKEN);
} else {
  console.error('Set NOTION_TOKEN (an internal integration that the database is shared with) or pass --from-file rows.json');
  process.exit(1);
}
const actions = buildActions(flattenAny(raw));
if (actions.length === 0) {
  console.error('No active actions found, not writing anything.');
  process.exit(1);
}
const stages = [...new Set(actions.map((a) => a.stage))].sort((a, b) => a - b);
writeFileSync(OUT, JSON.stringify(buildFile(actions, DB_URL, new Date().toISOString()), null, 2) + '\n');
console.log(`Wrote ${actions.length} actions across stages ${stages.join(', ')} to src/data/mirrorActions.json`);
for (const s of stages) console.log(`  stage ${s}: ${actions.filter((a) => a.stage === s).length}`);
