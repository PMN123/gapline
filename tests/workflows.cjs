// Real controls and local downloads. An interaction count is a repeatable
// walkthrough metric, not a user satisfaction score or a human timing study.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path'),
  fs = require('node:fs');
const root = path.resolve(__dirname, '..');
const file = pathToFileURL(path.join(root, 'index.html')).href;
const artifact = (name) => path.join(root, 'evidence', name);
const { example } = require('../src/model.js');
(async () => {
  const b = await chromium.launch({ args: ['--disable-background-networking', '--disable-gpu'] });
  try {
    const page = await b.newPage({
      offline: true,
      acceptDownloads: true,
      viewport: { width: 1366, height: 850 },
    });
    page.setDefaultTimeout(12000);
    const issues = [],
      completed = [];
    page.on('pageerror', (e) => issues.push(e.message));
    page.on('request', (r) => {
      if (!/^(blob|file|data):/.test(r.url())) issues.push('Unexpected network request');
    });
    page.on('console', (m) => {
      if (m.type() === 'error') issues.push(m.text());
    });
    let actions = 0;
    function record(task, expected) {
      if (expected !== undefined) assert.equal(actions, expected);
      completed.push({ task, actions });
      console.log('PASS', actions, task);
      actions = 0;
    }
    const $ = (s) => page.locator(s);
    const ctl = (name, i) =>
      $('[data-act="' + name + '"]' + (i === undefined ? '' : '[data-id="' + i + '"]'));
    const button = (name, i) =>
      ctl(name, i)
        .click()
        .then(() => actions++);
    const submit = () =>
      $('dialog [type=submit]')
        .click()
        .then(() => actions++);
    const press = async (key) => {
      await page.keyboard.press(key);
      actions++;
    };
    const fill = async (s, v) => {
      await $(s).fill(v);
      actions++;
    };
    const choose = async (s, v) => {
      await $(s).selectOption(v);
      actions++;
    };
    const text = async (s, r) => assert.match(await $(s).innerText(), r, s);
    const shot = (name) =>
      page.screenshot({ path: artifact(name + '.png'), fullPage: true, animations: 'disabled' });
    async function focused(query) {
      assert(
        await $(query).evaluate((el) => {
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return document.activeElement === el && hit && el.contains(hit);
        }),
        'Keyboard focus out of view on ' + query,
      );
    }
    async function bounds() {
      const bad = await page.evaluate(() =>
        [
          'html',
          '.route-title',
          '.route-title h2',
          '.dialog-heading',
          'dialog[open]',
          '.actions',
          '.body',
          '.rows',
          '.entry',
          '.section',
          '.info',
          '#toolbar',
          'nav',
        ].flatMap((s) =>
          [...document.querySelectorAll(s)]
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => [s, el.scrollWidth, el.clientWidth]),
        ),
      );
      assert.deepEqual(bad, []);
    }
    async function dataFile(content) {
      await button('files');
      const [c] = await Promise.all([page.waitForEvent('filechooser'), button('load')]);
      await c.setFiles({ name: 'day.json', mimeType: 'application/json', buffer: Buffer.from(content) });
      actions++;
      await $('dialog').waitFor({ state: 'hidden' });
    }
    async function download(control) {
      const [d] = await Promise.all([page.waitForEvent('download'), control.click()]);
      actions++;
      assert.equal(await d.failure(), null);
      const raw = fs.readFileSync(await d.path(), 'utf8');
      await d.delete();
      return raw;
    }
    async function add(title, node, start, end) {
      await button('add');
      await fill('[name=title]', title);
      await choose('[name=node]', node);
      await fill('[name=start]', start);
      await fill('[name=end]', end);
      await submit();
    }

    await page.goto(file);
    await button('fix');
    await text('#sheet', /4m 5s spare/);
    await shot('repair');
    await submit();
    await text('.tag', /All clear/);
    record('Preview and apply the best Tuesday repair', 2);
    await button('undo');
    await text('.tag', /1 conflict/);
    record('Undo the repair', 1);
    await button('outages');
    await text('#sheet', /4m 25s extra/);
    await text('#sheet', /2 conflicts/);
    await shot('closure');
    await button('simulate', 'lift');
    await text('#detail .route-title', /6m 55s short/);
    await text('.detail-foot', /10:06:55/);
    await button('undo');
    await text('#detail .route-title', /2m 30s short/);
    record('Preview a single lift closure, apply it and restore the day', 3);
    await button('examples');
    await button('example', 'chain');
    await button('fix');
    assert.equal(await $('.change').count(), 2);
    await submit();
    await text('.fix', /3m minimum/);
    record('Open Lab day and apply both section swaps', 4);
    await button('examples');
    await button('example', 'closed');
    await button('fix');
    await text('#sheet', /unlock Physics lab/);
    await press('Escape');
    await button('lock', 1);
    await button('fix');
    await submit();
    await text('.tag', /All clear/);
    await text('.subline', /Step-free/);
    await text('[data-act=settings]', /\(1\)/);
    record('Diagnose the locked lab and recover with the lift still closed', 7);

    await page.reload();
    await button('places');
    await fill('#place0', 'Library');
    await fill('#place1', 'Studio');
    await fill('#minutes0', '12');
    await button('more-path');
    assert.equal(await $('#stairs1').isChecked(), true);
    await fill('#minutes1', '3');
    await submit();
    await add('Study', 'p1', '09:00', '09:50');
    await add('Drawing', 'p2', '10:00', '10:50');
    await text('#detail .route-title', /4m short/);
    await text('.key', /12m/);
    await text('.detail-foot', /10:04/);
    await shot('personal');
    record('Enter two places, two path types and two classes, with stairs excluded', 19);
    await button('settings');
    await $('[name=access]').uncheck();
    actions++;
    await submit();
    await text('#detail .route-title', /5m spare/);
    await text('.detail-foot', /09:55/);
    await button('outages');
    await text('#sheet', /9m extra/);
    await button('simulate', 'r2');
    await text('#detail .route-title', /4m short/);
    record('Allow a stair shortcut, preview its closure and switch to the slower path', 5);
    await button('places');
    await button('more-place');
    await fill('#place2', 'Gym');
    await choose('#b1', 'p3');
    assert.equal(await $('#stairs1').isChecked(), false);
    assert.equal(await $('#minutes1').inputValue(), '');
    assert.equal(await $('.closed').count(), 0);
    await fill('#minutes1', '7');
    await submit();
    await text('[data-act=settings]', /^Route settings$/);
    record('Changing endpoints clears the old duration, closure and stair flag');
    await button('edit', 1);
    await button('add-section');
    assert.equal(await $('[name=start]').last().inputValue(), '');
    assert.equal(await $('[name=end]').last().inputValue(), '');
    await fill('#sections .section:last-child [name=start]', '10:05');
    await fill('#sections .section:last-child [name=end]', '10:55');
    await submit();
    await button('fix');
    await submit();
    await text('.fix', /1m minimum/);
    await button('files');
    const raw = await download(ctl('save'));
    assert.equal(JSON.parse(raw).events[1].options[0].start, 605);
    await page.reload();
    await dataFile(raw);
    await text('#detail .route-title', /1m spare/);
    // The closed file dialog must not leave a second export control.
    assert.equal(await $('[data-act=calendar]').count(), 1);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    actions++;
    await fill('[name=date]', '2027-01-12');
    const ics = await download($('dialog [type=submit]'));
    assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 3);
    assert(ics.includes('DTEND:20270112T100400'));
    assert(ics.includes('DTSTART:20270112T100500'));
    record('Add a genuine alternate time, repair, save, reload and inspect personal calendar blocks');
    await button('places');
    await button('cut-path', 1);
    await focused('#minutes0');
    await button('cut-place', 2);
    await focused('#place1');
    await submit();
    await button('files');
    await button('new-campus');
    await fill('#place0', 'New');
    await fill('#place1', 'new');
    await fill('#minutes0', '12');
    await submit();
    await text('#error', /distinct name/);
    await press('Escape');
    await text('.fix', /1m minimum/);
    record('Removal focus, duplicate name rejection and cancellation preserve the applied day');

    await page.setViewportSize({ width: 320, height: 660 });
    await page.reload();
    const d = example('custom');
    d.name = 'A'.repeat(48);
    d.nodes = Array.from({ length: 12 }, (_, i) => ({ id: 'p' + i, name: 'Lab' + i + 'W'.repeat(43) }));
    d.edges = d.nodes.slice(1).map((n, i) => ({
      id: 'path' + i,
      name: 'Path ' + i,
      a: d.nodes[i].id,
      b: n.id,
      kind: 'path',
      wait: 60,
      meters: 0,
    }));
    d.events = d.nodes.slice(0, 8).map((n, i) => ({
      id: 'e' + i,
      title: 'Workshop' + i + 'H'.repeat(38),
      locked: false,
      options: [{ id: 'now', node: i === 1 ? 'p11' : n.id, start: 480 + i * 60, end: 530 + i * 60 }],
    }));
    await dataFile(JSON.stringify(d));
    await bounds();
    await button('lock', 7);
    await focused('.lock[data-id="7"]');
    await button('leg', 0);
    await focused('#crossing');
    await text('#detail .route-title', /3m short/);
    await button('back');
    await focused('.transfer[data-id="0"]');
    for (const [name, id] of [['places'], ['edit', 7], ['settings'], ['route'], ['fix'], ['outages']]) {
      await button(name, id);
      await bounds();
      await press('Escape');
    }
    record('Narrow phone with eight classes, twelve connected places, long labels and keyboard return');
    await page.reload();
    await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
    await bounds();
    await press('Tab');
    await focused('.skip');
    await press('Enter');
    await press('Tab');
    await focused('.day');
    await press('Enter');
    await press('Tab');
    await focused('dialog [aria-label=Close]');
    await press('Escape');
    await focused('.day');
    await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'none' });
    record('Keyboard skip link, dialog focus return, reduced motion and forced colors');
    assert.deepEqual(issues, []);
    const report = {
      method:
        'Scripted Chromium walkthroughs using visible controls. No human participants. Each click, key press, field fill, selection or file choice counts once. Page setup, fixture construction, reloads and assertions are not counted. Counts describe these scripts, not minimum effort.',
      browser: b.version(),
      completed,
      issues,
    };
    fs.writeFileSync(artifact('workflows.json'), JSON.stringify(report, null, 2) + '\n');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
