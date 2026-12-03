// Round 3d: Undo + browser Back. Needs: npm run build.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-v3d';
const PORT = 4177;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const settle = (pg, ms = 400) => pg.waitForTimeout(ms);
const NOON = new Date('2026-12-03T12:00:00');
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });

const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
await ctx.route(/supabase\.co/, (r) => r.abort());
await ctx.addInitScript((p) => { localStorage.setItem('stardust-quest-notify-v1', p); }, PREFS);
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });

try {
  await page.clock.setFixedTime(NOON);
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.path');
  await page.waitForSelector('.onboarding', { state: 'detached' });
  await settle(page);

  // ---- Undo: mark Short done by mistake, undo, pick Long ----
  await page.locator('.step-main', { hasText: 'Meditate' }).click();
  await settle(page);
  await page.getByRole('button', { name: 'Begin' }).click();
  await settle(page);
  await page.locator('.sheet').evaluate((e) => e.querySelector('.sheet-body')?.scrollTo(0, e.scrollHeight));
  // "Mark as done" is the outside-the-app button (Finish step is for checklists)
  await page.locator('.sheet').getByRole('button', { name: /Mark as done/ }).click();
  await settle(page);
  check((await page.locator('.toast').count()) === 1, 'toast appears after marking done');
  check((await page.locator('.toast').getByRole('button', { name: 'Undo' }).count()) === 1, 'toast has an Undo button');
  check((await page.locator('.success').getByRole('button', { name: 'Undo' }).count()) === 1, 'Undo is on the step page');
  await shot('01-undo-toast');
  await page.locator('.success').getByRole('button', { name: 'Undo' }).click();
  await settle(page);
  check((await page.getByRole('button', { name: 'Begin' }).count()) === 1, 'Undo returns to Begin');
  check((await page.locator('.toast').count()) === 0, 'toast is gone after Undo on the page');
  await page.getByRole('radio', { name: /Long/ }).click();
  await settle(page);
  await page.getByRole('button', { name: 'Begin' }).click();
  await settle(page);
  check((await page.locator('.ring-text').textContent())?.includes('15:00') || (await page.locator('.ring-text').textContent())?.includes('15:'), 'Long is 15 minutes');
  await page.locator('.sheet').evaluate((e) => e.querySelector('.sheet-body')?.scrollTo(0, e.scrollHeight));
  await page.locator('.sheet').getByRole('button', { name: /Mark as done/ }).click();
  await settle(page);
  await shot('02-after-undo-long');
  check((await page.locator('.success').count()) === 1, 'Long version marked done after undo');

  // ---- Browser Back from a step page goes to Today ----
  await page.goBack();
  await settle(page);
  check((await page.locator('.sheet').count()) === 0, 'page.goBack() closes the step sheet');
  check((await page.locator('.path').count()) === 1, 'page.goBack() returns to Today');
  check((await page.locator('.path-item.done').count()) === 1, 'Meditate stays done after Back');

  // ---- Browser Back closes a meter popup ----
  await page.locator('.side-meter.left').click();
  await settle(page);
  check((await page.locator('.popup').count()) === 1, 'energy popup opened');
  await shot('03-today-after-undo');
  await page.goBack();
  await settle(page);
  check((await page.locator('.popup').count()) === 0, 'page.goBack() closes the popup');
  check((await page.locator('.path').count()) === 1, 'still on Today after closing the popup');

  // ---- In-app Back uses history: open step, in-app Back, then a leftover history entry is gone ----
  await page.locator('.step-main', { hasText: 'Momentum' }).click();
  await settle(page);
  await page.locator('.sheet .back').click();
  await settle(page);
  check((await page.locator('.sheet').count()) === 0, 'in-app Back closes the step sheet');
  // Opening a popup and using its close should also be history.back()
  await page.locator('.side-meter.right').click();
  await settle(page);
  await page.getByRole('button', { name: 'Got it' }).click();
  await settle(page);
  check((await page.locator('.popup').count()) === 0, 'popup Got it uses history.back()');

  // ---- Tab history: Me then Back returns to Today ----
  await page.locator('.tabbar button', { hasText: 'Me' }).click();
  await settle(page);
  check((await page.locator('h1', { hasText: 'Me' }).count()) === 1, 'on Me');
  await page.goBack();
  await settle(page);
  check((await page.locator('.path').count()) === 1, 'page.goBack() from Me returns to Today');

  check(errors.length === 0, 'no page errors ' + errors.join('|'));
} finally {
  await page.close();
  await ctx.close();
}

// ---- Onboarding steps + browser Back (fresh visitor) ----
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
await ctx2.route(/supabase\.co/, (r) => r.abort());
const page2 = await ctx2.newPage();
try {
  await page2.clock.setFixedTime(NOON);
  await page2.goto(URL, { waitUntil: 'networkidle' });
  await page2.waitForSelector('.onboarding');
  await settle(page2);
  await page2.getByRole('button', { name: 'Next' }).click();
  await settle(page2);
  check((await page2.locator('h2', { hasText: 'When does your day start?' }).count()) === 1, 'onboarding moved to day start');
  await page2.goBack();
  await settle(page2);
  check((await page2.locator('h1', { hasText: 'Welcome' }).count()) === 1, 'page.goBack() on setup goes back a step');
  await page2.screenshot({ path: `${OUT}/04-onboard-after-back.png` });
} finally {
  await page2.close();
  await ctx2.close();
  await browser.close();
  try { process.kill(-server.pid); } catch {}
}
