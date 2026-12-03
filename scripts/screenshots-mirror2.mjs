// Mirror round 2: short titles on the flip card, checklist with the feeling filled in, stage 2 after one completed day.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-mirror2';
const PORT = 4179;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });

async function run(label, day1, day2) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.route(/supabase\.co/, (r) => r.abort());
  await ctx.addInitScript((p) => { localStorage.setItem('stardust-quest-notify-v1', p); }, PREFS);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  const settle = (ms = 350) => page.waitForTimeout(ms);
  const shot = (n) => page.screenshot({ path: `${OUT}/${label}-${n}.png` });
  await page.clock.setFixedTime(new Date(day1));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.path');
  await settle();

  // build persona quickly
  await page.locator('.step-main', { hasText: 'Transformation' }).click();
  await settle();
  await page.getByRole('button', { name: 'Start building' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Nova');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Calm breath' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await settle();
  await shot('01-problem-list-titles');
  check((await page.locator('.problem strong', { hasText: /^Overwhelm$/ }).count()) === 1, `${label}: problem list shows short titles`);
  await page.locator('.problem', { hasText: 'Overwhelm' }).first().click();
  await page.waitForTimeout(250);
  await page.waitForTimeout(900);
  await shot('02-flipped-card-short-titles');
  check((await page.locator('.flip-back .card-title').textContent()) === 'Calm', `${label}: back of card has short title "Calm"`);
  await page.getByRole('button', { name: 'Yes' }).click();
  await settle();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await settle(700);

  // Mirror Begin view
  await page.getByRole('button', { name: 'Begin' }).click();
  await settle();
  check((await page.getByText('Today I want to feel').count()) === 0, `${label}: "Today I want to feel" box is gone`);
  check((await page.locator('.mirror-list input[type=checkbox]').count()) === 4, `${label}: stage 1 has 4 checkboxes (3 for everyone + 1 for Overwhelm)`);
  check((await page.getByText('Replace one piece of clothing with something that makes you feel calm').count()) === 1, `${label}: {feeling} filled with "calm"`);
  await page.locator('.mirror-list').scrollIntoViewIfNeeded();
  await page.locator('.mirror-list h2').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await settle();
  await shot('03-mirror-begin-checklist-stage1');

  // check all, finish
  const boxes = page.locator('.mirror-list input[type=checkbox]');
  for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
  await page.locator('.sheet-body').evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await page.getByRole('button', { name: /Finish|Done|Mark/i }).first().click();
  await settle();
  const st1 = await page.evaluate(() => JSON.parse(localStorage.getItem('stardust-quest:v1')));
  check(st1.mirror.completedDays === 1 && st1.day.steps.transformation.status === 'done', `${label}: finishing counts one completed day (${st1.mirror.completedDays})`);

  // next calendar day: stage 2
  await page.clock.setFixedTime(new Date(day2));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.path');
  await settle();
  await page.locator('.step-main', { hasText: 'Transformation' }).click();
  await settle();
  await page.getByRole('button', { name: 'Begin' }).click();
  await settle();
  check((await page.getByRole('heading', { name: 'Stage 2' }).count()) === 1, `${label}: next day shows Stage 2`);
  check((await page.getByText('Replace two pieces of clothing with things that make you feel calm').count()) === 1, `${label}: stage 2 action with feeling`);
  await page.locator('.mirror-list h2').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await settle();
  await shot('04-mirror-checklist-stage2-after-one-day');

  // not finishing: day 3 repeats stage 2
  await page.locator('.mirror-list input[type=checkbox]').first().check();
  await page.clock.setFixedTime(new Date('2026-12-05T12:00:00'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.path');
  await settle();
  await page.locator('.step-main', { hasText: 'Transformation' }).click();
  await settle();
  await page.getByRole('button', { name: 'Begin' }).click();
  await settle();
  check((await page.getByRole('heading', { name: 'Stage 2' }).count()) === 1, `${label}: incomplete day 2 means stage 2 again on day 3`);
  await ctx.close();
}

try {
  await run('day', '2026-12-03T12:00:00', '2026-12-04T12:00:00');
  await run('night', '2026-12-03T23:00:00', '2026-12-04T23:00:00');
} finally {
  try { process.kill(-server.pid); } catch {}
  await browser.close();
}
check(errors.length === 0, `no page errors ${errors.join(' | ')}`);
