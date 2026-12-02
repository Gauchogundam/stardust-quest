// Drives the built app (vite preview) at phone size, clicks through every feature, saves screenshots.
// Usage: npm run build && npm run screenshots   (needs Chrome/Chromium; set CHROME_PATH if not /usr/bin/google-chrome)
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-v1';
const PORT = 4173;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

const shot = async (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const tab = (name) => page.locator('.tabbar button', { hasText: name }).click();
const card = (name) => page.locator('.step-card', { hasText: name }).click();
const btn = (re) => page.getByRole('button', { name: re });
const back = () => page.locator('.sheet .back').click();

try {
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.path');

  // Tester helper: fast timers (1 second = 1 minute)
  await tab('Me');
  await page.getByText('Fast timers (tester)').click();
  await tab('Today');

  // 1 Meditate (long): timer
  await card('Meditate');
  await page.getByRole('radio', { name: 'Long' }).click();
  await btn(/^Begin/).click();
  await btn(/Start timer/).click();
  await page.waitForTimeout(4500);
  await shot('03-meditate-timer');
  await page.waitForSelector('.sheet .success', { timeout: 20000 });
  await back();

  // 3 Elixir (short): info button
  await card('Elixir');
  await btn(/^Begin/).click();
  await page.locator('.info-btn').click();
  await page.getByText('Katja\'s "why we do this" text').waitFor();
  await page.getByText('I drank water').click();
  await shot('02-step-info-open');
  await btn(/Mark done/).click();
  await back();

  // 2 Momentum: paste music link + charge the wand
  await card('Momentum');
  await btn(/^Begin/).click();
  await page.getByPlaceholder('Paste a YouTube or Spotify link').fill('https://open.spotify.com/playlist/37i9dQZF1DX4sWSpwq3LiO');
  await btn(/Use this link/).click();
  await page.waitForSelector('iframe.embed.spotify');
  await btn(/Start charging/).click();
  await page.waitForTimeout(1800);
  await page.waitForTimeout(1500); // let the embed paint
  await page.locator('.sheet-body').evaluate((e) => { const h = [...e.querySelectorAll('h2')].find((x) => x.textContent.includes('Your music')); h.scrollIntoView({ block: 'start' }); e.scrollBy(0, -14); });
  await shot('04-momentum-music');
  await page.waitForSelector('.sheet .success', { timeout: 20000 });
  await back();
  await shot('01-today');

  // 4 Movement (short)
  await card('Movement');
  await btn(/^Begin/).click();
  for (const i of [1, 2, 3]) await page.getByText(`Move ${i} (PLACEHOLDER)`).click();
  await btn(/Mark done/).click();
  await back();

  // 5 Transformation Spell (short)
  await card('Transformation');
  await btn(/^Begin/).click();
  await page.getByPlaceholder('e.g. brave, calm, sparkly').fill('brave');
  await btn(/Mark done/).click();
  await back();

  // Toolbox: sections, pin, star
  await tab('Toolbox');
  await page.getByPlaceholder('New section name').fill('Calm');
  await btn(/Add section/).click();
  await page.getByPlaceholder('New section name').fill('Energy');
  await btn(/Add section/).click();
  await page.getByLabel('Pin to my day Tool 1 (PLACEHOLDER)').click();
  await page.getByLabel('Pin to my day Tool 2 (PLACEHOLDER)').click();
  await page.getByLabel('Star Tool 2 (PLACEHOLDER)').click();
  await page.getByLabel('Star Tool 4 (PLACEHOLDER)').click();
  await page.getByLabel('Section: Tool 2 (PLACEHOLDER)').selectOption({ label: 'Calm' });
  await page.getByLabel('Section: Tool 5 (PLACEHOLDER)').selectOption({ label: 'Energy' });
  await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('.screen').scrollTo(0, 0));
  await shot('05-toolbox');

  // 6 Spell of the Day: pick a tool
  await tab('Today');
  await card('Spell of the Day');
  await btn(/^Begin/).click();
  await page.locator('.chip', { hasText: 'Tool 2' }).click();
  await btn(/Mark done/).click();
  await back();

  // Extra pinned tools on Today
  await page.getByRole('button', { name: /Do it/ }).first().click();
  await page.getByRole('button', { name: /Do it/ }).first().click();

  // 7 Star Jar: catch stars (from the step), then see the jar tab
  await card('Star Jar');
  await btn(/^Begin/).click();
  await page.getByPlaceholder('One good moment from today…').fill('Warm coffee in the sun');
  await btn(/Catch a star/).click();
  await btn(/Mark done/).click();
  await back();
  await tab('Star Jar');
  for (const t of ['Called my friend', 'Finished the hard task', 'Soft blanket evening', 'A stranger smiled at me']) {
    await page.getByPlaceholder('One good moment from today…').fill(t);
    await btn(/Catch a star/).click();
  }
  await shot('06-star-jar');

  // Today with everything done
  await tab('Today');
  await page.evaluate(() => document.querySelector('.screen').scrollTo(0, 99999));
  await shot('01b-today-bottom');

  // End of day: confirm -> sealed envelope -> open -> gauge -> chest
  await btn(/End my day/).click();
  await page.waitForSelector('.sheet.eod');
  await page.waitForTimeout(500); // let the slide-in finish
  await shot('07-end-of-day-confirm');
  await page.locator('.sheet.eod').getByRole('button', { name: /End my day/ }).click();
  await page.waitForSelector('.visual-btn.wiggle');
  await shot('08-envelope-sealed');
  await page.locator('.visual-btn').first().click();
  await page.waitForTimeout(3600);
  await shot('09-envelope-open-gauge');
  await page.locator('.sheet-body').evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await page.waitForTimeout(300);
  await shot('10-chest-closed');
  await page.locator('.chest-card .visual-btn').click();
  await page.waitForTimeout(900);
  await page.locator('.sheet-body').evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await shot('11-chest-open-reward');
  await btn(/Done for today/).click();

  await tab('Me');
  await shot('12-me');

  // After reload everything is still there (localStorage)
  await page.reload();
  await page.waitForSelector('.tabbar');
  await tab('Me');
  const totals = await page.locator('.stats').innerText();
  console.log('After reload, Me stats:', totals.replace(/\n+/g, ' | '));

  // Reset my data works
  await page.getByRole('button', { name: 'Reset my data' }).click();
  await page.getByRole('button', { name: /Tap again to erase/ }).click();
  console.log('After reset, Me stats:', (await page.locator('.stats').innerText()).replace(/\n+/g, ' | '));
} finally {
  if (errors.length) console.log('PAGE ERRORS:', errors);
  await browser.close();
  process.kill(-server.pid);
}
