// Tool detail: collapsed "About this tool" toggle, day and night. Needs: npm run build.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-tooldesc';
const PORT = 4181;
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
  await ctx.addInitScript((p) => {
    localStorage.setItem('stardust-quest-notify-v1', p);
    localStorage.setItem('stardust-quest-notify-banner', '1');
  }, PREFS);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  const settle = (ms = 350) => page.waitForTimeout(ms);
  const shot = (n) => page.screenshot({ path: `${OUT}/${label}-${n}.png` });
  await page.clock.setFixedTime(new Date(when));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.path, .tabbar');
  await settle();
  check((await page.locator('html').getAttribute('data-theme')) === label, `${label}: theme is ${label}`);

  await page.locator('.tabbar button', { hasText: 'Toolbox' }).click();
  await settle();
  await page.getByRole('button', { name: 'Prime the pump', exact: true }).click();
  await page.waitForSelector('.about-tool');
  await settle();

  const about = page.locator('details.about-tool');
  check((await about.count()) === 1, `${label}: About this tool toggle is on the tool page`);
  check((await about.getAttribute('open')) === null, `${label}: toggle starts collapsed`);
  check((await page.getByText('PLACEHOLDER').count()) === 0, `${label}: no PLACEHOLDER filler`);
  check(!(await about.locator('.about-body').isVisible()), `${label}: body hidden while collapsed`);
  await shot('01-about-closed');

  await about.locator('summary').click();
  await settle();
  check((await about.getAttribute('open')) !== null, `${label}: toggle opens`);
  const phrase = about.getByText('Sometimes it takes a bit of water to prime the pump').first();
  check(await phrase.isVisible(), `${label}: her prime-the-pump wording is visible`);
  await about.locator('summary').scrollIntoViewIfNeeded();
  await settle();
  await shot('02-about-open');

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
