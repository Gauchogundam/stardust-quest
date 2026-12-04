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


/** Edit the saved game in the page and reload (for setting up a level-up quickly). */
async function patchSave(page, fn) {
  await page.waitForTimeout(400);
  await page.evaluate((src) => {
    const s = JSON.parse(localStorage.getItem('stardust-quest:v1'));
    const f = new Function('s', src);
    localStorage.setItem('stardust-quest:v1', JSON.stringify(f(s) ?? s));
  }, fn);
  await page.reload();
  await page.waitForSelector('.tabbar');
  await page.waitForTimeout(300);
}

async function item2(label, when) {
  const { ctx, page, shot } = await open(label, when);
  await patchSave(page, 's.levelJoules = 49;');
  await page.locator('.step-main', { hasText: 'Elixir' }).click();
  await settle(page);
  await page.getByRole('button', { name: /Mark as done/ }).first().click();
  await page.clock.runFor(15000);
  await page.goBack();
  await settle(page);
  await page.getByRole('button', { name: /End my day/ }).click();
  await settle(page);
  await page.locator('.eod .btn.primary').first().click();
  await settle(page);
  const before = await fx(page);
  await page.getByRole('button', { name: /Tap the envelope|envelope/i }).first().click();
  await settle(page, 600);
  const afterLetter = await fx(page);
  check(afterLetter.notes > before.notes && afterLetter.vibrate.length === before.vibrate.length + 1, `${label}: letter opening chimes and buzzes ${JSON.stringify(afterLetter.vibrate.at(-1))}`);
  const letter = page.locator('.letter');
  check((await letter.count()) === 1, `${label}: the envelope holds a letter`);
  check((await letter.locator('.sample-tag').count()) === 1, `${label}: letter is labelled Sample`);
  check((await page.getByText('PLACEHOLDER').count()) === 0, `${label}: no PLACEHOLDER on the rewards screen`);
  console.log(`${label}: letter =`, (await letter.innerText()).replace(/\s+/g, ' '));
  await page.clock.runFor(3000);
  await letter.scrollIntoViewIfNeeded();
  await settle(page);
  await shot('01-letter');
  const chestBtn = page.getByRole('button', { name: /chest/i }).first();
  await chestBtn.scrollIntoViewIfNeeded();
  const b2 = await fx(page);
  await chestBtn.click();
  await settle(page, 600);
  const a2 = await fx(page);
  check(a2.notes > b2.notes && JSON.stringify(a2.vibrate.at(-1)) === '[40,60,40,60,90]', `${label}: chest opening chimes and buzzes ${JSON.stringify(a2.vibrate.at(-1))}`);
  const reward = page.locator('.chest-card .reward');
  check((await reward.locator('.sample-tag').count()) >= 2, `${label}: chest reward and wardrobe piece labelled Sample`);
  check((await page.locator('.piece-found').count()) === 1, `${label}: chest adds a wardrobe piece`);
  console.log(`${label}: chest =`, (await reward.innerText()).replace(/\s+/g, ' '));
  await page.clock.runFor(3000);
  await reward.scrollIntoViewIfNeeded();
  await settle(page);
  await shot('02-chest');
  await ctx.close();
}

async function markDone(page, name) {
  await page.locator('.step-main', { hasText: name }).click();
  await settle(page);
  await page.getByRole('button', { name: /Mark as done/ }).first().click();
  await page.clock.runFor(15000);
  await page.goBack();
  await settle(page);
}

