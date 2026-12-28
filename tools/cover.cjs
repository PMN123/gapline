// Devpost cover and video poster. Render the working app's own fictional
// campus illustration and use the status computed from the default plan.
const { chromium } = require('playwright');
const path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
process.chdir(path.resolve(__dirname, '..'));
(async () => {
  const b = await chromium.launch({ args: ['--disable-gpu', '--disable-background-networking'] });
  try {
    const page = await b.newPage({ offline: true, viewport: { width: 1500, height: 1000 } });
    await page.goto(pathToFileURL(path.resolve('index.html')).href);
    const map = await page.locator('.map>svg').evaluate((el) => el.outerHTML);
    const marker = fs.readFileSync('mark.svg', 'utf8');
    const margin = await page.locator('#detail .status').innerText();
    assert.equal(margin.trim(), '2m 30s short');
    const cover = await b.newPage({ offline: true, viewport: { width: 1500, height: 1000 } });
    await cover.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Gapline</title>
  <style>
  *{box-sizing:border-box}
  body{margin:0;background:#113e33;color:#fdfdf1;font-family:-apple-system,BlinkMacSystemFont,Arial,sans-serif;padding:78px 88px}
  .brand{font-size:126px;letter-spacing:-7px;font-weight:720;line-height:1;display:flex;align-items:center;gap:28px}
  .brand svg{width:124px;height:124px;outline:3px solid #91b999;border-radius:37px}
  .top{display:flex;justify-content:space-between;align-items:center}
  .question{font-weight:590;font-size:51px;line-height:1.1;letter-spacing:-2px;color:#dcf7a6;text-align:right}
  .scene{margin-top:65px;position:relative;border-radius:48px;background:#eff5df;overflow:hidden;height:646px;box-shadow:0 20px 34px #092a2770}
  .scene svg{display:block;width:100%;position:absolute;top:50%;transform:translateY(-50%)}
  .caption{position:absolute;background:#fffffa;border:2px solid #dadfd2;bottom:27px;right:27px;padding:23px 34px;border-radius:27px;font-size:35px;font-weight:600;color:#193e34;box-shadow:0 4px 14px #24423020}
  .caption strong{color:#aa371b}.caption span{margin:0 14px;color:#728479}
  </style><div class="top"><div class="brand">${marker}Gapline</div>
  <div class="question">Can you make<br>the next class?</div></div>
  <div class="scene">${map}<div class="caption">10m gap<span>·</span><strong>${margin}</strong></div></div></html>`);
    await cover.screenshot({ path: 'demo/cover.png' });
    await page.screenshot({ path: 'demo/poster.png', clip: { x: 0, y: 0, width: 1500, height: 844 } });
    console.log('PASS cover and poster');
  } finally {
    await b.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
