// Drives the built app (vite preview) at phone size, clicks through every feature, saves screenshots.
// Usage: npm run build && npm run screenshots   (needs Chrome/Chromium; set CHROME_PATH if not /usr/bin/google-chrome)
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-v2';
const PORT = 4173;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })).newPage();
const errors = [];
// Spotify's own embed code throws a harmless 'sendMetric' error inside its iframe; ignore that one.
page.on('pageerror', (e) => !String(e).includes('sendMetric') && errors.push(String(e)));

const log = (...a) => console.log(...a);
const check = (cond, msg) => { log(cond ? 'PASS' : 'FAIL', msg); if (!cond) process.exitCode = 1; };
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const tab = (name) => page.locator('.tabbar button', { hasText: name }).click();
const card = (name) => page.locator('.step-card', { hasText: name }).click();
const btn = (re) => page.getByRole('button', { name: re });
const back = () => page.locator('.sheet .back').click();
const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
const scrollTop = (sel) => page.locator(sel).evaluate((e) => e.scrollTo(0, 0));
const scrollEnd = (sel) => page.locator(sel).evaluate((e) => e.scrollTo(0, e.scrollHeight));
const settle = (ms = 450) => page.waitForTimeout(ms);
const NIGHT = new Date('2026-12-02T22:00:00');
const NOON = new Date('2026-12-03T12:00:00');
const LOFI = 'https://www.youtube.com/watch?v=lTRiuFIWV54';
const SPOTIFY = 'https://open.spotify.com/playlist/37i9dQZF1DX4sWSpwq3LiO';

