// Apple product-page header (3840x1646) and search-results asset (3840x2560).
// Same token sheet as the screenshot generator. The search asset is a full
// composition: brand field, app name, one line, and a device anchored on the
// right half so the frame has no dead side.
const puppeteer = require('puppeteer-core');
const fs = require('fs');

function fontUri(p) {
  return 'data:font/ttf;base64,' + fs.readFileSync(p).toString('base64');
}

const sheet = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const outdir = process.argv[3];
fs.mkdirSync(outdir, { recursive: true });

const SAFE = { header: { x:1097, y:493, w:1646, h:661 }, search: { x:836, y:765, w:2168, h:1030 } };
const SPECS = [
  { kind: 'header', W: 3840, H: 1646 },
  { kind: 'search', W: 3840, H: 2560 },
];

function mix(a,b,t){
  const pa=a.replace('#','').match(/../g).map(x=>parseInt(x,16));
  const pb=b.replace('#','').match(/../g).map(x=>parseInt(x,16));
  return '#'+pa.map((v,i)=>Math.round(v+(pb[i]-v)*t).toString(16).padStart(2,'0')).join('');
}
function darken(h,t){ return mix(h,'#000000',t); }
function lighten(h,t){ return mix(h,'#ffffff',t); }
function lum(h){ const p=h.replace('#','').match(/../g).map(x=>parseInt(x,16)); return (0.2126*p[0]+0.7152*p[1]+0.0722*p[2])/255; }

