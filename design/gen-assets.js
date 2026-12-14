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

const SPECS = [
  { kind: 'header', W: 3840, H: 1646 },
  { kind: 'search', W: 3840, H: 2560 },
];

function html(W, H, s, kind, loc) {
  const fontData = fontUri(loc === 'ar' ? s.font_ar : s.font_en);
  const rtl = loc === 'ar';
  const name = loc === 'ar' ? s.name_ar : s.name_en;
  const tag = loc === 'ar' ? s.tagline_ar : s.tagline_en;
  const shot = s.shot_dir + '/' + s.hero_file;
  const header = kind === 'header';
  const devH = Math.round(H * (header ? 0.86 : 0.98));
  const devW = Math.round(devH * s.screen_aspect + H * 0.016);
  const devLeft = header ? Math.round(W * 0.58) : Math.round(W * (rtl ? 0.10 : 0.56));
  const devTop = header ? Math.round(H * 0.08) : Math.round(H * 0.06);
  const copyLeft = header ? Math.round(W * 0.07) : Math.round(W * (rtl ? 0.52 : 0.06));
  const copyW = header ? Math.round(W * 0.44) : Math.round(W * 0.44);
  const copyTop = header ? Math.round(H * 0.26) : Math.round(H * 0.30);
  const _bgHex = String(s.bg || '#000000').replace('#', '');
  const _lum = (0.2126 * parseInt(_bgHex.slice(0,2),16) + 0.7152 * parseInt(_bgHex.slice(2,4),16) + 0.0722 * parseInt(_bgHex.slice(4,6),16)) / 255;
  const vigA = _lum > 0.6 ? 0.13 : 0.45;

  return `<!doctype html><meta charset="utf-8">
<style>
@font-face { font-family: Head; src: url('${fontData}'); font-weight: 800; }
* { box-sizing: border-box; }
html,body { margin:0; padding:0; width:${W}px; height:${H}px; overflow:hidden; background:${s.bg}; }
.vig { position:absolute; inset:0;
  background: radial-gradient(110% 95% at ${header ? '62% 45%' : (rtl ? '30% 45%' : '70% 45%')},
  rgba(255,255,255,0.07) 0%, rgba(0,0,0,${vigA}) 100%); }
#copy { position:absolute; left:${copyLeft}px; top:${copyTop}px; width:${copyW}px;
  text-align:${rtl ? 'right' : 'left'}; font-family:Head; color:${s.text}; direction:${rtl ? 'rtl' : 'ltr'}; }
#copy h1 { margin:0 0 ${Math.round(H * 0.025)}px 0;
  font-size:${Math.round(H * (header ? 0.115 : 0.062))}px; line-height:1.08; }
#copy p { margin:0; font-size:${Math.round(H * (header ? 0.042 : 0.028))}px; line-height:1.35; color:${s.text_soft}; }
#dev { position:absolute; left:${devLeft}px; top:${devTop}px; width:${devW}px; height:${devH}px;
  background:#0b0f14; border-radius:${Math.round(H * 0.050)}px ${Math.round(H * 0.050)}px 0 0;
  padding:${Math.round(H * 0.008)}px ${Math.round(H * 0.008)}px 0 ${Math.round(H * 0.008)}px;
  box-shadow:0 ${Math.round(H * 0.012)}px ${Math.round(H * 0.045)}px rgba(0,0,0,0.55),
             0 0 0 1px rgba(255,255,255,0.08) inset; }
.scr { width:100%; height:100%; border-radius:${Math.round(H * 0.044)}px ${Math.round(H * 0.044)}px 0 0;
  overflow:hidden; background:#000; }
.scr img { width:100%; height:100%; object-fit:cover; object-position:top center; display:block; }
</style>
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
      await new Promise(r => setTimeout(r, 160));
      const out = `${outdir}/${spec.kind}-${loc}-${spec.W}x${spec.H}.png`;
      await page.screenshot({ path: out });
      console.log(out);
    }
  }
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
