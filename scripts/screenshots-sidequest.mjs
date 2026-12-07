// Phone-size shots: side quest "Add to today" / "Add to tomorrow", the "Added to ..." status, and the quest in Today's list.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-sidequest';
const PORT = 4191;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });
const KEY = 'stardust-quest:v1';
const TODAY = '2026-12-07';

async function open(seed) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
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
  await page.clock.install({ time: new Date(`${TODAY}T10:30:00`) });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  await page.evaluate(([k, today, seed]) => {
    const s = JSON.parse(localStorage.getItem(k));
    s.sunriseOn = today;
    s.persona = { ...s.persona, name: 'Nova', complete: true };
    if (seed === 'visit') {
      // like an older save: side quest already accepted with the old buttons, no plans field
      s.day.visit = { seen: true, sideQuest: 'accepted' };
      delete s.plannedQuests;
    }
    if (seed === 'story') s.story.sideQuests = [{ node: 's2', pick: 'A', openedOn: today, doneOn: null }];
    localStorage.setItem(k, JSON.stringify(s));
  }, [KEY, TODAY, seed]);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  await page.waitForTimeout(250);
  return { ctx, page };
}

// 1) Morning visit side quest, already accepted
{
  const { ctx, page } = await open('visit');
  await page.locator('.visit-card').click();
  await page.waitForSelector('.visit-sheet .side-quest');
  const card = page.locator('.visit-sheet .side-quest');
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  const labels = await card.locator('button').allTextContents();
  check(labels.join('|') === 'Add to today|Add to tomorrow', `visit: buttons are ${labels.join(' / ')}`);
  check(!(await card.textContent()).includes('I did it') && !(await card.textContent()).includes('Not today'), 'visit: old buttons gone');
  const h = await card.locator('[data-plan="today"]').boundingBox();
  check(h && h.height >= 60 && h.width > 300, `visit: big full-width tap (${Math.round(h?.width)}x${Math.round(h?.height)})`);
  await page.screenshot({ path: `${OUT}/01-visit-add-buttons.png` });
  await card.locator('[data-plan="today"]').click();
  await page.waitForTimeout(200);
  check((await card.textContent()).includes('Added to today'), 'visit: card shows "Added to today"');
  await page.screenshot({ path: `${OUT}/02-visit-added-to-today.png` });
  await page.locator('.sheet-head .back').click();
  await page.waitForTimeout(250);
  const row = page.locator('.side-quest-row');
  check(await row.count() === 1, 'today: side quest row in the list');
  const order = await page.evaluate(() => [...document.querySelectorAll('.path > li')].map((li) => li.classList.contains('side-quest-row') ? 'side' : (li.querySelector('.step-name')?.textContent ?? '')));
  check(order.indexOf('side') > 0 && order.indexOf('side') < order.length - 1, `today: side quest sits after Spell, before the last step (${order.indexOf('side')} of ${order.length})`);
  await row.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  await page.waitForTimeout(200);
  check((await row.textContent()).includes('Side quest'), 'today: row is marked Side quest');
  await page.screenshot({ path: `${OUT}/03-today-list-side-quest.png` });
  await row.locator('.extra-main').click();
  await page.waitForTimeout(300);
  check((await row.getAttribute('class')).includes('done') && (await row.textContent()).includes('joules'), 'today: ticked off, shows joules');
  await page.screenshot({ path: `${OUT}/04-today-side-quest-done.png` });
  await ctx.close();
}

// 2) Story side quest card on Today
{
  const { ctx, page } = await open('story');
  const card = page.locator('.story-side-quest');
  check(await card.count() === 1, 'story: card shows');
  const labels = await card.locator('button').allTextContents();
  check(labels.join('|') === 'Add to today|Add to tomorrow', `story: buttons are ${labels.join(' / ')}`);
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/05-story-card-add-buttons.png` });
  await card.locator('[data-plan="tomorrow"]').click();
  await page.waitForTimeout(200);
  check((await card.textContent()).includes('Added to tomorrow'), 'story: card shows "Added to tomorrow"');
  check(await page.locator('.side-quest-row').count() === 0, 'story: not in today\'s list');
  await page.screenshot({ path: `${OUT}/06-story-card-added-to-tomorrow.png` });
  // next day: it is in the list
  await page.clock.setSystemTime(new Date('2026-12-08T10:30:00'));
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.sunriseOn = '2026-12-08'; localStorage.setItem(k, JSON.stringify(s)); }, KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  await page.waitForTimeout(400);
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); if (s.sunriseOn !== '2026-12-08') { s.sunriseOn = '2026-12-08'; localStorage.setItem(k, JSON.stringify(s)); } }, KEY);
  const row = page.locator('.side-quest-row');
  check(await row.count() === 1, 'next day: story side quest in the list');
  check((await card.textContent()).includes('Added to today'), 'next day: card shows "Added to today"');
  if (await row.count()) { await row.scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, 120)); }
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/07-next-day-in-today-list.png` });
  await ctx.close();
}

check(errors.length === 0, `no page errors ${errors.join(' | ')}`);
await browser.close();
process.kill(-server.pid);