function html(W, H, s, kind, loc) {
  const fontData = fontUri(loc === 'ar' ? s.font_ar : s.font_en);
  const rtl = loc === 'ar';
  const name = loc === 'ar' ? s.name_ar : s.name_en;
  const tag = loc === 'ar' ? s.tagline_ar : s.tagline_en;
  const shot = s.shot_dir + '/' + s.hero_file;
  const header = kind === 'header';

  // Palette ground: the app's own bg, deepened toward one corner, with soft shapes.
  const bg = s.bg || '#0B0F14';
  const deep = darken(mix(bg, s.accent || '#000000', 0.55), 0.30);
  const L = lum(bg);
  const ink = L > 0.55 ? (s.text || '#0B3B44') : '#FFFFFF';
  const subInk = L > 0.55 ? (s.accent || '#075864') : lighten(s.accent || '#075864', 0.42);
  const blob = L > 0.55 ? (s.accent || '#075864') : lighten(s.accent || '#075864', 0.25);

  // Apple creative-asset safe rectangles at the export sizes above.
  const safe = SAFE[kind];
  // The screen may bleed downward, but the top of the screen and all copy sit in the safe area.
  const devH = Math.round(safe.h * 1.18);
  const devW = Math.round(devH * (s.screen_aspect || 0.46) + safe.h * 0.025);
  const rot = rtl ? 5 : -5;
  const devInset = Math.round(safe.x + safe.w * 0.21 - devW * 0.5);
  const devTop = Math.round(safe.y + safe.h * 0.06);
  const copyInset = Math.round(safe.x + safe.w * 0.03);
  const copyW = Math.round(safe.w * 0.53);
  const copyTop = Math.round(safe.y + safe.h * 0.5);

  return `<!doctype html><meta charset="utf-8">
<style>
@font-face { font-family: Head; src: url('${fontData}'); font-weight: 800; }
* { box-sizing: border-box; }
html,body { margin:0; padding:0; width:${W}px; height:${H}px; overflow:hidden;
  background:linear-gradient(${rtl ? '192deg' : '168deg'}, ${bg} 0%, ${mix(bg, deep, 0.55)} 55%, ${deep} 100%); }
.blob { position:absolute; border-radius:50%; filter:blur(${Math.round(H*0.03)}px); }
#b1 { width:${Math.round(W*0.55)}px; height:${Math.round(W*0.55)}px; left:${Math.round(-W*0.12)}px; top:${Math.round(-H*0.25)}px;
  background:radial-gradient(circle, ${blob}44 0%, ${blob}00 70%); }
#b2 { width:${Math.round(W*0.5)}px; height:${Math.round(W*0.5)}px; right:${Math.round(-W*0.06)}px; bottom:${Math.round(-H*0.3)}px;
  background:radial-gradient(circle, ${blob}33 0%, ${blob}00 72%); }
.vig { position:absolute; inset:0;
  background: radial-gradient(120% 100% at ${rtl ? '26% 40%' : '72% 40%'},
  rgba(255,255,255,0.06) 0%, rgba(0,0,0,${L > 0.6 ? 0.10 : 0.30}) 100%); }
#copy { position:absolute; ${rtl ? 'right' : 'left'}:${copyInset}px; top:${copyTop}px; width:${copyW}px; transform:translateY(-50%);
  text-align:${rtl ? 'right' : 'left'}; font-family:Head; color:${ink}; direction:${rtl ? 'rtl' : 'ltr'}; }
#copy h1 { margin:0 0 ${Math.round(safe.h*0.05)}px 0; font-size:${Math.round(safe.h*(header?0.16:0.135))}px; line-height:1.06; letter-spacing:-1px; }
#copy p { margin:0; font-size:${Math.round(safe.h*(header?0.075:0.061))}px; line-height:1.34; color:${subInk}; }
#dev { position:absolute; top:${devTop}px; ${rtl ? 'left' : 'right'}:${devInset}px;
  width:${devW}px; height:${devH}px; transform:rotate(${rot}deg); transform-origin:50% 40%;
  background:${darken(bg, 0.62)}; border-radius:${Math.round(H*0.055)}px ${Math.round(H*0.055)}px 0 0;
  padding:${Math.round(H*0.010)}px ${Math.round(H*0.010)}px 0 ${Math.round(H*0.010)}px;
  box-shadow:0 ${Math.round(H*0.02)}px ${Math.round(H*0.07)}px rgba(0,0,0,0.55),
             0 0 0 1px rgba(255,255,255,0.10) inset; }
.scr { width:100%; height:100%; border-radius:${Math.round(H*0.048)}px ${Math.round(H*0.048)}px 0 0;
  overflow:hidden; background:#000; }
.scr img { width:100%; height:100%; object-fit:cover; object-position:top center; display:block; }
</style>
<div class="blob" id="b1"></div><div class="blob" id="b2"></div>
<div class="vig"></div>
<div id="copy"><h1>${name}</h1><p>${tag}</p></div>
<div id="dev"><div class="scr"><img src="file://${shot}"></div></div>`;
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
      '--allow-file-access-from-files', '--force-device-scale-factor=1'],
  });
  const page = await browser.newPage();
  for (const spec of SPECS) {
    await page.setViewport({ width: spec.W, height: spec.H, deviceScaleFactor: 1 });
    for (const loc of ['en', 'ar']) {
      const hp = outdir + '/.asset.html';
      fs.writeFileSync(hp, html(spec.W, spec.H, sheet, spec.kind, loc));
      await page.goto('file://' + hp, { waitUntil: 'load' });
      await page.evaluate(async () => { await document.fonts.load('800 100px Head'); await document.fonts.ready; });
      const layout = await page.evaluate((safe) => {
        const copy = document.querySelector('#copy').getBoundingClientRect();
        const device = document.querySelector('#dev').getBoundingClientRect();
        const overlaps = copy.left < device.right && copy.right > device.left &&
          copy.top < device.bottom && copy.bottom > device.top;
        const clipped = copy.left < safe.x || copy.right > safe.x + safe.w ||
          copy.top < safe.y || copy.bottom > safe.y + safe.h ||
          device.left < safe.x || device.right > safe.x + safe.w;
        const screenReady = document.querySelector('.scr img').naturalWidth > 0;
        return { overlaps, clipped, screenReady };
      }, SAFE[spec.kind]);
      if (layout.overlaps || layout.clipped || !layout.screenReady) {
        throw new Error(`${spec.kind}/${loc}: ${JSON.stringify(layout)}`);
      }
      await new Promise(r => setTimeout(r, 160));
      const out = `${outdir}/${spec.kind}-${loc}-${spec.W}x${spec.H}.png`;
      await page.screenshot({ path: out });
      console.log(out);
    }
  }
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
