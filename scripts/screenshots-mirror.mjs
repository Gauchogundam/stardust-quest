// Mirror persona walkthrough + imported tools. Needs: npm run build.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-mirror';
const PORT = 4178;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });

async function run(label, when) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.route(/supabase\.co/, (r) => r.abort());
  await ctx.addInitScript((p) => { localStorage.setItem('stardust-quest-notify-v1', p); }, PREFS);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  const settle = (ms = 350) => page.waitForTimeout(ms);
  const shot = (n) => page.screenshot({ path: `${OUT}/${label}-${n}.png` });
  await page.clock.setFixedTime(new Date(when));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.path');
  await settle();

  // Open from the Mirror step
  await page.locator('.step-main', { hasText: 'Transformation' }).click();
  await settle();
  check((await page.getByText('Build your persona').count()) >= 1, `${label}: Mirror step offers Build your persona`);
  await shot('00-mirror-step');
  await page.getByRole('button', { name: 'Start building' }).click();
  await settle();

  // 0 name
  check((await page.getByRole('button', { name: 'Next' }).isDisabled()), `${label}: Next disabled until a name`);
  await page.getByLabel('Name', { exact: true }).fill('Nova');
  await shot('01-name');
  await page.getByRole('button', { name: 'Next' }).click();
  await settle();
  // 1 abilities
  await page.getByRole('button', { name: 'Calm breath' }).click();
  await page.getByRole('button', { name: 'Bright spark' }).click();
  await page.getByRole('button', { name: 'Big heart' }).click();
  await page.getByRole('button', { name: 'Deep rest' }).click(); // 4th ignored
  check((await page.locator('.pick.on').count()) === 3, `${label}: max 3 abilities`);
  await shot('02-abilities');
  await page.getByRole('button', { name: 'Next' }).click();
  await settle();
  // 2 look
  await page.getByRole('button', { name: 'Face 🦊' }).click();
  await page.getByRole('button', { name: 'Colour #e07aa8' }).click();
  await page.getByRole('button', { name: 'Extra 🔮' }).click();
  await shot('03-look');
  await page.getByRole('button', { name: 'Next' }).click();
  await settle();
  // Back goes one step (browser Back)
  await page.goBack();
  await settle();
  check((await page.getByText('Choose a look').count()) === 1, `${label}: browser Back returns to the look step`);
  await page.getByRole('button', { name: 'Next' }).click();
  await settle();
  // 3 problem list
  await shot('04-problems');
  await page.getByRole('button', { name: 'Overwhelm' }).click();
  await page.waitForTimeout(250); // mid flip
  await shot('05-flipping');
  await page.waitForTimeout(900);
  await shot('06-flipped');
  check((await page.getByText('Calm, one thing at a time').isVisible()), `${label}: card flips to the opposite`);
  // Pick another, then yes
  await page.getByRole('button', { name: 'Pick another' }).click();
  await settle();
  check((await page.locator('.problem').count()) === 10, `${label}: Pick another returns to the list`);
  await page.getByRole('button', { name: 'Putting things off' }).click();
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Yes' }).click();
  await settle();
  // 4 summary
  await shot('07-summary');
  check((await page.getByText('Easy momentum').count()) >= 1, `${label}: goal feeling saved on summary`);
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await settle(700);
  check((await page.locator('.persona-flow').count()) === 0, `${label}: walkthrough closed`);
  check((await page.getByText('Edit persona').count()) === 1, `${label}: Mirror step shows persona card`);
  await shot('08-mirror-after');
  // Back from the step goes to Today (not back into the walkthrough)
  await page.goBack();
  await settle();
  check((await page.locator('.persona-flow').count()) === 0 && (await page.locator('.path').count()) === 1, `${label}: Back from step lands on Today, not the walkthrough`);

  // stored
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('stardust-quest:v1')).persona);
  check(saved.complete && saved.name === 'Nova' && saved.goalFeeling === 'Easy momentum', `${label}: saved in localStorage ${JSON.stringify(saved.goalFeeling)}`);

  // Me: edit later
  await page.locator('.tabbar button', { hasText: 'Me' }).click();
  await settle();
  check((await page.locator('.persona-card', { hasText: 'Nova' }).count()) === 1, `${label}: persona card on Me`);
  await shot('09-me');
  await page.getByRole('button', { name: 'Edit persona' }).click();
  await settle();
  await page.getByLabel('Name', { exact: true }).fill('Nova Rae');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Feeling blocked' }).click();
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Yes' }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await settle(700);
  check((await page.locator('.persona-card', { hasText: 'Nova Rae' }).count()) === 1 && (await page.getByText('Flow').count()) >= 1, `${label}: edit from Me saved (name + new goal)`);
  await page.goBack();
  await settle();
  check((await page.locator('.persona-flow').count()) === 0, `${label}: Back after editing does not reopen the walkthrough`);

  // Tools
  await page.locator('.tabbar button', { hasText: 'Toolbox' }).click();
  await settle();
  const sel = await page.getByLabel('Tools that help with').inputValue();
  check(sel === 'blocks', `${label}: Toolbox focuses on the chosen belief (${sel})`);
  check((await page.locator('.group-title', { hasText: 'For: Feeling blocked' }).count()) === 1, `${label}: matching group first`);
  check((await page.locator('.group-title', { hasText: 'More tools' }).count()) === 1, `${label}: the rest stay reachable`);
  const total = await page.locator('.tool-card').count();
  console.log(`${label}: tool cards shown`, total);
  await shot('10-tools-focus');
  await page.getByLabel('Tools that help with').selectOption('any');
  await settle();
  await shot('11-tools-all');
  await page.getByLabel('Tools that help with').selectOption('blocks');
  // open a tool and mark done
  await page.locator('.tool-main').first().click();
  await settle();
  await shot('12-tool-detail');
  await page.getByRole('button', { name: /Pin every day|Pin/ }).first().click().catch(() => {});
  await settle();
  const markable = await page.getByRole('button', { name: /Mark as done/ }).count();
  if (!markable) {
    // add to today first so Mark as done is available
    await page.getByRole('button', { name: /Add to today/ }).click();
    await settle();
  }
  await page.getByRole('button', { name: /Mark as done/ }).click();
  await settle();
  check((await page.locator('.success').count()) === 1, `${label}: Mark as done still works on a tool page`);
  await shot('13-tool-done');
  await ctx.close();
}

try {
  await run('day', '2026-12-03T12:00:00');
  await run('night', '2026-12-03T23:00:00');
} finally {
  try { process.kill(-server.pid); } catch {}
  await browser.close();
}
check(errors.length === 0, `no page errors ${errors.join(' | ')}`);
