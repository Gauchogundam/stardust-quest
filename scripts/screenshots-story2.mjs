// Day and night shots: story popup after a step, Today scene card, Me with level on top.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-story2';
const PORT = 4188;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });

async function open(theme) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.route(/supabase\.co/, (r) => r.abort());
  await ctx.addInitScript((p) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('stardust-quest-notify-v1', p);
      localStorage.setItem('stardust-quest-notify-banner', '1');
      sessionStorage.setItem('seeded', '1');
    }
  }, PREFS);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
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
  await page.waitForTimeout(300);
  const shot = (n) => page.screenshot({ path: `${OUT}/${theme}-${n}.png` });
  return { ctx, page, shot };
}

async function run(theme) {
  const { ctx, page, shot } = await open(theme);
  // Finish a step so the next story line pops up after the chime/sparkles delay.
  await page.locator('.step-main', { hasText: 'Elixir' }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /Mark as done/ }).first().click();
  await page.clock.runFor(700);
  await page.waitForTimeout(200);
  const popup = page.locator('.story-popup');
  await popup.waitFor({ state: 'visible', timeout: 5000 });
  check(await popup.isVisible(), `${theme}: story popup is visible after finishing a step`);
  check((await popup.locator('.silhouette').count()) === 1, `${theme}: popup shows the character silhouette`);
  check((await popup.getByText('Dot').count()) > 0, `${theme}: popup shows the character name`);
  check((await popup.getByText(/jukebox at the rink/i).count()) > 0, `${theme}: first line of a new scene shows the scene title`);
  check((await popup.getByText(/roller skates/i).count()) > 0, `${theme}: popup shows the next story line`);
  check((await popup.getByText(/Sample/i).count()) > 0, `${theme}: popup keeps the Sample mark`);
  await shot('01-story-popup');

  await popup.getByRole('button').click();
  await page.waitForTimeout(200);
  check((await page.locator('.story-popup').count()) === 0, `${theme}: story popup is dismissable`);

  // Back to Today and show the scene card with the line just read.
  await page.goBack();
  await page.waitForTimeout(300);
  const card = page.locator('.visit-card');
  check(await card.isVisible(), `${theme}: Today scene card is visible`);
  check((await card.getByText('Dot is here').count()) > 0, `${theme}: Today card shows the visiting character`);
  check((await card.getByText(/roller skates/i).count()) > 0, `${theme}: Today card shows the line read so far`);
  await shot('02-today-scene-card');

  await card.click();
  await page.waitForTimeout(300);
  const sheet = page.locator('.visit-sheet');
  check(await sheet.isVisible(), `${theme}: scene sheet opens from the card`);
  check((await sheet.locator('.scene-line').count()) >= 1, `${theme}: scene sheet lists the lines read so far`);
  await shot('03-today-scene-sheet');
  await page.goBack();
  await page.waitForTimeout(200);

  await page.locator('.tabbar button', { hasText: 'Me' }).click();
  await page.waitForTimeout(300);
  const firstCard = page.locator('.screen > .card, .screen > section').first();
  const firstHeading = (await firstCard.locator('h2').first().textContent()) || '';
  check(/level\s*1/i.test(firstHeading) || (await page.locator('[data-me="level"]').count()) === 1, `${theme}: Me starts with the level card (heading="${firstHeading.trim()}")`);
  const meTop = await page.evaluate(() => {
    const level = document.querySelector('[data-me="level"]');
    const persona = [...document.querySelectorAll('h2, h1')].find((el) => /persona/i.test(el.textContent || ''));
    const myDay = [...document.querySelectorAll('h2, h1, strong')].find((el) => /my day/i.test(el.textContent || ''));
    if (!level) return { ok: false, reason: 'no level card' };
    const lt = level.getBoundingClientRect().top;
    const pt = persona ? persona.getBoundingClientRect().top : 9999;
    const dt = myDay ? myDay.getBoundingClientRect().top : 9999;
    return { ok: lt < pt && lt < dt, lt, pt, dt };
  });
  check(meTop.ok, `${theme}: level card is above My day and persona (level top=${meTop.lt}, persona=${meTop.pt}, myDay=${meTop.dt})`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('04-me-level-top');

  await ctx.close();
}

try {
  await run('day');
  await run('night');
  if (errors.length) {
    console.log('PAGE ERRORS', errors);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch {}
}
