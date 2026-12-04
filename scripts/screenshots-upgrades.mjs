// Screens for the 4 okayed upgrades. Usage: npm run build && node scripts/screenshots-upgrades.mjs <1|2|3|4>
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const ITEM = process.argv[2] || '1';
const OUT = process.env.OUT_DIR || '../screenshots-upgrades';
const PORT = 4182;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });

async function open(label, when, { reducedMotion = 'no-preference', save } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion });
  await ctx.route(/supabase\.co/, (r) => r.abort());
  await ctx.addInitScript(([p, sv]) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('stardust-quest-notify-v1', p);
      localStorage.setItem('stardust-quest-notify-banner', '1');
      if (sv) localStorage.setItem('stardust-quest:v1', sv);
      sessionStorage.setItem('seeded', '1');
    }
    // Record what the feedback layer does, so the run can prove sound and buzz fired.
    window.__fx = { vibrate: [], notes: 0 };
    try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p2) => { window.__fx.vibrate.push(p2); return true; } }); } catch {}
    const AC = window.AudioContext;
    if (AC) {
      const orig = AC.prototype.createOscillator;
      AC.prototype.createOscillator = function () { window.__fx.notes++; return orig.call(this); };
    }
  }, [PREFS, save ? JSON.stringify(save) : '']);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.clock.install({ time: new Date(when) });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  await page.waitForTimeout(300);
  const shot = (n) => page.screenshot({ path: `${OUT}/${ITEM}-${label}-${n}.png` });
  return { ctx, page, shot };
}

const settle = (page, ms = 350) => page.waitForTimeout(ms);
const fx = (page) => page.evaluate(() => window.__fx);

async function item1(label, when) {
  const { ctx, page, shot } = await open(label, when);
  await page.locator('.step-main', { hasText: 'Elixir' }).click();
  await settle(page);
  await page.getByRole('button', { name: /Mark as done/ }).first().click();
  await page.waitForSelector('.sparkle');
  await page.clock.runFor(250);
  await page.waitForTimeout(250);
  check((await page.locator('.sparkle').count()) > 0, `${label}: sparkles show after finishing a step`);
  check((await page.locator('html[data-burst]').count()) === 1, `${label}: bars burst`);
  const f = await fx(page);
  check(f.notes > 0, `${label}: chime synthesized (${f.notes} oscillators)`);
  check(JSON.stringify(f.vibrate) === '[[30]]', `${label}: buzz ${JSON.stringify(f.vibrate)}`);
  await shot('01-step-done-sparkles');
  await page.clock.runFor(15000);
  await page.goBack();
  await settle(page);
  await page.locator('.tabbar button', { hasText: 'Me' }).click();
  await settle(page);
  const mute = page.getByLabel(/Mute sound and buzz/);
  await mute.check();
  await mute.scrollIntoViewIfNeeded();
  await settle(page);
  await shot('02-me-mute');
  // Muted: finishing another step makes no sound or buzz, and mute is saved.
  await page.reload();
  await page.waitForSelector('.tabbar');
  await page.locator('.tabbar button', { hasText: 'Me' }).click();
  check(await page.getByLabel(/Mute sound and buzz/).isChecked(), `${label}: mute is saved after reload`);
  await page.locator('.tabbar button', { hasText: 'Today' }).click();
  await page.locator('.step-main', { hasText: 'Movement' }).click();
  await settle(page);
  const before = await fx(page);
  await page.getByRole('button', { name: /Mark as done/ }).first().click();
  await settle(page);
  const after = await fx(page);
  check(after.notes === before.notes && after.vibrate.length === before.vibrate.length, `${label}: muted = no chime, no buzz`);
  await ctx.close();
  // Reduced motion: no sparkles at all.
  const r = await open(label, when, { reducedMotion: 'reduce' });
  await r.page.locator('.step-main', { hasText: 'Elixir' }).click();
  await settle(r.page);
  await r.page.getByRole('button', { name: /Mark as done/ }).first().click();
  await settle(r.page);
  check((await r.page.locator('.sparkle').count()) === 0, `${label}: reduced motion = no sparkles`);
  await r.ctx.close();
}

const items = { 1: item1 };

try {
  const fn = items[ITEM];
  await fn('day', '2026-12-03T12:00:00');
  await fn('night', '2026-12-03T23:00:00');
} finally {
  try { process.kill(-server.pid); } catch {}
  await browser.close();
}
check(errors.length === 0, `no page errors ${errors.join(' | ')}`);
