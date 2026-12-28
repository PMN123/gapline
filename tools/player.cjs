// Build a keyboard-navigable offline player from the same VTT timings as
// the movie. Browsers can block subtitle fetches from file:// URLs, so the
// transcript is embedded as HTML. Its buttons also work when playback pauses.
const fs = require('node:fs'),
  path = require('node:path');
process.chdir(path.resolve(__dirname, '..'));
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const raw = fs
  .readFileSync('demo/Gapline.vtt', 'utf8')
  .trim()
  .split(/\r?\n\r?\n/)
  .slice(1);
const cues = raw.map((cue) => {
  const [range, ...lines] = cue.split(/\r?\n/);
  const start = range.split(' --> ')[0];
  return {
    range,
    lines,
    start: start.slice(3, 8),
    seconds: start.split(':').reduce((sum, t) => sum * 60 + Number(t), 0),
  };
});
const srt =
  cues
    .map(({ range, lines }, i) => [i + 1, range.replaceAll('.', ','), ...lines].join('\r\n'))
    .join('\r\n\r\n') + '\r\n';
fs.writeFileSync('demo/Gapline.srt', srt);
const transcript = cues
  .map(
    ({ start, lines, seconds }) =>
      `<li><button data-at="${seconds}"><time datetime="PT${seconds}S">${start}</time><span>${lines.map(escape).join(' ')}</span></button></li>`,
  )
  .join('\n');
const document = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; media-src 'self'; base-uri 'none'; object-src 'none'; connect-src 'none'">
<title>Gapline · Watch the campus planner</title>
<link rel="icon" href="../mark.svg">
<style>
*{box-sizing:border-box}body{margin:0;color:#193c31;background:#f7f7f0;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif}
header,main{width:min(1450px,94%);margin:0 auto}header,section nav,.wordmark{display:flex;align-items:center;gap:15px}
header{justify-content:space-between;padding:22px 0;border-bottom:1px solid #d6dbd1}
.wordmark{gap:10px;font-size:24px;letter-spacing:-.8px}h1{font-size:clamp(28px,3vw,44px);margin:24px 0 6px;line-height:1.1;letter-spacing:-.045em}
.grid{display:grid;grid-template-columns: minmax(0,2.65fr) minmax(310px,1fr);gap:20px;align-items:start;margin:25px 0}
a{color:#185640;font-weight:600;text-underline-offset:4px}
header a{padding:9px 15px;background:#184b3d;color:white;text-decoration:none;border-radius:10px}
a:focus-visible,button:focus-visible,video:focus-visible{outline:3px solid #205ea4;outline-offset:2px}
video{width:100%;display:block;border-radius:16px;background:#162f28;aspect-ratio:16 / 9}
section nav{flex-wrap:wrap;padding:17px 4px;gap:12px 20px;font-size:14px}
h2{margin:0;font-size:21px;letter-spacing:-.4px}p{margin:5px 0;color:#506459}
article{border:1px solid #d0dccc;border-radius:16px;background:#fff;overflow:hidden}
.intro{padding:16px 20px 10px}article p{font-size:14px}
ol{padding:5px 10px;margin:0;list-style:none;overflow:auto;max-height:clamp(380px,38vw,560px);scroll-padding-block:10px}
li+li{border-top:1px solid #edf0eb}
button{font:inherit;display:flex;text-align:left;gap:13px;padding:13px 12px;background:white;color:inherit;border:none;border-radius:8px;width:100%;cursor:pointer;font-size:15px}
time{color:#24513e;font-weight:700;font-variant-numeric:tabular-nums}
button[aria-current]{background:#e5f3d9}button:hover{background:#edf2e8}
@media(max-width:940px){.grid{display:block}section nav{margin-bottom:8px}header{padding:16px 0}.wordmark{font-size:21px}ol{max-height:54vh}header a{font-size:14px}}
@media(max-width:500px){button{gap:8px;padding:12px 6px}section nav{font-size:13px}h1{margin:18px 0 10px}.grid{margin-top:16px}.wordmark img{width:30px}}
</style>
</head>
<body>
<header><strong class="wordmark"><img src="../mark.svg" width="35" height="35" alt="">Gapline</strong><a href="../index.html">Open planner →</a></header>
<main>
<h1>Can you make the next class?</h1>
<p>College/University division · Silent walkthrough with on-screen captions · 2 min 50 sec</p>
<div class="grid">
<section aria-label="Demonstration">
<video controls playsinline preload="metadata" poster="poster.png" src="Gapline.mp4" aria-label="Gapline demonstration with open captions" aria-describedby="description">Open Gapline.mp4 in your video player.</video>
<nav aria-label="Video files"><a href="Gapline.mp4">Open MP4</a><a download href="Gapline.vtt">WebVTT captions</a><a download href="Gapline.srt">SRT captions</a><a href="TRANSCRIPT.md">Text transcript</a></nav>
<p id="description">A scripted recording of the working app. A student compares alternate sections, tests a lift outage, builds a personal route and saves a schedule. All examples are fictional.</p>
</section>
<article aria-labelledby="transcript">
<div class="intro"><h2 id="transcript">Transcript</h2><p>Choose a line to jump to that moment.</p></div>
<ol>${transcript}</ol>
</article>
</div>
</main>
<script>
const video=document.querySelector('video'),list=document.querySelector('ol'),all=[...list.querySelectorAll('button')];
let previous=null;
function mark(){
 const next=all.filter(button=>Number(button.dataset.at)<=video.currentTime).pop();
 if(!next||next===previous)return;
 if(previous)previous.removeAttribute('aria-current');
 next.setAttribute('aria-current','time');
 previous=next;
 if(!video.paused&&!list.matches(':hover,:focus-within')){
  const r=next.getBoundingClientRect(),box=list.getBoundingClientRect();
  if(r.bottom>box.bottom||r.top<box.top)list.scrollTop+=r.top-box.top-10;
 }
}
for(const button of all)button.addEventListener('click',()=>{
 video.currentTime=Number(button.dataset.at);
 mark();
 video.play().catch(()=>video.focus());
});
video.addEventListener('timeupdate',mark);
mark();
</script>
</body>
</html>\n`;
fs.writeFileSync('demo/watch.html', document);
console.log('Created offline transcript player and SRT', cues.length);
