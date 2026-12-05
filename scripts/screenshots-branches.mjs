// Branching story: choice popup after the first finished step at a fork, undo toast, side quest card, Story tab with a fork.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-branches';
const PORT = 4190;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });

async function run(theme) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: theme === 'night' ? 'reduce' : 'no-preference' });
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
  // Seed an old-format save at the very end of s2 (the record shop): no path stored yet, like Katja's phone.
  await page.evaluate((theme) => {
    const k = 'stardust-quest:v1';
    const s = JSON.parse(localStorage.getItem(k));
    s.story = { line: 24, seen: 24, endSeen: false, dates: [...Array(12).fill('2026-12-03'), ...Array(12).fill('2026-12-04')] };
    s.day.storyAtStart = 24;
    s.settings = { ...s.settings, themeOverride: theme };
    localStorage.setItem(k, JSON.stringify(s));
  }, theme);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');

  // First finished step of the day -> the choice popup.
  await page.locator('.step-main', { hasText: 'Elixir' }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /Mark as done/ }).first().click();
  await page.clock.runFor(800);
  await page.waitForTimeout(300);
  if (await page.locator('.sheet .back').count()) await page.goBack();
  await page.waitForTimeout(300);
  const popup = page.locator('.choice-popup');
  await popup.waitFor({ state: 'visible', timeout: 5000 });
  check(await popup.isVisible(), `${theme}: choice popup shows after the first finished step at a fork`);
  const btns = popup.locator('.choice-btn');
  check((await btns.count()) === 2, `${theme}: two big choice buttons`);
  const box = await btns.first().boundingBox();
  check(box && box.height >= 60 && box.y > 844 / 2, `${theme}: buttons are big and in the lower half (thumb reach)`);
  check((await popup.getByText('Sample').count()) > 0, `${theme}: Sample badge on the choice`);
  await page.clock.runFor(6500); // let the step's undo toast go away
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/${theme}-01-choice-popup.png` });

  // Pick A, then undo from the toast, then pick from the Story tab.
  await btns.first().click();
  await page.waitForTimeout(200);
  const toast = page.locator('.toast');
  check((await toast.getByText(/You chose/).count()) === 1, `${theme}: undo toast after picking`);
  await toast.getByRole('button', { name: 'Undo' }).click();
  await page.locator('.tabbar button', { hasText: 'Story' }).click();
  await page.waitForTimeout(200);
  check((await page.locator('[data-choice-card] .choice-btn').count()) === 2, `${theme}: after undo the choice waits in the Story tab`);
  await page.locator('[data-choice-card] .choice-btn').first().click();
  await page.clock.runFor(5500);
  await page.waitForTimeout(200);
  check((await page.locator('.toast').count()) === 0, `${theme}: undo toast is gone after 5 seconds (choice locked)`);

  // Side quest card on Today.
  await page.locator('.tabbar button', { hasText: 'Today' }).click();
  await page.waitForTimeout(200);
  const sq = page.locator('.story-side-quest');
  check((await sq.count()) === 1, `${theme}: the choice opened a side quest card on Today`);
  await sq.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/${theme}-02-side-quest-card.png` });
  await sq.getByRole('button', { name: /I did it/ }).click();
  check((await page.locator('.story-side-quest').count()) === 0, `${theme}: finished side quest card goes away`);

  // Next step unlocks the first line of the chosen branch.
  await page.locator('.step-main', { hasText: 'Movement' }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /Mark as done/ }).first().click();
  await page.clock.runFor(800);
  await page.waitForTimeout(300);
  const sp = page.locator('.story-popup:not(.choice-popup)');
  if (await sp.count()) {
    check((await sp.getByText(/Gran/).count()) > 0, `${theme}: next line comes from the chosen branch (Gran's kitchen)`);
    await sp.getByRole('button').last().click();
  }
  if (await page.locator('.sheet .back').count()) await page.goBack();
  await page.waitForTimeout(200);

  // Story tab with the fork.
  await page.locator('.tabbar button', { hasText: 'Story' }).click();
  await page.waitForTimeout(300);
  const fork = page.locator('[data-fork="s2"]');
  check((await fork.count()) === 1, `${theme}: Story tab says another path existed at the s2 fork`);
  check((await page.getByText('Sample choice B').count()) === 0, `${theme}: the skipped path has no label`);
  check((await page.locator('[data-bonus="s2"]').count()) === 1, `${theme}: side quest bonus line is in the Story tab`);
  check((await page.locator('.story-lines li').count()) >= 26, `${theme}: earlier lines (s1, s2) are all still listed`);
  await page.locator('[data-scene="s2"] .story-chose').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelector('.story-screen')?.scrollBy(0, 120));
  await page.waitForTimeout(150);
  await page.clock.runFor(6500);
  await page.waitForTimeout(150);
  const nav = await page.locator('.tabbar').boundingBox();
  check(nav && Math.abs(nav.y + nav.height - 844) < 2, `${theme}: tab bar stays pinned to the bottom`);
  await page.screenshot({ path: `${OUT}/${theme}-03-story-tab-fork.png` });

  // Me: device-only note and backup buttons.
  await page.locator('.tabbar button', { hasText: 'Me' }).click();
  check((await page.getByText(/stored on this device only/).count()) === 1, `${theme}: Me says progress is on this device only`);
  check((await page.getByRole('button', { name: 'Export backup' }).count()) === 1 && (await page.getByRole('button', { name: 'Import backup' }).count()) === 1, `${theme}: Export and Import backup buttons`);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup' }).click()]);
  check(/stardust-quest-backup-\d{4}-\d{2}-\d{2}\.json/.test(dl.suggestedFilename()), `${theme}: export downloads a JSON backup`);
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