async function item3(label, when) {
  const { ctx, page, shot } = await open(label, when);
  const card = page.locator('.visit-card');
  check((await card.count()) === 1 && (await card.locator('.sample-tag').count()) === 1, `${label}: morning visit card on Today, labelled Sample`);
  check((await card.locator('svg.silhouette').count()) === 1, `${label}: placeholder silhouette (SVG shapes)`);
  await shot('01-today-visit');
  await card.click();
  await settle(page);
  check((await page.locator('.scene-line').count()) === 1, `${label}: one scene line before any steps`);
  check((await page.getByText(/Finish 2 more steps/).count()) === 1, `${label}: next line locked behind 2 steps`);
  await shot('02-scene-start');
  await page.goBack();
  await settle(page);
  check((await page.locator('.visit-sheet').count()) === 0 && (await page.locator('.path').count()) === 1, `${label}: Back from the scene returns to Today`);
  await markDone(page, 'Elixir');
  await markDone(page, 'Movement');
  await card.click();
  await settle(page);
  check((await page.locator('.scene-line').count()) === 2, `${label}: two steps done = second line`);
  await page.getByRole('button', { name: 'Accept' }).click();
  await settle(page);
  await page.getByRole('button', { name: /I did it/ }).click();
  await page.clock.runFor(2000);
  await settle(page);
  check((await page.getByText(/Side quest done/).count()) === 1, `${label}: optional side quest accepted and done`);
  await page.locator('.side-quest').scrollIntoViewIfNeeded();
  await settle(page);
  await shot('03-scene-after-steps-side-quest');
  await page.goBack();
  await settle(page);
  await page.locator('.step-main', { hasText: 'Spell of the Day' }).click();
  await settle(page);
  const flav = page.locator('.spell-flavour');
  check((await flav.count()) === 1 && !(await flav.innerText()).includes('{tool}'), `${label}: Spell of the Day flavoured by the visitor: ${(await flav.innerText()).replace(/\s+/g, ' ')}`);
  await flav.scrollIntoViewIfNeeded();
  await shot('04-spell-flavour');
  await page.goBack();
  await settle(page);
  await page.getByRole('button', { name: /End my day/ }).click();
  await settle(page);
  await page.locator('.eod .btn.primary').first().click();
  await settle(page);
  await page.getByRole('button', { name: /Tap the envelope/ }).first().click();
  await page.clock.runFor(3000);
  await settle(page, 500);
  const sl = page.locator('.story-line');
  check((await sl.count()) === 1, `${label}: evening letter has the next story line: ${(await sl.innerText()).replace(/\s+/g, ' ')}`);
  await sl.scrollIntoViewIfNeeded();
  await settle(page);
  await shot('05-evening-story-line');
  await ctx.close();
  // Before the day start time: a quiet "someone will knock" card instead.
  const early = await open(label, label === 'day' ? '2026-12-03T07:30:00' : '2026-12-03T07:30:00');
  check((await early.page.getByText(/Someone will knock at 08:00/).count()) === 1, `${label}: before 08:00 the visit waits`);
  await early.ctx.close();
}

