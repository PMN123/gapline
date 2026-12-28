const { chromium } = require('playwright');
const path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, 'demo', name), 'utf8');
const cues = read('Gapline.vtt')
  .trim()
  .split(/\r?\n\r?\n/)
  .slice(1);
const srt = read('Gapline.srt').replaceAll('\r', '').trim().split('\n\n');
assert.deepEqual(
  srt,
  cues.map((c, i) => String(i + 1) + '\n' + c.replace(/(\d\d)\.(\d{3})/g, '$1,$2')),
);
(async () => {
  const browser = await chromium.launch({ args: ['--disable-gpu', '--disable-background-networking'] });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1400, height: 930 } });
    const issues = [];
    page.on('pageerror', (e) => issues.push(e.message));
    page.on('request', (r) => {
      if (!r.url().startsWith('file:')) issues.push('Remote resource');
    });
    await page.goto(pathToFileURL(path.join(root, 'demo/watch.html')).href);
    page.setDefaultTimeout(12000);
    const video = page.locator('video');
    await page.waitForFunction(() => document.querySelector('video').readyState >= 1);
    assert.equal(await video.evaluate((v) => v.duration), 170);
    const links = page.locator('ol button');
    assert.equal(await links.count(), cues.length);
    const check = async (i) => {
      const btn = links.nth(i);
      const seconds = Number(await btn.getAttribute('data-at'));
      assert(
        (await btn.innerText())
          .replace(/\s+/g, ' ')
          .includes(cues[i].split('\n').slice(1).join(' ').replace(/\s+/g, ' ')),
      );
      await btn.focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction((t) => {
        const v = document.querySelector('video');
        return (
          !v.paused &&
          v.currentTime > t + 0.12 &&
          v.currentTime < t + 5 &&
          v.videoWidth === 1440 &&
          v.videoHeight === 810 &&
          v.readyState >= 2
        );
      }, seconds);
      await video.evaluate((v) => v.pause());
      assert.equal(await btn.getAttribute('aria-current'), 'time');
      return seconds;
    };
    const tested = [await check(0), await check(18), await check(cues.length - 1)];
    await page.setViewportSize({ width: 360, height: 800 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole('link', { name: /Open planner/ }).click();
    assert.equal(await page.locator('.event').count(), 4);
    assert.deepEqual(issues, []);
    const report = {
      entry: 'demo/watch.html',
      method: 'Offline Chromium playback and keyboard seek',
      browser: browser.version(),
      seconds: 170,
      seekSeconds: tested,
      cues: cues.length,
      srtMatchesVtt: true,
      issues,
    };
    fs.writeFileSync(path.join(root, 'evidence/player.json'), JSON.stringify(report, null, 2) + '\n');
    console.log('PASS player', tested, 'seconds, mobile width, SRT parity and planner link');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