try {
  // ---------- automatic day/night follows the clock ----------
  await page.clock.setFixedTime(NOON);
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.path');
  check((await theme()) === 'day', 'auto theme at 12:00 = day');
  await page.clock.setFixedTime(NIGHT);
  await page.reload();
  await page.waitForSelector('.path');
  check((await theme()) === 'night', 'auto theme at 22:00 = night');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.path');

  // ---------- NIGHT ----------
  await settle();
  await shot('n01-today-fresh');
  await tab('Me');
  await page.getByText('Fast timers (tester)').click();
  await tab('Today');

  // Meditate: title/icon/description, More, versions list with locks
  await card('Meditate');
  await page.waitForSelector('.versions');
  await settle();
  await shot('n02-step-versions');
  check(await page.locator('.version.locked').count() === 2, 'two versions locked at level 1');
  await btn(/^More/).click();
  await page.getByRole('heading', { name: 'Physical science' }).waitFor();
  await page.getByRole('heading', { name: 'Energetic' }).waitFor();
  check((await page.locator('.sheet-title').innerText()).includes('Meditate'), 'step starts with title');
  await shot('n03-step-more-open');
  await page.getByRole('radio', { name: /Long/ }).click();
  await btn(/^Begin/).click();
  await btn(/Start timer/).click();
  await page.waitForTimeout(4500);
  await shot('n04-meditate-timer');
  await page.waitForSelector('.sheet .success', { timeout: 25000 });
  await back();

  // Elixir (short)
  await card('Elixir');
  await btn(/^Begin/).click();
  await page.getByText('I drank water').click();
  await btn(/Mark done/).click();
  await back();

  // Momentum: Spotify note, then YouTube video that stops when the timer ends
  await card('Momentum');
  await btn(/^Begin/).click();
  await page.getByPlaceholder('Paste a YouTube or Spotify link').fill(SPOTIFY);
  await btn(/Use this link/).click();
  await page.waitForSelector('iframe.embed.spotify');
  await page.getByText('cannot stop by itself').waitFor();
  await page.waitForTimeout(2500);
  await page.locator('.sheet-body').evaluate((e) => { const h = [...e.querySelectorAll('h2')].find((x) => x.textContent.includes('Your music')); h.scrollIntoView({ block: 'start' }); e.scrollBy(0, -14); });
  await shot('n05-momentum-spotify-note');
  await btn(/Remove/).click();
  await page.getByPlaceholder('Paste a YouTube or Spotify link').fill(LOFI);
  await btn(/Use this link/).click();
  await page.waitForSelector('.yt-host[data-state="ready"]', { timeout: 20000 }).catch(() => log('WARN YouTube player not ready (embed may be blocked)'));
  await page.waitForTimeout(2500);
  check((await page.locator('.yt-host iframe').count()) === 1, 'YouTube IFrame API created the player iframe');
  check((await page.locator('.yt-host iframe').getAttribute('src'))?.includes('enablejsapi=1'), 'player iframe has enablejsapi=1');
  await page.locator('.sheet-body').evaluate((e) => { const h = [...e.querySelectorAll('h2')].find((x) => x.textContent.includes('Your music')); h.scrollIntoView({ block: 'start' }); e.scrollBy(0, -14); });
  await shot('n06-momentum-youtube');
  await btn(/Start charging/).click();
  await page.waitForSelector('.sheet .success', { timeout: 25000 });
  await page.waitForTimeout(500);
  const stops = await page.locator('.yt-host').getAttribute('data-stops');
  check(Number(stops) >= 1, `stopVideo() was called when the timer ended (count=${stops})`);
  await page.locator('.sheet-body').evaluate((e) => e.scrollTo(0, 0));
  await back();
  await settle();
  await shot('n07-today-2x');
  check(await page.locator('.wand-top').count() === 1, 'wand icon shows at the top when wand is full');
  check((await page.locator('.app').getAttribute('data-boost')) === 'on', 'cards switch colour (data-boost on)');

  // Movement + Transformation (short)
  await card('Movement');
  await btn(/^Begin/).click();
  for (const i of [1, 2, 3]) await page.getByText(`Move ${i} (PLACEHOLDER)`).click();
  await btn(/Mark done/).click();
  await back();
  await card('Transformation');
  await btn(/^Begin/).click();
  await page.getByPlaceholder('e.g. brave, calm, sparkly').fill('brave');
  await btn(/Mark done/).click();
  await back();

  // Toolbox: All / sections / Locked, detail page
  await tab('Toolbox');
  await settle();
  await btn(/\+ Section/).click();
  await page.getByPlaceholder('New section name').fill('Calm');
  await btn(/Add section/).click();
  await page.getByLabel('Star: Tool 2 (PLACEHOLDER)').click();
  await page.getByLabel('Star: Tool 4 (PLACEHOLDER)').click();
  await page.getByLabel('Pin (every day): Tool 1 (PLACEHOLDER)').click();
  await settle();
  await shot('n08-toolbox-all');
  await page.getByRole('button', { name: 'Tool 3 (PLACEHOLDER)', exact: true }).click();
  await page.waitForSelector('.sheet');
  await page.getByLabel('Section').selectOption({ label: 'Calm' });
  await btn(/Add to today/).click();
  await settle();
  await shot('n09-tool-detail');
  await back();
  await page.getByRole('tab', { name: 'Calm' }).click();
  await settle();
  await shot('n10-toolbox-section');
  await page.getByRole('tab', { name: /Locked/ }).click();
  await settle();
  await shot('n11-toolbox-locked');

  // Spell of the Day: no tools yet -> opens the Toolbox (pick mode)
  await tab('Today');
  await card('Spell of the Day');
  await page.waitForSelector('.pick-banner');
  await page.getByRole('tab', { name: 'All' }).click();
  await page.getByRole('button', { name: 'Choose' }).nth(0).click();
  await page.getByRole('button', { name: 'Choose' }).nth(0).click();
  await settle();
  await shot('n12-spell-pick-toolbox');
  await btn(/^Done$/).click();
  await page.waitForSelector('.chosen-tools li');
  check((await page.locator('.chosen-tools li').count()) === 2, 'chosen Spell tools are shown on the Spell page');
  await btn(/Add \/ edit tools/).waitFor();
  await settle();
  await shot('n13-spell-chosen');
  await btn(/^Begin/).click();
  await btn(/Mark done/).click();
  await back();

  // Today: extras sit after Spell of the Day
  await page.evaluate(() => document.querySelector('.screen').scrollTo(0, 99999));
  await settle(300);
  await shot('n14-today-extras');
  const order = await page.locator('.path > li').evaluateAll((els) => els.map((e) => e.className.includes('extra') ? 'extra' : 'step'));
  check(order.join(',') === 'step,step,step,step,step,step,extra,extra,step', `extras come right after Spell of the Day (${order.join(',')})`);
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: /Do it/ }).first().click();

  // Star Jar: long multiline note
  await tab('Star Jar');
  const note = 'Slow morning with warm coffee in the sun.\nMy neighbour waved and asked how I was.\nI finished the thing I had been putting off for a week and it felt lighter than I expected.';
  await page.getByPlaceholder(/A good moment from today/).fill(note);
  await shot('n15-star-jar-textarea');
  await btn(/Catch a star/).click();
  await page.getByPlaceholder(/A good moment from today/).fill('Soft blanket evening');
  await btn(/Catch a star/).click();
  await page.getByPlaceholder(/A good moment from today/).fill('A stranger smiled at me');
  await btn(/Catch a star/).click();
  check((await page.locator('.star-text').first().innerText()).length > 0 && (await page.locator('.star-text').count()) === 3, 'three stars, including a long multiline one');
  await settle();
  await shot('n16-star-jar-list');
  await tab('Today');
  await card('Star Jar');
  await page.getByRole('radio', { name: /Long/ }).click();
  await btn(/^Begin/).click();
  await btn(/Mark done/).click();
  await back();

  // End of day: envelope -> gauge -> chest (level-up day)
  await page.evaluate(() => document.querySelector('.screen').scrollTo(0, 99999));
  await btn(/End my day/).click();
  await page.waitForSelector('.sheet.eod');
  await settle(550);
  await shot('n17-end-confirm');
  await page.locator('.sheet.eod').getByRole('button', { name: /End my day/ }).click();
  await page.waitForSelector('.visual-btn.wiggle');
  await shot('n18-envelope-sealed');
  await page.locator('.visual-btn').first().click();
  await page.waitForTimeout(3600);
  await shot('n19-envelope-open-gauge');
  check((await page.locator('.chest-card').count()) === 1, 'level-up day shows a chest');
  await scrollEnd('.sheet-body');
  await settle(300);
  await page.locator('.chest-card .visual-btn').click();
  await settle(900);
  await scrollEnd('.sheet-body');
  await shot('n20-chest-open-reward');
  await btn(/Done for today/).click();

  // New day (level 2): version 3 now unlocked; small day ends at the envelope with no chest
  await tab('Me');
  await btn(/Start a new day/).click();
  await tab('Today');
  await card('Meditate');
  await page.waitForSelector('.versions');
  await settle();
  check(await page.locator('.version.locked').count() === 1, 'at level 2 only Version 4 is still locked');
  await shot('n21-versions-level2');
  await page.getByRole('radio', { name: /Short/ }).click();
  check((await page.getByRole('radio', { name: /Short/ }).getAttribute('aria-checked')) === 'true', 'earlier version stays selectable');
  await btn(/^Begin/).click();
  await btn(/Start timer/).click();
  await page.waitForSelector('.sheet .success', { timeout: 25000 });
  await back();
  await btn(/End my day/).click();
  await page.waitForSelector('.sheet.eod');
  await settle(550);
  await page.locator('.sheet.eod').getByRole('button', { name: /End my day/ }).click();
  await page.waitForSelector('.visual-btn.wiggle');
  await page.locator('.visual-btn').first().click();
  await page.waitForTimeout(3000);
  check((await page.locator('.chest-card').count()) === 0, 'no level-up: no chest, flow ends at the envelope');
  await shot('n22-envelope-no-chest');
  await btn(/Done for today/).click();
  await tab('Me');
  await settle();
  await shot('n23-me');
  await scrollEnd('.screen');
  await settle(300);
  await shot('n24-me-settings');

  // ---------- DAY (auto at noon, then tester switch) ----------
  await tab('Me');
  await btn(/Start a new day/).click();
  await page.clock.setFixedTime(NOON);
  await page.reload();
  await page.waitForSelector('.tabbar');
  check((await theme()) === 'day', 'auto theme at noon = day (after reload)');
  await tab('Today');
  for (const [name, mom] of [['Meditate', false], ['Momentum', true]]) {
    await card(name);
    await btn(/^Begin/).click();
    if (mom) await btn(/Start charging/).click();
    else await btn(/Start timer/).click();
    await page.waitForSelector('.sheet .success', { timeout: 25000 });
    await back();
  }
  await page.locator('.screen').evaluate((e) => e.scrollTo(0, 0));
  await settle();
  await shot('d01-today-2x');
  await page.evaluate(() => document.querySelector('.screen').scrollTo(0, 99999));
  await settle(300);
  await shot('d02-today-extras');
  await card('Meditate');
  await page.waitForSelector('.versions');
  await btn(/^More/).click();
  await settle();
  await shot('d03-step-more-versions');
  await back();
  await tab('Toolbox');
  await settle();
  await shot('d04-toolbox');
  await page.getByRole('button', { name: 'Tool 1 (PLACEHOLDER)', exact: true }).click();
  await page.waitForSelector('.sheet');
  await settle();
  await shot('d05-tool-detail');
  await back();
  await tab('Star Jar');
  await settle();
  await shot('d06-star-jar');
  await tab('Today');
  await btn(/End my day/).click();
  await page.waitForSelector('.sheet.eod');
  await settle(550);
  await page.locator('.sheet.eod').getByRole('button', { name: /End my day/ }).click();
  await page.waitForSelector('.visual-btn.wiggle');
  await page.locator('.visual-btn').first().click();
  await page.waitForTimeout(3000);
  await shot('d07-envelope-open');
  await btn(/Done for today/).click().catch(() => {});
  await page.locator('.sheet .back').click().catch(() => {});
  await tab('Me');
  await settle();
  await shot('d08-me');

  // Tester switch forces night / day regardless of the clock (clock is still noon)
  await scrollEnd('.screen');
  await page.getByRole('radio', { name: 'Night' }).click();
  check((await theme()) === 'night', 'tester switch forces night at noon');
  await page.getByRole('radio', { name: 'Day' }).click();
  check((await theme()) === 'day', 'tester switch forces day');
  await page.getByRole('radio', { name: 'Auto' }).click();
  check((await theme()) === 'day', 'auto at noon = day');
  await page.getByRole('radio', { name: 'Night' }).click();
  await settle();
  await shot('n25-me-forced-night');

  // Reload keeps everything; reset works
  await page.reload();
  await page.waitForSelector('.tabbar');
  await tab('Me');
  log('After reload, Me stats:', (await page.locator('.stats').innerText()).replace(/\n+/g, ' | '));
  await scrollEnd('.screen');
  await page.getByRole('button', { name: 'Reset my data' }).click();
  await page.getByRole('button', { name: /Tap again to erase/ }).click();
  log('After reset, Me stats:', (await page.locator('.stats').innerText()).replace(/\n+/g, ' | '));
} finally {
  if (errors.length) { log('PAGE ERRORS:', errors); process.exitCode = 1; }
  await browser.close();
  process.kill(-server.pid);
}
