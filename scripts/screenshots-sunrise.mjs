// Phone-size checks and mid-animation shots of the morning sunrise scene (first open of a new day).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-sunrise';
const PORT = 4191;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });
const LINE = 'A new day. Your quests are waiting.';
const KEY = 'stardust-quest:v1';

async function open(name, { reducedMotion = 'no-preference', night = false, time = '2026-12-06T09:10:00' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion });
  await ctx.route(/supabase\.co/, (r) => r.abort());
  await ctx.addInitScript(([p, night]) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('stardust-quest-notify-v1', p);
      localStorage.setItem('stardust-quest-notify-banner', '1');
      if (night) localStorage.setItem('sq-night', '1');
      sessionStorage.setItem('seeded', '1');
    }
  }, [PREFS, night]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
  await page.clock.install({ time: new Date(time) });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  return { ctx, page };
}

async function pauseAt(page, ms) {
  await page.evaluate((t) => {
    document.querySelectorAll('.sunrise, .sunrise *').forEach((el) => el.getAnimations().forEach((a) => { try { a.currentTime = t; a.pause(); } catch {} }));
  }, ms);
  await page.waitForTimeout(80);
}
async function resume(page) {
  await page.evaluate(() => document.getAnimations().forEach((a) => { try { a.play(); } catch {} }));
}
const sunrise = (page) => page.locator('.sunrise');

// ---- Day theme: first open of the day ----
{
  const { ctx, page } = await open('day');
  check(await sunrise(page).isVisible(), 'sunrise plays on the first open of the day');
  check((await page.locator('.sr-line').textContent()) === LINE, 'shows the sample morning line');
  check(await page.locator('.sunrise .sample-tag, .sunrise [class*="sample"]').count() > 0, 'line carries a Sample tag');
  check(await page.getByRole('button', { name: 'Tap to skip' }).isVisible(), 'Tap to skip button is there');
  const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}').sunriseOn, KEY);
  check(saved === '2026-12-06', `today is saved as seen right away (${saved})`);
  await pauseAt(page, 1800);
  await page.screenshot({ path: `${OUT}/day-01-sunrise-1.8s.png` });
  await pauseAt(page, 4000);
  await page.screenshot({ path: `${OUT}/day-02-sunrise-4.0s.png` });
  await resume(page);
  await page.waitForTimeout(100);
  await page.mouse.click(195, 600);
  check(await page.locator('.sunrise.leaving').count() === 1, 'a tap anywhere starts the fade out');
  await page.clock.runFor(750);
  await page.waitForTimeout(150);
  check(await sunrise(page).count() === 0, 'scene is gone after the tap');
  const visit = page.locator('.visit-sheet');
  check(await visit.isVisible(), 'flows straight into the morning character visit');
  await page.screenshot({ path: `${OUT}/day-03-after-visit.png` });
  await page.goBack();
  await page.waitForTimeout(150);
  const nav = await page.locator('.tabbar').boundingBox();
  check(nav && Math.abs(nav.y + nav.height - 844) <= 1, `bottom nav still sits on the bottom edge (${nav && nav.y + nav.height})`);

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  await page.waitForTimeout(200);
  check(await sunrise(page).count() === 0, 'a reload the same day does not replay it');

  await page.locator('.tabbar button', { hasText: 'Me' }).click();
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Start a new day (tester)' }).click();
  await page.waitForTimeout(250);
  check(await sunrise(page).count() === 0, "the tester's new day does not replay it");

  await page.getByRole('button', { name: 'Replay morning scene (tester)' }).click();
  await page.waitForTimeout(100);
  check(await sunrise(page).isVisible(), 'the labelled tester button on Me replays it');
  await page.clock.runFor(6200);
  await page.waitForTimeout(150);
  check(await sunrise(page).isVisible() && await page.locator('.sunrise.leaving').count() === 0, 'still showing the line at 6.2 seconds');
  await page.clock.runFor(900);
  await page.waitForTimeout(200);
  check(await sunrise(page).count() === 0, 'it ends on its own after about 7 seconds');
  check(await page.locator('.visit-sheet').count() === 0, 'a tester replay does not reopen the visit');

  // Next real day: plays again.
  await page.clock.setSystemTime(new Date('2026-12-07T09:05:00'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  check(await sunrise(page).isVisible(), 'plays again on the next local day');
  await page.clock.runFor(7100);
  await page.waitForTimeout(200);
  check(await sunrise(page).count() === 0, 'ends on its own on day two too');
  await ctx.close();
}

// ---- Before the day start time: plays, then just Today (the character knocks later) ----
{
  const { ctx, page } = await open('early', { time: '2026-12-06T06:30:00' });
  check(await sunrise(page).isVisible(), 'plays before the day start time too');
  await page.getByRole('button', { name: 'Tap to skip' }).click();
  await page.clock.runFor(750);
  await page.waitForTimeout(150);
  check(await page.locator('.visit-sheet').count() === 0, 'before the knock time it hands over to Today, not the visit');
  await ctx.close();
}

// ---- Night theme forced on, with sound muted ----
{
  const { ctx, page } = await open('night');
  await page.clock.runFor(7100);
  await page.waitForTimeout(150);
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k));
    s.settings = { ...s.settings, themeOverride: 'night', feedbackMuted: true };
    delete s.sunriseOn;
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  check(await sunrise(page).isVisible(), 'night look: scene still plays (muted, no chime)');
  await pauseAt(page, 2700);
  await page.screenshot({ path: `${OUT}/night-01-sunrise-2.7s.png` });
  await resume(page);
  await page.getByRole('button', { name: 'Tap to skip' }).click();
  await page.clock.runFor(750);
  await page.waitForTimeout(150);
  await page.goBack();
  await page.waitForTimeout(150);
  check((await page.evaluate(() => document.documentElement.dataset.theme)) === 'night', 'night theme is intact after the scene');
  const nav = await page.locator('.tabbar').boundingBox();
  check(nav && Math.abs(nav.y + nav.height - 844) <= 1, 'bottom nav intact in the night look');
  await ctx.close();
}

// ---- Reduced motion: a simple fade, nothing moves ----
{
  const { ctx, page } = await open('reduced', { reducedMotion: 'reduce' });
  check(await sunrise(page).isVisible(), 'reduced motion: scene shows');
  const moving = await page.evaluate(() => ['.sr-sun-wrap', '.sr-star', '.sr-night', '.sr-glow'].map((q) => getComputedStyle(document.querySelector(q)).animationName));
  check(moving.every((n) => n === 'none'), `reduced motion: sun, stars, sky and glow do not animate (${moving.join(',')})`);
  const fade = await page.evaluate(() => getComputedStyle(document.querySelector('.sunrise')).animationName);
  check(fade === 'sr-fade-in', `reduced motion: the scene simply fades in (${fade})`);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/reduced-01-fade.png` });
  await page.clock.runFor(3600);
  await page.waitForTimeout(200);
  check(await sunrise(page).count() === 0, 'reduced motion: gone after about 3.5 seconds');
  await ctx.close();
}

check(errors.length === 0, `no page errors ${errors.join(' | ')}`);
await browser.close();
process.kill(-server.pid);
