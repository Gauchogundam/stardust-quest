// Story tab: seeded progress across two days, then a tester "new day" must leave the story alone.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-storytab';
const PORT = 4189;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });

async function run(theme) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/supabase\.co/, (r) => r.abort());
  await ctx.addInitScript((p) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('stardust-quest-notify-v1', p);
      localStorage.setItem('stardust-quest-notify-banner', '1');
      localStorage.setItem('stardust-quest-geo-v1', JSON.stringify({ lat: 50.4, lon: -104.6, source: 'timezone', asked: true }));
      sessionStorage.setItem('seeded', '1');
    }
  }, PREFS);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.clock.install({ time: new Date('2026-12-05T10:30:00') });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  // Seed: 7 lines on Dec 3, 7 more on Dec 4 (into scene 2), an old save had no dates for the first 3.
  await page.evaluate((theme) => {
    const k = 'stardust-quest:v1';
    const s = JSON.parse(localStorage.getItem(k));
    const dates = [...Array(7).fill('2026-12-03'), ...Array(7).fill('2026-12-04')];
    dates[0] = dates[1] = dates[2] = '';
    s.story = { line: 14, seen: 14, endSeen: false, dates };
    s.day.storyAtStart = 14;
    s.settings = { ...s.settings, themeOverride: theme };
    localStorage.setItem(k, JSON.stringify(s));
  }, theme);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  check((await page.locator('.tabbar button').count()) === 5, `${theme}: bottom nav has 5 tabs`);
  await page.locator('.tabbar button', { hasText: 'Story' }).click();
  await page.waitForTimeout(300);
  const scenes = page.locator('.story-scene');
  check((await scenes.count()) === 2, `${theme}: two scenes listed`);
  check((await page.locator('.story-lines li').count()) === 14, `${theme}: 14 unlocked lines listed`);
  check((await scenes.first().getByText('Sample').count()) > 0, `${theme}: Sample badge on story text`);
  check((await page.getByText('Earlier').count()) === 3, `${theme}: lines with no saved date say Earlier`);
  check((await page.getByText(/more lines? in this scene/).count()) === 1, `${theme}: locked lines are a count only`);
  const nav = await page.locator('.tabbar').boundingBox();
  check(nav && Math.abs(nav.y + nav.height - 844) < 2, `${theme}: tab bar stays pinned to the bottom`);
  await page.screenshot({ path: `${OUT}/${theme}-story-tab.png` });

  // Tester new day must not touch the story.
  await page.locator('.tabbar button', { hasText: 'Me' }).click();
  await page.getByRole('button', { name: 'Start a new day (tester)' }).click();
  check((await page.getByRole('button', { name: /Rewind the story to line 1/ }).count()) === 1, `${theme}: separate rewind option is shown`);
  await page.locator('.tabbar button', { hasText: 'Story' }).click();
  await page.waitForTimeout(200);
  check((await page.locator('.story-lines li').count()) === 14, `${theme}: after Start a new day the story still has 14 lines`);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.tabbar button', { hasText: 'Story' }).click();
  check((await page.locator('.story-lines li').count()) === 14, `${theme}: still 14 after reload`);
  await ctx.close();
}

try {
  await run('day');
  await run('night');
  check(errors.length === 0, `no page errors ${errors.join(' | ')}`);
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch {}
}
