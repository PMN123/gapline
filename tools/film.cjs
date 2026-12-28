/*
 * Gapline screen recording. Playwright drives the real local file. The only
 * page overlay is a cursor. The bottom caption strip is composed by FFmpeg.
 * --check exercises the full choreography without writing a film.
 *
 * Each scene is captured before scheduling its frames. Extra motion can be
 * sampled more densely without stealing the final reading pause. Rendering
 * uses a temporary file and replaces a previous video only after validation.
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const assert = require('node:assert/strict');
process.chdir(path.resolve(__dirname, '..'));
const dry = process.argv.includes('--check');
const short = process.argv.includes('--preview');
const fps = 12,
  width = 1440,
  height = 720;
const script = [];
const cue = (seconds, topic, line, run) => script.push({ seconds, topic, line, run });
const use = (name) => '[data-act="' + name + '"]';
const save = 'dialog button[type=submit]',
  close = 'dialog button[aria-label="Close"]';
const gap = (k) => '.transfer[data-id="' + k + '"]';
const example = (id) => '[data-act="example"][data-id="' + id + '"]';
const loc = '[name=node]',
  start = '[name=start]',
  end = '[name=end]';

cue(
  6,
  'GAPLINE',
  'College/University division\nCan you get from algebra to lab in ten minutes?',
  async (p) => {
    await p.verify('.tag', '1 conflict');
    await p.point(gap(0));
  },
);
cue(
  6,
  '01   /   THE GAP',
  'Algebra ends at 09:50. Lab starts at 10:00.\nOn this fictional campus, ten minutes won’t work.',
  async (p) => {
    await p.point('#detail .route-title .status');
  },
);
cue(
  7,
  '01   /   THE GAP',
  'The fastest step-free route includes a 90-second lift wait.\nTravel alone takes 10 minutes and 30 seconds.',
  async (p) => {
    await p.click(use('route'));
    await p.verify('#sheet', '1m 30s wait');
  },
);
cue(
  6,
  '01   /   THE GAP',
  'With two minutes to settle in, the student needs 12½ minutes.\nThe gap is 2½ minutes too short.',
  async (p) => {
    await p.point('.steps li:last-child');
    await p.verify('#sheet', '12m 30s');
  },
);
cue(
  6,
  '01   /   THE GAP',
  'Closing the lift adds 4 minutes and 25 seconds.\nClosing the lab entrance blocks two trips.',
  async (p) => {
    await p.click(close);
    await p.click(use('outages'));
    await p.verify('#sheet', '4m 25s extra');
    await p.verify('#sheet', '2 conflicts');
  },
);
cue(
  6,
  '02   /   OPTIONS',
  'Lock fixed commitments. Add options for the rest.\nThe lab offers two other sections.',
  async (p) => {
    await p.click(close);
    await p.click('.event[data-id="1"]');
  },
);
cue(
  7,
  '02   /   OPTIONS',
  'JavaScript removes closed paths and any excluded stairs.\nDijkstra’s algorithm finds the fastest remaining route.',
  async (p) => {
    await p.click(close);
    await p.click(use('settings'));
  },
);
cue(
  6,
  '02   /   OPTIONS',
  'Two of six schedules work. Gapline checks the whole day\nand ranks the fewest swaps first.',
  async (p) => {
    await p.click(close);
    await p.click(use('fix'));
    await p.verify('#sheet', '2 of 6');
  },
);
cue(
  6,
  '02   /   OPTIONS',
  'Moving lab later fixes the first crossing.\nBut the next one has only three minutes to spare.',
  async (p) => {
    await p.click('[data-act="pick"][data-id="1"]');
    await p.verify('#sheet', '3m spare');
  },
);
cue(
  6,
  '02   /   OPTIONS',
  'Both fixes move one class. Which leaves more time?\nAt Commons, the smallest margin is 4m 5s.',
  async (p) => {
    await p.click('[data-act="pick"][data-id="0"]');
    await p.verify('#sheet', '4m 5s spare');
  },
);
cue(
  6,
  '03   /   APPLY',
  'Check the next route. Every crossing fits.\nApplying the fix only changes this plan.',
  async (p) => {
    await p.click(save);
    await p.click(gap(1));
    await p.verify('.tag', 'All clear');
  },
);
cue(
  7,
  '03   /   APPLY',
  'Export a calendar file with time reserved for each trip and buffer.\nThe remaining minutes stay free.',
  async (p) => {
    await p.click(use('calendar'));
    await p.fill('[name=date]', '2027-01-12');
    const cal = await p.download(save);
    assert.equal((cal.match(/BEGIN:VEVENT/g) || []).length, 7);
  },
);
cue(
  7,
  '04   /   LAB DAY',
  'On Lab day, moving Circuits later would make the student late for Robotics.\nA single swap only moves the problem.',
  async (p) => {
    await p.click(use('examples'));
    await p.click(example('chain'));
    await p.verify('.fix', '2 section swaps');
  },
);
cue(
  6,
  '04   /   LAB DAY',
  'Move both sections ten minutes later.\nOnly one of four timetables works.',
  async (p) => {
    await p.click(use('fix'));
    await p.verify('#sheet', '1 of 4');
  },
);
cue(
  5,
  '04   /   LAB DAY',
  'Now check Circuits to Robotics.\nThere are three minutes to spare.',
  async (p) => {
    await p.click(save);
    await p.click(gap(1));
    await p.verify('#detail .route-title', '3m spare');
  },
);
cue(
  6,
  '05   /   OUTAGE',
  'The lift is out. The open detour takes longer.\nWith the lab locked, no schedule works.',
  async (p) => {
    await p.click(use('examples'));
    await p.click(example('closed'));
    await p.verify('.fix', 'No workable');
  },
);
cue(
  6,
  '05   /   OUTAGE',
  'Gapline shows what stops the day from working.\nThe student decides whether to unlock the lab.',
  async (p) => {
    await p.click(use('fix'));
    await p.verify('#sheet', 'unlock Physics lab');
  },
);
cue(
  6,
  '05   /   OUTAGE',
  'Unlock Physics lab and switch sections. The lift stays closed.\nThe route still avoids stairs.',
  async (p) => {
    await p.click(close);
    await p.click('.lock[data-id="1"]');
    await p.click(use('fix'));
    await p.click(save);
    await p.verify('.tag', 'All clear');
    await p.verify('.subline', 'Step-free');
  },
);
cue(
  8,
  '06   /   MY CAMPUS',
  'For another campus, enter your own places and two-way travel times.\nHere’s a fictional 12-minute estimate from Library to Studio.',
  async (p) => {
    await p.click('#places');
    await p.type('#place0', 'Library');
    await p.type('#place1', 'Studio');
    await p.type('#minutes0', '12');
  },
);
cue(
  7,
  '06   /   MY CAMPUS',
  'Start a personal map. Add a study block ending at 09:50.\nUnknown paths stay unavailable until you add them.',
  async (p) => {
    await p.click(save);
    await p.click(use('add'));
    await p.type('[name=title]', 'Study');
    await p.fill(start, '09:00');
    await p.fill(end, '09:50');
    await p.click(save);
    await p.verify('.event', 'Library');
  },
);
cue(
  7,
  '06   /   MY CAMPUS',
  'A 10:00 class at Studio leaves ten minutes.\nWith the buffer, it takes fourteen. Four minutes short.',
  async (p) => {
    await p.click(use('add'));
    await p.type('[name=title]', 'Drawing');
    await p.select(loc, 'p2');
    await p.fill(start, '10:00');
    await p.fill(end, '10:50');
    await p.click(save);
    await p.verify('#detail .route-title', '4m short');
  },
);
cue(
  7,
  '06   /   MY CAMPUS',
  'Enter a real alternative when one exists. In this example,\na second section starts five minutes later.',
  async (p) => {
    await p.click('.event[data-id="1"]');
    await p.click('#add-section');
    await p.fill('#sections .section:last-child ' + start, '10:05');
    await p.fill('#sections .section:last-child ' + end, '10:55');
    await p.click(save);
    await p.click(use('fix'));
    await p.verify('#sheet', '1m spare');
  },
);
cue(
  7,
  '06   /   MY CAMPUS',
  'One minute to spare. Save a file to edit later.\nGapline runs offline without accounts or tracking.',
  async (p) => {
    await p.click(save);
    await p.click(use('files'));
    const json = JSON.parse(await p.download(use('save')));
    assert.equal(json.events[1].options[0].start, 605);
    await p.verify('.fix', '1m minimum');
  },
);
cue(
  8,
  '07   /   RESULTS',
  'In 320 synthetic days, 44 blocked schedules had a fix.\nJoint search found all 44. A greedy one-change method found 33.',
  async (p) => {
    await p.click(use('examples'));
    await p.click(example('tuesday'));
    const r = JSON.parse(fs.readFileSync('evidence/holdout.json', 'utf8')).total;
    assert.deepEqual([r.days, r.repairableDays, r.solverRepairs, r.greedyRepairs], [320, 44, 44, 33]);
  },
);
cue(
  7,
  '07   /   RESULTS',
  'These results come from synthetic tests.\nCheck actual paths and available sections before enrolling.',
  async (p) => {
    await p.click(use('fix'));
    await p.click(save);
  },
);
cue(
  8,
  'CREDITS',
  'Gapline   ·   JavaScript, HTML, CSS, SVG   ·   Playwright, FFmpeg\nOpenAI Codex generated code, examples, tests, text and this demo.',
  async (p) => {
    await p.verify('.tag', 'All clear');
    await p.park();
  },
);

const total = script.reduce((sum, c) => sum + c.seconds, 0);
assert(total >= 120 && total <= 180, 'Check the required two-to-three-minute duration');
const mmss = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
function captions(dir) {
  const assTime = (t) => '0:' + mmss(t) + '.00',
    vttTime = (t) => '00:' + mmss(t) + '.000';
  let ass = `[Script Info]
ScriptType: v4.00+
PlayResX: 1440
PlayResY: 810
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Topic,Arial,21,&H00A6F7DC,&H00A6F7DC,&H00000000,&H00000000,-1,0,0,0,100,100,1,0,1,0,0,4,44,0,0,1
Style: Copy,Arial,28,&H00FAFFFD,&H00FAFFFD,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,4,304,10,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  let vtt = 'WEBVTT\n\n';
  let transcript =
    '# Gapline walkthrough\n\nCollege/University division. This silent screen recording has open captions. It shows the actual planner with fictional inputs, a highlighted pointer and edited pauses. No live location data or student records appear.\n';
  let time = 0;
  for (const cue of script) {
    const end = time + cue.seconds;
    for (const [style, words] of [
      ['Topic', cue.topic],
      ['Copy', cue.line],
    ]) {
      ass +=
        'Dialogue: 0,' +
        assTime(time) +
        ',' +
        assTime(end) +
        ',' +
        style +
        ',,0,0,0,,{\\pos(' +
        (style === 'Topic' ? 44 : 304) +
        ',765)}' +
        words.replaceAll('\n', '\\N') +
        '\n';
    }
    vtt += vttTime(time) + ' --> ' + vttTime(end) + '\n' + cue.line + '\n\n';
    transcript +=
      '\n**' +
      mmss(time) +
      ' · ' +
      cue.topic.replace(/\s+/g, ' ') +
      '**  \n' +
      cue.line.replace('\n', '  \n') +
      '\n';
    time = end;
  }
  for (const [name, contents] of [
    ['captions.ass', ass],
    ['Gapline.vtt', vtt],
    ['TRANSCRIPT.md', transcript],
  ])
    fs.writeFileSync(path.join(dir, name), contents);
}

async function run() {
  fs.mkdirSync('.work', { recursive: true });
  const dir = fs.mkdtempSync('.work/capture-');
  const output = path.join(dir, 'Gapline.mp4');
  let enc, done, browser;
  try {
    browser = await chromium.launch({ args: ['--disable-gpu', '--disable-background-networking'] });
    const page = await browser.newPage({
      viewport: { width, height },
      offline: true,
      acceptDownloads: true,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (!r.url().startsWith('file:') && !r.url().startsWith('blob:')) errors.push('Nonlocal request');
    });
    page.setDefaultTimeout(10000);
    await page.goto(pathToFileURL(path.resolve('index.html')).href);
    captions(dir);
    if (!dry && !short) {
      const filter =
        'pad=1440:810:0:0:color=0x103e33,drawbox=x=269:y=736:w=2:h=58:c=0x74a28b:t=fill,ass=' +
        dir +
        '/captions.ass';
      enc = spawn(
        'ffmpeg',
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-nostdin',
          '-y',
          '-threads',
          '1',
          '-f',
          'image2pipe',
          '-vcodec',
          'png',
          '-framerate',
          String(fps),
          '-i',
          'pipe:0',
          '-filter_threads',
          '1',
          '-vf',
          filter,
          '-c:v',
          'libx264',
          '-threads',
          '1',
          '-preset',
          'veryfast',
          '-crf',
          '17',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          '-an',
          output,
        ],
        { stdio: ['pipe', 'ignore', 'inherit'] },
      );
      done = once(enc, 'close');
      enc.stdin.on('error', (e) => errors.push(e.message));
    }
    let x = 41,
      y = 370,
      frames = 0,
      scene = [];
    // Hold at most one scene in memory. Avoid duplicating static PNG buffers.
    async function frame(n = 1, pressed = false) {
      let image;
      if (!dry && !short) {
        await page.evaluate(
          ({ x, y, pressed }) => {
            let p = document.getElementById('record-halo');
            if (!p) {
              p = document.createElement('div');
              p.id = 'record-halo';
              p.setAttribute('aria-hidden', 'true');
            }
            const host = document.querySelector('dialog[open]') || document.body;
            if (p.parentNode !== host) host.append(p);
            p.style.cssText =
              'position:fixed;pointer-events:none;z-index:1000;width:32px;height:32px;box-sizing:border-box;transform:translate(-50%,-50%);border-radius:50%;left:' +
              x +
              'px;top:' +
              y +
              'px;border:2px solid #113e2b;background:' +
              (pressed ? '#c8fa65' : '#daf89977') +
              ';box-shadow:0 0 0 2px #fffffabb';
            p.innerHTML =
              '<div style="width:10px;height:10px;background:#103024;margin:9px;border-radius:50%"></div>';
          },
          { x, y, pressed },
        );
        image = await page.screenshot({ animations: 'disabled' });
      }
      for (let i = 0; i < n; i++) scene.push(image);
    }
    const park = async () => {
      x = -45;
      y = 365;
      await page.mouse.move(2, y);
    };
    async function point(s) {
      const target = page.locator(s);
      await target.scrollIntoViewIfNeeded();
      const b = await target.boundingBox();
      assert(
        b && b.y >= 0 && b.y + b.height <= height + 1,
        'Hidden target ' + s + ' ' + JSON.stringify(b),
      );
      const tx = b.x + b.width * 0.58,
        ty = b.y + b.height * 0.54;
      const x0 = x,
        y0 = y;
      const steps = dry || short ? 1 : 6;
      for (let i = 1; i <= steps; i++) {
        const v = 0.5 - 0.5 * Math.cos((Math.PI * i) / steps);
        x = x0 + (tx - x0) * v;
        y = y0 + (ty - y0) * v;
        await page.mouse.move(x, y);
        await frame();
      }
    }
    async function click(s) {
      await point(s);
      assert(
        await page
          .locator(s)
          .evaluate((el, { x, y }) => el.contains(document.elementFromPoint(x, y)), { x, y }),
        'Occluded target ' + s,
      );
      await page.mouse.down();
      await frame(2, true);
      await page.mouse.up();
      await frame(4);
    }
    async function type(s, val) {
      await click(s);
      for (const letter of val) {
        await page.keyboard.type(letter);
        await frame();
      }
    }
    async function fill(s, val) {
      await point(s);
      await page.locator(s).fill(val);
      await frame(6);
    }
    async function select(s, val) {
      await point(s);
      await page.locator(s).selectOption(val);
      await frame(5);
    }
    async function verify(s, text) {
      assert((await page.locator(s).innerText()).includes(text), 'Expected ' + text + ' in ' + s);
    }
    async function download(s) {
      const [d] = await Promise.all([page.waitForEvent('download'), click(s)]);
      assert.equal(await d.failure(), null);
      const contents = fs.readFileSync(await d.path(), 'utf8');
      await d.delete();
      return contents;
    }
    for (const [i, c] of script.entries()) {
      scene = [];
      await frame(3);
      await c.run({ point, click, verify, type, fill, select, download, park });
      if (i === 0 || i === 1 || i === 3) await frame(12);
      if (
        !dry &&
        !short &&
        !(await page.locator('dialog').isVisible()) &&
        (await page.locator('#toast').isVisible()) &&
        !(await page.locator('#toast').innerText()).includes('Download')
      ) {
        // Show the real confirmation briefly, then hold the unobstructed view.
        await frame(9);
        await page.locator('#toast').waitFor({ state: 'hidden', timeout: 6000 });
      }
      await park();
      await page.waitForTimeout(dry ? 25 : 175);
      await frame();
      if (short)
        await page.screenshot({
          path: '.work/cue-' + String(i + 1).padStart(2, '0') + '.png',
          animations: 'disabled',
        });
      const budget = c.seconds * fps;
      const move = Math.min(scene.length, budget - 18);
      for (let k = 0; k < budget; k++) {
        // Sample the entire gesture, including its last frame, even if the
        // user interaction required more steps than the scene originally had.
        const index = k >= move ? scene.length - 1 : Math.round((k * (scene.length - 1)) / (move - 1));
        if (enc && !enc.stdin.write(scene[index])) await once(enc.stdin, 'drain');
        frames++;
      }
      assert.deepEqual(errors, []);
      console.log('Cue', i + 1, '/', script.length, mmss(frames / fps), c.topic);
    }
    assert.equal(frames, total * fps);
    if (enc) {
      enc.stdin.end();
      assert.equal((await done)[0], 0);
      const probe = JSON.parse(
        execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', output], {
          encoding: 'utf8',
        }),
      ).streams[0];
      assert.equal(probe.codec_name, 'h264');
      assert.equal(probe.nb_frames, String(frames));
      assert.equal(Number(probe.duration), total);
      fs.mkdirSync('demo', { recursive: true });
      for (const f of ['captions.ass', 'Gapline.vtt', 'TRANSCRIPT.md', 'Gapline.mp4'])
        fs.renameSync(path.join(dir, f), path.join('demo', f));
    }
    console.log(
      'PASS',
      dry ? 'dry run' : short ? 'preview' : 'film',
      frames,
      'frames',
      total,
      'seconds',
    );
  } finally {
    if (enc && enc.exitCode === null) {
      enc.stdin.destroy();
      enc.kill('SIGKILL');
      await done.catch(() => {});
    }
    if (browser) await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
