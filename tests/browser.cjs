// Exercise the same file:// entry point a student opens. No internal state
// injection, local web server, account, system calendar or network required.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path'),
  fs = require('node:fs');
const home = path.resolve(__dirname, '..');
const entry = pathToFileURL(path.join(home, 'index.html')).href;
const evidence = (file) => path.join(home, 'evidence', file);
const { parse } = require('../src/model.js');
const checks = [];
(async () => {
  const browser = await chromium.launch({ args: ['--disable-gpu', '--disable-background-networking'] });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 920 },
      acceptDownloads: true,
      offline: true,
    });
    const errors = [],
      requests = [];
    page.setDefaultTimeout(12000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('request', (r) => {
      if (!/^(file|blob|data):/.test(r.url())) requests.push(r.url());
    });
    const $ = (s) => page.locator(s);
    const action = (name, id) =>
      $('[data-act="' + name + '"]' + (id === undefined ? '' : '[data-id="' + id + '"]'));
    const click = (name, id) =>
      name === 'close'
        ? page.getByRole('button', { name: 'Close', exact: true }).click()
        : action(name, id).click();
    const submit = () => $('dialog button[type=submit]').click();
    const field = (name) => $('[name="' + name + '"]');
    const has = async (s, regex) => assert.match(await $(s).innerText(), regex, s);
    const focusIs = async (s) =>
      assert(await $(s).evaluate((e) => document.activeElement === e), 'Focus expected on ' + s);
    const snap = async (file) =>
      page.screenshot({ path: evidence(file + '.png'), fullPage: true, animations: 'disabled' });
    function pass(label) {
      checks.push(label);
      console.log('PASS', label);
    }
    async function noOverflow() {
      const bad = await page.evaluate(() =>
        [
          'html',
          'dialog[open]',
          '.body',
          '.rows',
          '.info',
          '.fix',
          '.controls',
          '.transfer',
          '.key',
          'nav',
        ].flatMap((sel) =>
          Array.from(document.querySelectorAll(sel))
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => [sel, el.scrollWidth, el.clientWidth]),
        ),
      );
      assert.deepEqual(bad, []);
    }
    async function exportFile(btn) {
      const [file] = await Promise.all([page.waitForEvent('download'), btn.click()]);
      assert.equal(await file.failure(), null);
      const text = fs.readFileSync(await file.path(), 'utf8');
      await file.delete();
      return text;
    }
    async function openFile(text) {
      await click('files');
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), click('load')]);
      await chooser.setFiles({
        name: 'test.json',
        mimeType: 'application/json',
        buffer: Buffer.from(text),
      });
    }
    async function add(title, node, start, end) {
      await click('add');
      await field('title').fill(title);
      await field('node').selectOption(node);
      await field('start').fill(start);
      await field('end').fill(end);
      await submit();
      await $('dialog').waitFor({ state: 'hidden' });
    }
    await page.goto(entry);
    await has('#timeline', /1 section swap/);
    await has('#detail .route-title', /2m 30s short/);
    await has('.key', /10m 30s/);
    await noOverflow();
    await snap('desktop');
    await click('route');
    await has('#sheet', /1m 30s wait/);
    await has('#sheet', /12m 30s/);
    await page.keyboard.press('Escape');
    await focusIs('#detail [data-act=route]');
    await click('leg', 1);
    await has('#detail .route-title', /13m spare/);
    await click('leg', 0);
    await click('expand');
    await has('#sheet', /A Birch Hall/);
    await has('#sheet', /Stairs excluded/);
    await has('#sheet', /Places and connections/);
    await click('close');
    pass('Default crossing, path arithmetic, gap selection, expanded map and Escape');
    await click('files');
    await click('calendar');
    await has('#sheet', /resolve all conflicts/);
    await click('close');
    await click('fix');
    await has('#sheet', /2 of 6/);
    await has('.change strong', /Commons/);
    await click('pick', 1);
    await focusIs('.picks [aria-pressed=true]');
    await has('.change strong', /10:10.*East Lab/);
    await click('pick', 0);
    await submit();
    await has('.tag', /All clear/);
    await has('.fix', /4m 5s/);
    await focusIs('.event[data-id="0"]');
    await click('calendar');
    await field('date').fill('2027-01-12');
    const calendar = await exportFile($('button[type=submit]'));
    assert.equal(calendar.match(/BEGIN:VEVENT/g).length, 7);
    assert(calendar.includes('DTSTART:20270112T095000\r\nDTEND:20270112T095455'));
    assert(calendar.includes('LOCATION:Commons (demo campus)'));
    await click('undo');
    await has('.tag', /1 conflict/);
    pass('Unresolved export blocked, ranked preview, apply, real .ics bytes and undo');
    await click('settings');
    await field('access').uncheck();
    await submit();
    await has('#detail .route-title', /55s spare/);
    await has('.subline', /Stairs allowed/);
    await click('route');
    await has('#sheet', /Bridge stairs/);
    await click('close');
    await click('settings');
    await field('access').check();
    await field('edge4').check();
    await submit();
    await has('#detail .route-title', /No route/);
    await click('undo');
    pass('Step-free mode, stairs route, closure and disconnected path');
    await click('examples');
    await click('example', 'chain');
    await has('.fix', /2 section swaps/);
    await click('fix');
    assert.equal(await $('.change').count(), 2);
    await has('#sheet', /1 of 4/);
    await submit();
    await has('.fix', /3m minimum/);
    await click('examples');
    await click('example', 'closed');
    await click('fix');
    await has('#sheet', /unlock Physics lab/);
    await click('close');
    await click('lock', 1);
    await has('.fix', /1 section swap/);
    await focusIs('.lock[data-id="1"]');
    await click('fix');
    await submit();
    await has('.tag', /All clear/);
    pass('Coupled two-section change and lock explanation with a closed lift');
    await click('places');
    await $('#place0').fill('Library & court');
    await $('#place1').fill('Studio');
    await submit();
    assert.equal(await $('#minutes0').inputValue(), '');
    assert(await $('#minutes0').evaluate((el) => !el.checkValidity()));
    await $('#minutes0').fill('9');
    await click('more-place');
    await $('#place2').fill('Hall');
    await click('more-path');
    await $('#minutes1').fill('3');
    await $('#a1').selectOption('p2');
    assert.equal(await $('#minutes1').inputValue(), '');
    await $('#minutes1').fill('3');
    await submit();
    await has('.empty', /Add class/);
    await add('Studio hour', 'p1', '09:00', '09:50');
    await add('Meeting', 'p3', '10:00', '11:00');
    await has('#detail .route-title', /4m short/);
    await click('route');
    await has('#sheet', /14m/);
    await click('close');
    await click('edit', 1);
    await click('add-section');
    await $('[name=start]').nth(1).fill('10:05');
    await $('[name=end]').nth(1).fill('11:05');
    await submit();
    await click('fix');
    await submit();
    await has('#detail .route-title', /1m spare/);
    await click('settings');
    await has('.closure', /Library & court ↔ Studio/);
    await field('edge0').check();
    await submit();
    await has('#detail .route-title', /No route/);
    await click('places');
    await has('#sheet', /Closed in route settings/);
    await click('cut-place', 0);
    await has('#error', /Remove the paths/);
    await click('close');
    await click('undo');
    pass('Personal map required times, multi-hop route, edited section, closure and deletion guard');
    await click('rename');
    await field('name').fill('Seminar <sample> & studio');
    await submit();
    await click('files');
    const data = await exportFile(action('save'));
    assert.equal(parse(data).name, 'Seminar <sample> & studio');
    await click('files');
    await click('empty');
    await has('.empty', /Add class/);
    await openFile(data);
    await $('dialog').waitFor({ state: 'hidden' });
    await has('h1', /Seminar <sample> & studio/);
    assert.equal(await $('h1 sample').count(), 0);
    await has('#detail .route-title', /1m spare/);
    for (const value of ['{}', 'not JSON', 'x'.repeat(131073)]) {
      await openFile(value);
      await $('#error').waitFor({ state: 'visible' });
      await click('close');
      await has('#detail .route-title', /1m spare/);
    }
    await click('edit', 1);
    await action('remove-section').last().click();
    await submit();
    await click('edit', 0);
    await click('delete', 0);
    await has('.card-top', /1 class · 0 transfers/);
    pass('Plan save, clear, reload, literal markup, bad imports retain state, remove section and class');
    await page.reload();
    for (const width of [1440, 1280, 930, 821, 820, 620, 390, 360, 320]) {
      await page.setViewportSize({ width, height: width === 1280 ? 720 : 844 });
      await noOverflow();
      if (width === 390) {
        await page.reload();
        await snap('mobile');
      }
      for (const [name, id] of [['fix'], ['settings'], ['places'], ['edit', 1], ['files']]) {
        await click(name, id);
        await noOverflow();
        await page.keyboard.press('Escape');
      }
    }
    pass(
      'No horizontal overflow across nine widths from 320 to 1440 px in five dialogs and the main view',
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await click('fix');
    await submit();
    await has('.tag', /All clear/);
    await click('undo');
    await click('leg', 2);
    await has('#detail .route-title', /6m 55s spare/);
    await page.reload();
    await action('fix').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await focusIs('[aria-label="Close"]');
    await page.keyboard.press('Escape');
    await focusIs('[data-act=fix]');
    pass('Mobile repair and undo, transfer inspection, keyboard modal return');
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    pass('No page errors, console errors or external requests while offline');
    const report = {
      method: 'Scripted checks, not a human study',
      entry: 'file:///…/index.html',
      browser: 'Chromium ' + browser.version(),
      playwright: require('playwright/package.json').version,
      checks,
      errors,
      requests,
    };
    fs.writeFileSync(evidence('browser.json'), JSON.stringify(report, null, 2) + '\n');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
