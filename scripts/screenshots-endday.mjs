// Day and night shots of the End my day night ritual, including a mid-animation frame.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-endday';
const PORT = 4189;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });
const LINE = 'Pick a star memory and hold that thought while you fall asleep.';

async function open(theme, { reducedMotion = 'no-preference' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion });
  await ctx.route(/supabase\.co/, (r) => r.abort());
  await ctx.addInitScript((p) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('stardust-quest-notify-v1', p);
      localStorage.setItem('stardust-quest-notify-banner', '1');
      sessionStorage.setItem('seeded', '1');
    }
  }, PREFS);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${theme}: ${e}`));
  await page.clock.install({ time: new Date('2026-12-03T10:30:00') });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  if (theme === 'night') {
    await page.evaluate(() => {
      const k = 'stardust-quest:v1';
      const raw = localStorage.getItem(k);
      if (!raw) return;
      const s = JSON.parse(raw);
      s.settings = { ...s.settings, themeOverride: 'night' };
      localStorage.setItem(k, JSON.stringify(s));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.tabbar');
  }
  await page.waitForTimeout(200);
  const shot = (n) => page.screenshot({ path: `${OUT}/${theme}-${n}.png` });
  return { ctx, page, shot };
}

async function pauseAt(page, ms) {
  await page.evaluate((t) => {
    document.getAnimations().forEach((a) => {
      try { a.currentTime = t; a.pause(); } catch {}
    });
  }, ms);
}

async function endTheDay(page) {
  await page.locator('.step-main', { hasText: 'Elixir' }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: /Mark as done/ }).first().click();
  await page.clock.runFor(700);
  await page.waitForTimeout(200);
  const popup = page.locator('.story-popup');
  if (await popup.count()) {
    await popup.waitFor({ state: 'visible' });
    await popup.getByRole('button').click();
    await page.waitForTimeout(200);
  }
  await page.goBack();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: /End my day/ }).first().click();
  await page.waitForTimeout(200);
  await page.getByRole('dialog', { name: 'End of day' }).getByRole('button', { name: /End my day/ }).click();
  await page.locator('.night-sky').waitFor({ state: 'visible', timeout: 5000 });
}

async function run(theme) {
  const { ctx, page, shot } = await open(theme);
  await endTheDay(page);
  const sky = page.locator('.night-sky');
  check(await sky.isVisible(), `${theme}: night sky is visible after confirming End my day`);
  check((await sky.getByText(LINE, { exact: true }).count()) === 1, `${theme}: exact bedtime line is on screen`);
  check((await sky.locator('.night-sky-star').count()) >= 24, `${theme}: starfield is present`);
  check((await sky.locator('.night-sky-fall').count()) === 1, `${theme}: a falling star is in the sky`);
  check((await sky.getByRole('button', { name: 'Continue' }).count()) === 1, `${theme}: Continue is available`);
  check((await sky.getByRole('button', { name: /close|back/i }).count()) >= 1, `${theme}: Back/Close is on the ritual`);

  await pauseAt(page, 2200);
  await shot('01-mid-animation');

  await pauseAt(page, 4500);
  await shot('02-settled');

  await sky.getByRole('button', { name: 'Continue' }).click();
  await page.waitForTimeout(300);
  check((await page.locator('.night-sky').count()) === 0, `${theme}: Continue leaves the ritual`);
  check((await page.getByText(/Tap the envelope to open it/i).count()) > 0, `${theme}: existing letter/chest flow is still next`);
  await shot('03-letter');

  await ctx.close();
}

async function reducedMotionCheck() {
  const { ctx, page, shot } = await open('day', { reducedMotion: 'reduce' });
  await endTheDay(page);
  const animating = await page.evaluate(() => {
    const sky = document.querySelector('.night-sky');
    return document.getAnimations().filter((a) => {
      if (a.playState !== 'running') return false;
      const el = a.effect && 'target' in a.effect ? a.effect.target : null;
      return !!(el && sky && sky.contains(el));
    }).length;
  });
  check(animating === 0, `reduced-motion: no running night-sky animations (${animating})`);
  const fallHidden = await page.locator('.night-sky-fall').evaluate((el) => getComputedStyle(el).opacity === '0' || getComputedStyle(el).visibility === 'hidden');
  check(fallHidden, 'reduced-motion: falling star is not shown mid-flight');
  const starsOn = await page.locator('.night-sky-star').evaluateAll((els) => els.every((el) => parseFloat(getComputedStyle(el).opacity) > 0.5));
  check(starsOn, 'reduced-motion: stars are statically visible');
  check((await page.getByText(LINE, { exact: true }).count()) === 1, 'reduced-motion: bedtime line is visible');
  await shot('04-reduced-motion');
  await ctx.close();
}

try {
  await run('day');
  await run('night');
  await reducedMotionCheck();
  if (errors.length) {
    console.log('PAGE ERRORS', errors);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch {}
}
