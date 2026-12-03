// Round 3c: bell in the old check-mark slot on Today cards. Needs: npm run build.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-v3c';
const PORT = 4176;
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
const NIGHT = new Date('2026-12-03T22:00:00');
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });

await page.addInitScript((p) => { localStorage.setItem('stardust-quest-notify-v1', p); }, PREFS);
async function go(time) {
  await page.clock.setFixedTime(time);
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.path');
  await page.waitForSelector('.onboarding', { state: 'detached' });
  await settle();
}

try {
  await go(NOON);
  check((await page.locator('.tick').count()) === 0, 'no green tick buttons on Today');
  check((await page.locator('.today').getByRole('button', { name: /Mark as done/ }).count()) === 0, 'no Mark as done on the Today list');
  const bells = await page.locator('.today .step-card .bell').count();
  check(bells === 7, `bell is inside all 7 step cards (got ${bells})`);
  check((await page.locator('.today > .path-item > .bell, .today .path-item > button.bell').count()) === 0, 'bell is not sitting outside the card');
  const layout = await page.evaluate(() => {
    const card = document.querySelector('.step-card');
    const bell = card.querySelector('.bell');
    const main = card.querySelector('.step-main');
    const cr = card.getBoundingClientRect(), br = bell.getBoundingClientRect(), mr = main.getBoundingClientRect();
    return { bellInCard: br.left >= cr.left && br.right <= cr.right + 1, bellRightOfText: br.left >= mr.right - 2, gap: Math.round(br.left - mr.right) };
  });
  check(layout.bellInCard && layout.bellRightOfText, `bell sits in the old check slot on the right of the card ${JSON.stringify(layout)}`);
  await shot('01-today-day');

  await page.locator('.step-main', { hasText: 'Meditate' }).click();
  await settle();
  check((await page.locator('.sheet').getByRole('button', { name: /Mark as done/ }).count()) === 1, 'Mark as done remains on the step page');
  await page.locator('.sheet .back').click();
  await settle();

  await go(NIGHT);
  check((await page.evaluate(() => document.documentElement.dataset.theme)) === 'night', 'night theme');
  check((await page.locator('.tick').count()) === 0, 'no ticks at night either');
  check((await page.locator('.today .step-card .bell').count()) === 7, 'bells still inside cards at night');
  await shot('02-today-night');
  check(errors.length === 0, 'no page errors ' + errors.join('|'));
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch {}
}
