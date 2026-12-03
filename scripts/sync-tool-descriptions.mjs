#!/usr/bin/env node
// Pulls descriptions for the imported Inner OS tools into src/data/toolDescriptions.json.
// The app is static, so this file is what GitHub Pages ships. No Notion token in the repo.
//
//   node scripts/sync-tool-descriptions.mjs --from-file scripts/fixtures/toolbox-pages.json
//     (rows saved from the Notion connector: id, hook, outline, content)
//
// After you edit a tool page in Notion, ask Quest Builder to re-fetch the pages and rerun this,
// then npm test && npm run build, commit src/data/toolDescriptions.json, and push to main.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildDescriptions, buildFile } from './tool-descriptions-lib.mjs';

const DB_URL = 'https://app.notion.com/p/1b9351023fa280679afde4fe2c9bcba3';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'toolDescriptions.json');

const args = process.argv.slice(2);
const fileIdx = args.indexOf('--from-file');
if (fileIdx < 0 || !args[fileIdx + 1]) {
  console.error('Usage: node scripts/sync-tool-descriptions.mjs --from-file scripts/fixtures/toolbox-pages.json');
  console.error('A live Notion token path is not wired up yet; use the connector and --from-file.');
  process.exit(1);
}
const raw = JSON.parse(readFileSync(args[fileIdx + 1], 'utf8'));
const rows = Array.isArray(raw) ? raw : raw.results ?? raw.pages ?? [];
const descriptions = buildDescriptions(rows);
const filled = Object.entries(descriptions).filter(([, t]) => t);
const empty = Object.entries(descriptions).filter(([, t]) => !t);
writeFileSync(OUT, JSON.stringify(buildFile(descriptions, DB_URL, new Date().toISOString()), null, 2) + '\n');
console.log(`Wrote ${Object.keys(descriptions).length} tools to src/data/toolDescriptions.json`);
console.log(`  with a description: ${filled.length}`);
console.log(`  empty: ${empty.length}${empty.length ? ' (' + empty.map(([id]) => id).join(', ') + ')' : ''}`);
