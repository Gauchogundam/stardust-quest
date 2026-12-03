// Round 3 screenshots at 390x844 (phone), plus layout checks. Needs: npm run build. Supabase calls are blocked.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-v3';
const PORT = 4174;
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
const settle = (ms = 500) => page.waitForTimeout(ms);
const NIGHT = new Date('2026-12-03T22:00:00');
const NOON = new Date('2026-12-03T12:00:00');
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });

async function fresh(time, onboarded = true) {
  await page.clock.setFixedTime(time);
  await page.goto(URL);
  await page.evaluate((p) => { localStorage.clear(); if (p) localStorage.setItem('stardust-quest-notify-v1', p); }, onboarded ? PREFS : null);
  await page.goto('about:blank');
  await page.goto(URL);
  await page.waitForSelector(onboarded ? '.path' : '.onboarding');
  await settle();
}
const overlap = async () => page.evaluate(() => {
  const r = (e) => e.getBoundingClientRect();
  const L = r(document.querySelector('.side-meter.left')), R = r(document.querySelector('.side-meter.right'));
  const items = [...document.querySelectorAll('.path-item .node, .path-item .card, .path-item .bell')].map(r);
  const hit = items.some((b) => !(b.right <= L.right + 0.5 || b.left >= L.left) && b.left < L.right && b.right > L.left || (b.right > R.left && b.left < R.right));
  const maxRight = Math.max(...items.map((b) => b.right)), minLeft = Math.min(...items.map((b) => b.left));
  return { hit, leftBar: L.right, rightBar: R.left, minLeft, maxRight, scrollW: document.documentElement.scrollWidth };
});

try {
  // ---- Today, day ----
  await fresh(NOON);
  const h1 = await page.locator('.today-top h1').boundingBox();
  check(Math.abs(h1.x + h1.width / 2 - 195) < 3, 'title is centred');
  check((await page.locator('text=/of 7 steps done/').count()) === 0, "no '0 of 7 steps done' line");
  check((await page.locator('.status, .mini-stardust, .wand-top').count()) === 0, 'old horizontal meters are gone');
  const med = await page.locator('.path-item').first().boundingBox();
  check(med.y < 120, `Meditate card sits right under the header (y=${Math.round(med.y)})`);
  const o = await overlap();
  check(!o.hit && o.minLeft > o.leftBar && o.maxRight < o.rightBar && o.scrollW <= 390, `bars do not cover cards or bells ${JSON.stringify(o)}`);
  // tick Meditate off (mark as done) -> energy fills, then charge the wand halfway
  await page.getByRole('button', { name: /Mark as done: Meditate/ }).click();
  await settle();
  check((await page.locator('.path-item.done').count()) === 1, 'tick on the card marks Meditate done');
  await page.locator('.tabbar button', { hasText: 'Me' }).click();
  await page.getByText('Fast timers (tester)').click();
  await page.locator('.tabbar button', { hasText: 'Today' }).click();
  await page.locator('.step-main', { hasText: 'Momentum' }).click();
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByRole('button', { name: /Start charging/ }).click();
  await page.waitForTimeout(1600);
  await page.getByRole('button', { name: /Pause/ }).click();
  await shot('04-momentum-track-list');
  // play a track and check audio element
  await page.getByRole('button', { name: /Play: Carefree/ }).click();
  await settle(700);
  check((await page.locator('audio').getAttribute('data-playing')) === 'carefree', 'Play starts the chosen track');
  await page.getByRole('button', { name: /Pause: Carefree/ }).click();
  check((await page.locator('audio').getAttribute('data-playing')) === '', 'Pause stops it');
  check((await page.locator('input[placeholder*="YouTube"], iframe').count()) === 0, 'no paste-a-link box and no embeds');
  await page.locator('.sheet .back').click();
  await settle();
  await shot('01-today-day');
  // popups
  await page.locator('.side-meter.right').click();
  await settle(300);
  await shot('03-wand-popup');
  check((await page.locator('.popup').count()) === 1, 'tapping the wand bar opens a popup');
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.locator('.side-meter.left').click();
  check((await page.locator('.popup', { hasText: 'Energy' }).count()) === 1, 'tapping the energy bar opens a popup');
  await page.getByRole('button', { name: 'Got it' }).click();

  // ---- Today, night ----
  await fresh(NIGHT);
  await page.getByRole('button', { name: /Mark as done: Meditate/ }).click();
  await settle();
  check((await page.evaluate(() => document.documentElement.dataset.theme)) === 'night', 'night theme at 22:00');
  const o2 = await overlap();
  check(!o2.hit && o2.scrollW <= 390, 'night: bars clear of cards');
  await shot('02-today-night');

  // ---- Mark as done on a step page, version switch ----
  await fresh(NOON);
  await page.locator('.step-main', { hasText: 'Meditate' }).click();
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByRole('radio', { name: /Long/ }).click();
  check((await page.getByRole('button', { name: 'Begin' }).count()) === 1, 'after Begin, switching version returns to Begin');
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.locator('.sheet-body').evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await settle(300);
  await shot('06-mark-as-done');
  await page.locator('.sheet').getByRole('button', { name: /Mark as done/ }).click();
  await settle();
  check((await page.locator('.success').count()) === 1, 'Mark as done on the step page completes it');
  await page.locator('.sheet .back').click();

  // ---- Onboarding ----
  await fresh(NOON, false);
  await shot('05-onboarding-start-time');   // welcome
  await page.getByRole('button', { name: 'Next' }).click();
  await settle(300);
  check((await page.locator('input[type=time]').inputValue()) === '08:00', "day start defaults to 08:00");
  await shot('05b-onboarding-day-start');
  await page.getByRole('button', { name: 'Next' }).click();
  check((await page.locator('input[type=time]').inputValue()) === '22:00', 'day end defaults to 22:00');
  await page.getByText('We can do that later').click();
  await settle(300);
  check((await page.locator('.onboarding').count()) === 0, 'skippable');
  await page.reload();
  await page.waitForSelector('.path');
  check((await page.locator('.onboarding').count()) === 0, 'does not come back after skipping');
  check(errors.length === 0, 'no page errors ' + errors.join('|'));
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch {}
}
