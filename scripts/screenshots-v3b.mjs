// Round 3b screenshots at 390x844. Needs: npm run build.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-v3b';
const PORT = 4175;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
await ctx.route(/supabase\.co/, (r) => r.abort());
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
const settle = (ms = 400) => page.waitForTimeout(ms);
const NOON = new Date('2026-12-03T12:00:00');
const NIGHTISH = new Date('2026-12-03T20:00:00'); // 20:00: day under 08-22, night under 6-18
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });

try {
  await page.clock.setFixedTime(NOON);
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.onboarding');
  check((await page.getByRole('button', { name: 'Back' }).count()) === 0, 'no Back on the first setup step');
  await page.getByRole('button', { name: 'Next' }).click();
  await settle();
  check((await page.getByRole('button', { name: 'Back' }).count()) === 1, 'Back appears after the first step');
  check((await page.getByRole('button', { name: 'We can do that later' }).count()) === 1, 'later is still there');
  await page.getByRole('button', { name: 'Next' }).click();
  await settle();
  await shot('01-setup-back');
  check((await page.locator('h2', { hasText: 'When does your day end?' }).count()) === 1, 'on the day-end step');
  await page.getByRole('button', { name: 'Back' }).click();
  await settle();
  check((await page.locator('h2', { hasText: 'When does your day start?' }).count()) === 1, 'Back returns to the previous step');
  await page.getByRole('button', { name: 'We can do that later' }).click();
  await settle();
  check((await page.locator('.onboarding').count()) === 0, 'later still skips');

  // Me: My day near the top + Redo setup
  await page.evaluate((p) => localStorage.setItem('stardust-quest-notify-v1', p), PREFS);
  await page.goto('about:blank');
  await page.goto(URL);
  await page.waitForSelector('.path');
  await page.locator('.tabbar button', { hasText: 'Me' }).click();
  await settle();
  const meTop = await page.locator('.screen').evaluate((e) => e.scrollTop);
  check(meTop === 0, 'Me starts at the top');
  const myDay = await page.locator('h2', { hasText: 'My day' }).boundingBox();
  const level = await page.locator('h2', { hasText: /Level/ }).boundingBox();
  const redo = await page.getByRole('button', { name: 'Redo setup' }).boundingBox();
  check(myDay && myDay.y < 120, `My day is near the top (y=${Math.round(myDay?.y ?? -1)})`);
  check(level && myDay.y < level.y, 'My day sits above the level card');
  check(redo && redo.y < 420, 'Redo setup is visible without scrolling far');
  await shot('02-me-my-day');

  // Redo setup reruns onboarding with Back
  await page.getByRole('button', { name: 'Redo setup' }).click();
  await settle();
  check((await page.locator('.onboarding').count()) === 1, 'Redo setup opens onboarding again');
  await page.getByRole('button', { name: 'Next' }).click();
  await settle();
  check((await page.getByRole('button', { name: 'Back' }).count()) === 1, 'Back still there when redoing setup');
  await shot('03-redo-setup');
  await page.getByRole('button', { name: 'We can do that later' }).click();
  await settle();

  // Auto follows her day (20:00 is night on the 6-18 fallback, day on 08-22)
  await page.clock.setFixedTime(NIGHTISH);
  await page.evaluate((p) => localStorage.setItem('stardust-quest-notify-v1', p), PREFS);
  await page.goto('about:blank');
  await page.goto(URL);
  await page.waitForSelector('.path');
  const themeAt20 = await page.evaluate(() => document.documentElement.dataset.theme);
  check(themeAt20 === 'day', `20:00 with day 08-22 is day (got ${themeAt20})`);
  // fallback 6-18: clear day window
  await page.evaluate(() => localStorage.setItem('stardust-quest-notify-v1', JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: null, dayEnd: null, onboarded: true })));
  await page.reload();
  await page.waitForSelector('.path');
  const themeFallback = await page.evaluate(() => document.documentElement.dataset.theme);
  check(themeFallback === 'night', `20:00 with no day set is night (got ${themeFallback})`);

  check(errors.length === 0, 'no page errors ' + errors.join('|'));
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch {}
}
