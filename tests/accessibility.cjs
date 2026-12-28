// Automated checks are one signal. Keyboard and workflow tests live beside this
// harness. No automated result certifies a building or a product as accessible.
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const axe = require('axe-core');
const root = path.resolve(__dirname, '..');
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const report = {
  method: 'Offline automated DOM scans, no human study',
  engine: 'axe-core ' + axe.version,
  tags,
  views: [],
};
(async () => {
  const b = await chromium.launch({ args: ['--disable-gpu', '--disable-background-networking'] });
  try {
    const page = await b.newPage({ offline: true, viewport: { width: 1280, height: 850 } });
    report.browser = 'Chromium ' + b.version();
    await page.addInitScript({ content: axe.source });
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
    page.setDefaultTimeout(12000);
    const click = (name, id) =>
      page.click('[data-act="' + name + '"]' + (id !== undefined ? '[data-id="' + id + '"]' : ''));
    const close = () => page.keyboard.press('Escape');
    async function scan(label) {
      await page.waitForTimeout(170);
      const result = await page.evaluate(async (tags) => {
        const r = await window.axe.run(document, {
          runOnly: { type: 'tag', values: tags },
          resultTypes: ['violations', 'incomplete'],
        });
        return {
          passes: r.passes.length,
          needsManualReview: r.incomplete.map((i) => i.id),
          incompleteElements: [
            ...new Set(
              r.incomplete.flatMap((i) =>
                i.nodes.flatMap((n) =>
                  n.target.map((t) => {
                    try {
                      return document.querySelector(t)?.tagName || 'unknown';
                    } catch {
                      return 'unknown';
                    }
                  }),
                ),
              ),
            ),
          ],
          violations: r.violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            nodes: v.nodes.map((n) => [n.target, n.failureSummary]),
          })),
        };
      }, tags);
      console.log(label, result.violations.length, result.needsManualReview.join(','));
      if (result.violations.length) console.log(JSON.stringify(result.violations).slice(0, 600));
      report.views.push({ label, width: page.viewportSize().width, ...result });
    }
    await scan('Tuesday');
    for (const [act, i] of [
      ['route'],
      ['outages'],
      ['fix'],
      ['edit', 1],
      ['settings'],
      ['files'],
      ['help'],
      ['examples'],
      ['expand'],
      ['places'],
    ]) {
      await click(act, i);
      await scan(act);
      await close();
    }
    await click('fix');
    await page.click('[type=submit]');
    await scan('Repaired day');
    await click('calendar');
    await scan('Calendar');
    await close();
    await page.setViewportSize({ width: 360, height: 800 });
    await page.reload();
    await scan('Phone schedule');
    await click('places');
    await scan('Phone campus editor');
    await page.fill('#place0', 'North Hall');
    await page.fill('#place1', 'South Hall');
    await page.fill('#minutes0', '12');
    await page.click('dialog [type=submit]');
    await scan('Phone personal map');
    for (const [title, node, start, end] of [
      ['Study', 'p1', '09:00', '09:50'],
      ['Studio', 'p2', '10:00', '10:50'],
    ]) {
      await click('add');
      await page.fill('[name=title]', title);
      await page.selectOption('[name=node]', node);
      await page.fill('[name=start]', start);
      await page.fill('[name=end]', end);
      await page.click('dialog [type=submit]');
    }
    await scan('Personal conflict');
    await click('fix');
    await scan('Explanation');
    await close();
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto(pathToFileURL(path.join(root, 'demo/watch.html')).href);
    await scan('Captioned video and interactive transcript');
    report.issues = report.views.reduce((n, v) => n + v.violations.length, 0);
    assert.equal(report.issues, 0, 'Resolve the reported automated accessibility issues');
    fs.writeFileSync(
      path.join(root, 'evidence/accessibility.json'),
      JSON.stringify(report, null, 2) + '\n',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
