// Check actual compressed frames and continuous timed captions. Visual review
// is separate. A file extension alone does not prove that a film is playable.
const fs = require('node:fs'),
  path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
process.chdir(path.resolve(__dirname, '..'));
const mp4 = 'demo/Gapline.mp4';
function probe(...args) {
  return JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', ...args, '-of', 'json', mp4], { encoding: 'utf8' }),
  );
}
const { streams, format } = probe('-show_format', '-show_streams');
assert.equal(streams.length, 1, 'Silent recording has one video stream');
const s = streams[0],
  duration = Number(format.duration);
assert.equal(s.codec_name, 'h264');
assert.equal(s.pix_fmt, 'yuv420p');
assert.equal(s.width, 1440);
assert.equal(s.height, 810);
assert.equal(s.r_frame_rate, '12/1');
assert(duration >= 120 && duration <= 180);
assert.equal(Number(s.nb_frames), duration * 12);
const raw = fs.readFileSync('demo/Gapline.vtt', 'utf8');
const [head, ...cues] = raw.trim().split(/\r?\n\r?\n/);
assert.equal(head, 'WEBVTT');
const times = (x) => x.split(':').reduce((t, v) => t * 60 + Number(v), 0);
const transcript = fs.readFileSync('demo/TRANSCRIPT.md', 'utf8');
const ass = fs.readFileSync('demo/captions.ass', 'utf8');
const checks = [];
let end = 0,
  maxCps = 0;
for (const [i, entry] of cues.entries()) {
  const [range, ...lines] = entry.split('\n');
  const [a, b] = range.split(' --> ').map(times);
  assert.equal(a, end);
  assert(b > a);
  assert.equal(lines.length, 2);
  assert(lines.every((l) => transcript.includes(l)));
  assert(ass.includes(lines.join('\\N')));
  if (i === 0) assert.equal(lines[0], 'College/University division');
  if (i === cues.length - 1) assert(lines.join(' ').includes('Codex'));
  const cps = lines.join(' ').length / (b - a);
  maxCps = Math.max(maxCps, cps);
  checks.push({ start: a, end: b, charactersPerSecond: +cps.toFixed(1) });
  end = b;
}
assert.equal(duration, end);
assert(maxCps <= 17.1, 'Reading pace too fast');
// FFmpeg must decode the complete file without a single reported error.
execFileSync(
  'ffmpeg',
  [
    '-hide_banner',
    '-v',
    'error',
    '-xerror',
    '-nostdin',
    '-threads',
    '1',
    '-i',
    mp4,
    '-map',
    '0:v:0',
    '-f',
    'null',
    '-',
  ],
  { stdio: 'pipe' },
);
const sha256 = createHash('sha256').update(fs.readFileSync(mp4)).digest('hex');
const report = {
  file: mp4,
  sha256,
  seconds: duration,
  decodedFrames: Number(s.nb_frames),
  codec: s.codec_name,
  pixels: [s.width, s.height],
  silent: true,
  cues: checks.length,
  continuous: true,
  peakCharactersPerSecond: +maxCps.toFixed(1),
  checks,
};
fs.writeFileSync('evidence/film.json', JSON.stringify(report, null, 2) + '\n');
console.log(
  'PASS',
  duration,
  'seconds',
  s.nb_frames,
  'frames',
  checks.length,
  'continuous caption cues',
  sha256,
);