async function item4(label, when) {
  const { ctx, page, shot } = await open(label, when);
  // One chest piece found already (the glitter jelly shoes, +3 on Elixir).
  await patchSave(page, "s.wardrobe.owned.push('w-shoes-jelly');");
  await page.locator('.step-main', { hasText: 'Transformation' }).click();
  await settle(page);
  await page.getByRole('button', { name: 'Begin', exact: true }).click();
  await settle(page);
  const picker = page.locator('.wardrobe');
  const list = page.locator('.mirror-list');
  check((await picker.count()) === 1 && (await list.count()) === 1, `${label}: outfit picker and the Notion checklist are both on the Mirror step`);
  const order = await page.evaluate(() => {
    const a = document.querySelector('.wardrobe'); const b = document.querySelector('.mirror-list');
    return !!(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
  });
  check(order, `${label}: outfit picker comes first, checklist below`);
  check((await page.getByText('Looks only', { exact: true }).count()) > 0 && (await page.getByText('+3 Elixir').count()) === 1, `${label}: bonus and Looks only tags show on pieces`);
  await picker.scrollIntoViewIfNeeded();
  await shot('01-outfit-picker');
  await page.getByRole('radio', { name: 'Cosy oversized sweater' }).click();
  await page.getByRole('radio', { name: 'Swishy skirt' }).click();
  await page.getByRole('radio', { name: 'Glitter jelly shoes' }).click();
  await page.getByRole('radio', { name: 'Scrunchie' }).click();
  await settle(page);
  await page.getByLabel('Look name').fill('Soft and sparkly');
  await page.getByRole('button', { name: 'Save this look' }).click();
  await settle(page);
  check((await page.locator('.look').count()) === 1, `${label}: look saved`);
  await page.locator('.outfit-preview').scrollIntoViewIfNeeded();
  await shot('02-outfit-picked');
  await page.locator('.saved-looks').scrollIntoViewIfNeeded();
  await settle(page);
  await shot('03-saved-look-and-checklist');
  await page.getByLabel(/Looks only/).check();
  await settle(page);
  check((await page.getByText('+3 Elixir').count()) === 0, `${label}: Looks only hides the bonus numbers`);
  await page.locator('.swatches').nth(2).scrollIntoViewIfNeeded();
  await shot('04-looks-only');
  // Finish: tick the checklist, then Mark done
  const boxes = list.locator('input[type=checkbox]');
  const n = await boxes.count();
  for (let i = 0; i < n; i++) await boxes.nth(i).check();
  await settle(page);
  await page.getByRole('button', { name: 'Finish step' }).click();
  await settle(page);
  check((await page.locator('.sheet .success').count()) === 1, `${label}: outfit + ${n} checklist actions = Mirror step finished`);
  await page.locator('.mirror-list').scrollIntoViewIfNeeded();
  await shot('05-mirror-finished');
  // Saved look reusable tomorrow: new day, wear it in one tap
  await page.clock.runFor(15000);
  await ctx.close();
  const next = await open(label, when);
  await patchSave(next.page, "s.wardrobe.owned.push('w-shoes-jelly'); s.wardrobe.looks = [{ id: 'look1', name: 'Soft and sparkly', pieces: { top: 'w-top-sweater', bottom: 'w-bottom-skirt', shoes: 'w-shoes-jelly', extra: 'w-extra-scrunchie' }, feeling: '' }];");
  await next.page.locator('.step-main', { hasText: 'Transformation' }).click();
  await settle(next.page);
  await next.page.getByRole('button', { name: 'Begin', exact: true }).click();
  await settle(next.page);
  await next.page.getByRole('button', { name: 'Wear', exact: true }).click();
  await settle(next.page);
  check((await next.page.locator('.preview-part.on').count()) === 4, `${label}: a saved look is worn again in one tap`);
  await next.ctx.close();
}

async function item5(label, when) {
  const { ctx, page, shot } = await open(label, when);
  await patchSave(page, 's.level = 2;');
  await page.locator('.step-main', { hasText: 'Elixir' }).click();
  await settle(page);
  const v3 = page.getByRole('radio', { name: /Version 3/ });
  check((await v3.count()) === 1, `${label}: Version 3 is visible`);
  check(await v3.isEnabled(), `${label}: Version 3 is unlocked at level 2`);
  check((await v3.getByText('PLACEHOLDER').count()) === 0, `${label}: Version 3 has no PLACEHOLDER label`);
  check((await v3.locator('.sample-tag').count()) === 1, `${label}: Version 3 is labelled Sample`);
  check((await page.getByText('PLACEHOLDER').count()) === 0, `${label}: no PLACEHOLDER on the step page`);
  const v3box = page.locator('.version', { hasText: 'Version 3' });
  await v3box.scrollIntoViewIfNeeded();
  await settle(page);
  if (label === 'day') await shot('v3-step');
  // The upgrades script prefixes `${ITEM}-${label}-`, so day shot becomes 5-day-v3-step.png. Good.
  await ctx.close();
}

const items = { 1: item1, 2: item2, 3: item3, 4: item4, 5: item5 };

try {
  const fn = items[ITEM];
  await fn('day', '2026-12-03T12:00:00');
  await fn('night', '2026-12-03T23:00:00');
} finally {
  try { process.kill(-server.pid); } catch {}
  await browser.close();
}
check(errors.length === 0, `no page errors ${errors.join(' | ')}`);
