// Spell of the Day: one suggested tool, short swap list, tool detail. Needs: npm run build.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-spell';
const PORT = 4180;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });

async function run(label, when) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.route(/supabase\.co/, (r) => r.abort());
  await ctx.addInitScript((p) => { localStorage.setItem('stardust-quest-notify-v1', p); }, PREFS);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  const settle = (ms = 350) => page.waitForTimeout(ms);
  const shot = (n) => page.screenshot({ path: `${OUT}/${label}-${n}.png` });
  await page.clock.setFixedTime(new Date(when));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.path');
  await settle();

  // Persona so the suggestion can match a goal feeling
  await page.locator('.step-main', { hasText: 'Transformation' }).click();
  await settle();
  await page.getByRole('button', { name: 'Start building' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Nova');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Calm breath' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('.problem', { hasText: 'Overwhelm' }).first().click();
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Yes' }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await settle(700);
  await page.goBack();
  await settle();

  await page.locator('.step-main', { hasText: 'Spell of the Day' }).click();
  await settle();
  const pick = page.locator('.spell-pick');
  await pick.scrollIntoViewIfNeeded();
  await settle();
  check((await pick.count()) === 1, `${label}: exactly one suggested tool`);
  check((await page.getByRole('button', { name: 'Swap this out' }).count()) === 1, `${label}: Swap this out is on the page`);
  check((await page.getByText('Add / edit tools').count()) === 0, `${label}: no full-toolbox picker from here`);
  const suggested = (await pick.locator('.step-name').textContent())?.trim();
  console.log(`${label}: suggested`, suggested);
  await shot('01-single-suggestion');

  await page.getByRole('button', { name: 'Swap this out' }).click();
  await settle();
  check((await page.locator('.spell-swap').count()) === 1, `${label}: swap list opened`);
  const alts = page.locator('.spell-swap .tool-card');
  check((await alts.count()) === 5, `${label}: swap list has 5 tools (${await alts.count()})`);
  check((await page.locator('.spell-swap').getByText(suggested, { exact: true }).count()) === 0, `${label}: current suggestion is not in the swap list`);
  await shot('02-swap-list');

  // Back returns to the spell step
  await page.goBack();
  await settle();
  check((await page.locator('.spell-swap').count()) === 0 && (await pick.count()) === 1, `${label}: Back from the swap list returns to the suggestion`);

  // Tap the suggestion to open the tool page
  await pick.click();
  await settle();
  const toolSheet = page.locator('.sheet').filter({ has: page.getByRole('heading', { name: suggested, exact: true }) });
  check((await toolSheet.count()) >= 1, `${label}: tapping the suggestion opens the tool page (${suggested})`);
  check((await toolSheet.getByRole('button', { name: /Mark as done/ }).count()) === 1, `${label}: Mark as done is on the tool page`);
  await settle();
  await shot('03-tool-detail');

  await page.goBack();
  await settle();
  check((await pick.count()) === 1, `${label}: Back from the tool page returns to the suggestion`);

  // Use this from the swap list, and the suggestion changes
  await page.getByRole('button', { name: 'Swap this out' }).click();
  await settle();
  const firstAlt = (await alts.nth(0).locator('.step-name').textContent())?.trim();
  await alts.nth(0).getByRole('button', { name: 'Use this' }).click();
  await settle();
  check((await page.locator('.spell-swap').count()) === 0, `${label}: Use this closes the swap list`);
  const after = (await page.locator('.spell-pick .step-name').textContent())?.trim();
  check(after === firstAlt, `${label}: suggestion is now "${after}" (was "${suggested}")`);

  await ctx.close();
}

try {
  await run('day', '2026-12-03T12:00:00');
  await run('night', '2026-12-03T23:00:00');
} finally {
  try { process.kill(-server.pid); } catch {}
  await browser.close();
}
check(errors.length === 0, `no page errors ${errors.join(' | ')}`);
