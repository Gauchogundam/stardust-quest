// Phone-size shots of the Me top (persona, character, details) and checks for the clothing layers.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-persona';
const PORT = 4192;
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

async function open(night) {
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
  // An existing save from before the new fields: persona done, outfit chosen, a chest piece won. No new detail fields at all.
  await page.evaluate(([k, today, night]) => {
    const s = JSON.parse(localStorage.getItem(k));
    s.sunriseOn = today;
    s.persona = { name: 'Nova', abilities: ['calm', 'brave'], look: { face: '🦊', color: '#e07aa8', accessory: '✨' }, problemId: 'overwhelm', goalFeeling: 'Calm', goalLong: 'Calm, one thing at a time', complete: true };
    s.wardrobe.owned = [...new Set([...s.wardrobe.owned, 'w-top-windbreaker'])];
    s.day.outfit = { pieces: { top: 'w-top-sweater', bottom: 'w-bottom-jeans', shoes: 'w-shoes-boots' } };
    if (night) s.settings.themeOverride = 'night';
    localStorage.setItem(k, JSON.stringify(s));
  }, [KEY, TODAY, night]);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  await page.waitForTimeout(250);
  return { ctx, page };
}
const worn = (page) => page.locator('.me-persona .character').getAttribute('data-worn');

for (const night of [false, true]) {
  const t = night ? 'night' : 'day';
  const { ctx, page } = await open(night);
  await page.locator('.tabbar button', { hasText: 'Me' }).click();
  await page.waitForTimeout(250);
  const first = await page.evaluate(() => { const els = [...document.querySelectorAll('.screen > *')]; return els.map((e) => e.getAttribute('data-me') || e.tagName); });
  check(first[1] === 'persona', `${t}: Persona is the first section on Me (${first.slice(0, 3).join(', ')})`);
  check((await page.locator('.me-persona h2').first().textContent()) === 'Nova', `${t}: old persona name kept`);
  check((await worn(page)) === 'w-bottom-jeans w-shoes-boots w-top-sweater', `${t}: character wears the 3 picked pieces (${await worn(page)})`);
  check(await page.locator('.me-persona .character-layer').count() === 3, `${t}: 3 layers drawn`);
  await page.screenshot({ path: `${OUT}/${t}-01-me-top.png` });

  // equip a won piece, then unequip
  await page.locator('[data-piece="w-top-windbreaker"]').click();
  await page.waitForTimeout(100);
  check((await worn(page)).includes('w-top-windbreaker') && !(await worn(page)).includes('w-top-sweater'), `${t}: a newly won jacket goes on the character in the top slot`);
  await page.locator('[data-unequip="shoes"]').click();
  await page.waitForTimeout(100);
  check(!(await worn(page)).includes('w-shoes-boots'), `${t}: unequip removes the shoes layer`);
  await page.locator('[data-piece="w-extra-scrunchie"]').click();
  await page.waitForTimeout(100);
  check(await page.locator('.me-persona .character-layer').count() === 3, `${t}: accessory layer added (3 layers)`);
  await page.locator('.dress').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/${t}-02-dress.png` });

  // details + suggestions
  await page.locator('.detail-head', { hasText: 'Values' }).scrollIntoViewIfNeeded();
  await page.locator('.detail-head', { hasText: 'Values' }).click();
  await page.waitForTimeout(100);
  await page.locator('.chip.suggest', { hasText: 'Kindness' }).click();
  await page.locator('.chip.suggest', { hasText: 'Courage' }).click();
  check(await page.locator('.detail-editor .chip.on:not(.suggest)').count() === 2, `${t}: tapping value suggestions picks them`);
  await page.locator('.detail-head', { hasText: 'My why' }).click();
  await page.locator('.chip.suggest', { hasText: 'To feel proud of who I am' }).click();
  check((await page.locator('input[aria-label="My why"]').inputValue()) === 'To feel proud of who I am', `${t}: a text suggestion fills the field`);
  check(await page.getByText('Suggestions are sample ideas').isVisible(), `${t}: suggestions are marked Sample`);
  await page.locator('.details').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/${t}-03-suggestions.png` });
  const count = await page.locator('.details h3 .muted').textContent();
  check(/2 of 7/.test(count), `${t}: counter shows ${count}`);

  // saved after reload
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  await page.locator('.tabbar button', { hasText: 'Me' }).click();
  await page.waitForTimeout(200);
  check(/Kindness, Courage/.test(await page.locator('.detail-list').textContent()) && /proud/.test(await page.locator('.detail-list').textContent()), `${t}: filled details are still there after a reload`);

  // the Mirror step shows the character too
  await page.locator('.tabbar button', { hasText: 'Today' }).click();
  await page.waitForTimeout(150);
  await page.locator('.step-main', { hasText: 'Transformation' }).click();
  await page.waitForTimeout(250);
  await page.locator('.sheet .btn.primary.big').first().click();
  await page.waitForTimeout(250);
  check(await page.locator('.outfit-character .character').count() === 1, `${t}: the Mirror step shows the character in today's outfit`);
  if (!night) await page.screenshot({ path: `${OUT}/day-04-mirror-step.png` });
  await page.goBack();
  await page.waitForTimeout(150);
  const nav = await page.locator('.tabbar').boundingBox();
  check(nav && Math.abs(nav.y + nav.height - 844) <= 1, `${t}: bottom nav still on the bottom edge`);
  await ctx.close();
}
check(errors.length === 0, `no page errors ${errors.join(' | ')}`);
await browser.close();
process.kill(-server.pid);
