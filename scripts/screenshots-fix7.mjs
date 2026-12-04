// Bottom nav stays visible as the "toolbar" height changes (390x844 vs 390x760) and after scrolling.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT_DIR || '../screenshots-fix7';
const PORT = 4183;
const URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const PREFS = JSON.stringify({ enabled: true, quietStart: 22, quietEnd: 8, bellsOff: [], dayStart: '08:00', dayEnd: '22:00', onboarded: true });

function navBox(page) {
  return page.locator('.tabbar').evaluate((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      top: r.top, bottom: r.bottom, height: r.height, width: r.width,
      position: cs.position, cssBottom: cs.bottom,
      vvBottom: getComputedStyle(document.documentElement).getPropertyValue('--vv-bottom').trim(),
      viewH: window.innerHeight, viewW: window.innerWidth,
    };
  });
}

function fullyVisible(b, label) {
  const ok = b.position === 'fixed'
    && b.top >= 0
    && b.bottom <= b.viewH + 0.5
    && b.height >= 52
    && b.bottom - b.top > 40;
  check(ok, `${label}: tabbar is position:${b.position} and fully visible in ${b.viewW}x${b.viewH} (top=${b.top.toFixed(1)} bottom=${b.bottom.toFixed(1)} height=${b.height.toFixed(1)} bottom-css=${b.cssBottom} --vv-bottom=${b.vvBottom})`);
  return b;
}

async function run(theme, when) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.route(/supabase\.co/, (r) => r.abort());
  await ctx.addInitScript((p) => {
    localStorage.setItem('stardust-quest-notify-v1', p);
    localStorage.setItem('stardust-quest-notify-banner', '1');
  }, PREFS);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.clock.install({ time: new Date(when) });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.tabbar');
  await page.waitForTimeout(350);

  // meta
  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
  check(!!viewport && viewport.includes('viewport-fit=cover') && viewport.includes('interactive-widget=resizes-content'), `${theme}: viewport meta has viewport-fit=cover and interactive-widget=resizes-content (${viewport})`);

  fullyVisible(await navBox(page), `${theme} 844 before scroll`);

  // Scroll the Today list all the way down (inner overflow), then check again.
  await page.locator('.today-wrap > .screen, .screen.today, .today.screen').first().evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  fullyVisible(await navBox(page), `${theme} 844 after scroll`);
  await page.screenshot({ path: `${OUT}/${theme}-844-after-scroll.png` });

  // Toolbar-shown height: shorter visual viewport, like Edge's buttons taking space.
  await page.setViewportSize({ width: 390, height: 760 });
  await page.waitForTimeout(300);
  fullyVisible(await navBox(page), `${theme} 760 after resize`);
  await page.locator('.today-wrap > .screen, .screen.today, .today.screen').first().evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await page.waitForTimeout(250);
  fullyVisible(await navBox(page), `${theme} 760 after scroll`);
  await page.screenshot({ path: `${OUT}/${theme}-760-after-scroll.png` });

  // The JS inset: a bottom toolbar covering 84px should lift the nav by 84px, still fully on screen.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const lifted = await page.evaluate(() => {
    document.documentElement.style.setProperty('--vv-bottom', '84px');
    const el = document.querySelector('.tabbar');
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, viewH: window.innerHeight };
  });
  check(Math.abs(lifted.bottom - (844 - 84)) < 2 && lifted.top >= 0, `${theme}: --vv-bottom 84px lifts the tabbar above the gap (bottom=${lifted.bottom.toFixed(1)}, expected ${844 - 84})`);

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
