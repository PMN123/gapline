// Direct palette checks complement axe-core where SVG layering, halos and
// dialog backdrops prevent it from identifying a flat background. These are
// color-pair calculations. They are not pixel tests or compliance claims.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const sources = ['style.css', 'src/map.js', 'tools/film.cjs']
  .map((n) => fs.readFileSync(path.join(root, n), 'utf8').toLowerCase())
  .join('\n');
const samples = [
  ['Dialog text', '5d6c67', 'ffffff'],
  ['Dialog hint on hover', '5d6c67', 'e8ede4'],
  ['Fictional campus badge', '536459', 'fffefa'],
  ['Alder labels on halo', '476052', 'f7f8e9'],
  ['Alder endpoints', '153d34', 'fffef7'],
  ['Alder station letters', 'ffffff', '174f43'],
  ['Lift note', '343e35', 'fffdf5'],
  ['Closed lift note', 'ffffff', '98331c'],
  ['Personal stop names', '153f35', 'ffffff'],
  ['Personal path duration', 'b23d22', 'ffffff'],
  ['Personal path duration when feasible', '165846', 'ffffff'],
  ['Personal place count on dots', '334f43', 'bed3c1'],
  ['Personal place link counts', '57695b', 'fffefa'],
  ['Personal note on dots', '395d4e', 'bed3c1'],
  ['Conflict tag', 'aa371b', 'ffede1'],
  ['Feasible transfer', '106249', 'e6f4e9'],
  ['Open captions', 'fdfffa', '103e33'],
  ['Chapter heading', 'dcf7a6', '103e33'],
];
const linear = (n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
const lum = (hex) =>
  hex
    .match(/../g)
    .reduce((a, c, i) => a + linear(parseInt(c, 16) / 255) * [0.2126, 0.7152, 0.0722][i], 0);
const results = samples.map(([item, fg, bg]) => {
  // libass writes its colors in inverted-alpha, BGR order.
  for (const color of [fg, bg]) {
    assert(
      sources.includes(color) ||
        sources.includes(color.match(/../g).reverse().join('')) ||
        color === 'ffffff',
      color + ' missing in sources',
    );
  }
  const a = lum(fg),
    b = lum(bg),
    v = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  assert(v >= 4.5, item + ' ' + v);
  return { item, ink: '#' + fg, backing: '#' + bg, ratio: Number(v.toFixed(2)) };
});
fs.writeFileSync(path.join(root, 'evidence/contrast.json'), JSON.stringify(results, null, 2) + '\n');
console.log(
  'PASS',
  results.length,
  'color pairs, minimum contrast',
  Math.min(...results.map((x) => x.ratio)),
);
