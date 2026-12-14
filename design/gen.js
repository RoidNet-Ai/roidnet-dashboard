// Store screenshot generator: one token sheet per app, measured layout, exact canvas.
// Contract (RoidNet-Ai/skills store-screenshot-prompts): matte brand background with a
// soft radial vignette, headline in the top band, exactly one keyword pill, a neutral
// bezel-less device holding the real capture, no OS chrome. Plus a small app-name
// lockup so a frame stands on its own, and the device bleeds off the bottom edge.
const puppeteer = require('puppeteer-core');
const fs = require('fs');

function fontUri(p) {
  return 'data:font/ttf;base64,' + fs.readFileSync(p).toString('base64');
}

const SIZES = { apple: [1320, 2868], play: [1080, 1920] };
const sheet = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const sizes = (process.argv[3] || 'apple').split(',');
const outdir = process.argv[4];
fs.mkdirSync(outdir, { recursive: true });

function html(W, H, s, sc, loc) {
  const fontData = fontUri(loc === 'ar' ? s.font_ar : s.font_en);
  const rtl = loc === 'ar';
  const name = loc === 'ar' ? s.name_ar : s.name_en;
  const _bgHex = String(s.bg || '#000000').replace('#', '');
  const _lum = (0.2126 * parseInt(_bgHex.slice(0,2),16) + 0.7152 * parseInt(_bgHex.slice(2,4),16) + 0.0722 * parseInt(_bgHex.slice(4,6),16)) / 255;
  const vigA = _lum > 0.6 ? 0.13 : 0.45;

  return `<!doctype html><meta charset="utf-8">
<style>
@font-face { font-family: Head; src: url('${fontData}'); font-weight: 800; }
* { box-sizing: border-box; }
html,body { margin:0; padding:0; width:${W}px; height:${H}px; overflow:hidden; background:${s.bg}; }
.vig { position:absolute; inset:0;
  background: radial-gradient(120% 90% at 50% 34%, rgba(255,255,255,0.06) 0%, rgba(0,0,0,${vigA}) 100%); }
#lock { position:absolute; top:${Math.round(H * 0.020)}px; left:0; width:${W}px;
  display:flex; align-items:center; justify-content:center; gap:${Math.round(H * 0.012)}px;
  direction:${rtl ? 'rtl' : 'ltr'}; }
#lock img { width:${Math.round(H * 0.042)}px; height:${Math.round(H * 0.042)}px;
  border-radius:${Math.round(H * 0.010)}px; display:block; }
#lock span { font-family:Head; font-weight:800; color:${s.text_soft};
  font-size:${Math.round(H * 0.026)}px; letter-spacing:0.4px; }
#head { position:absolute; top:${Math.round(H * 0.080)}px; left:${Math.round(W * 0.055)}px;
  width:${Math.round(W * 0.89)}px; text-align:center; font-family:Head; font-weight:800;
  color:${s.text}; font-size:${Math.round(H * 0.048)}px; line-height:1.13; }
#pill { position:absolute; left:50%; transform:translateX(-50%); height:${Math.round(H * 0.058)}px;
  border-radius:${Math.round(H * 0.029)}px; background:${s.accent}; padding:0 ${Math.round(W * 0.045)}px;
  display:flex; align-items:center; justify-content:center; }
#pill span { font-family:Head; font-weight:800; color:${s.pill_ink}; font-size:${Math.round(H * 0.027)}px;
  letter-spacing:1px; white-space:nowrap; }
#dev { position:absolute; left:50%; transform:translateX(-50%); background:#0b0f14;
  border-radius:${Math.round(H * 0.050)}px ${Math.round(H * 0.050)}px 0 0;
  padding:${Math.round(H * 0.008)}px ${Math.round(H * 0.008)}px 0 ${Math.round(H * 0.008)}px;
  box-shadow:0 ${Math.round(H * 0.012)}px ${Math.round(H * 0.045)}px rgba(0,0,0,0.55),
             0 0 0 1px rgba(255,255,255,0.08) inset; }
.scr { width:100%; height:100%; border-radius:${Math.round(H * 0.044)}px ${Math.round(H * 0.044)}px 0 0;
  overflow:hidden; background:#000; }
.scr img { width:100%; height:100%; object-fit:cover; object-position:top center; display:block; }
</style>
<div class="vig"></div>
<div id="lock"><img src="file://${s.icon_file}"><span>${name}</span></div>
<div id="head">${sc[loc]}</div>
<div id="pill"><span>${sc['pill_' + loc]}</span></div>
<div id="dev"><div class="scr"><img src="file://${s.shot_dir}/${sc.file}"></div></div>`;
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
      '--allow-file-access-from-files', '--force-device-scale-factor=1'],
  });
  const page = await browser.newPage();
  for (const size of sizes) {
    const [W, H] = SIZES[size];
    await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    for (const loc of ['en', 'ar']) {
      for (let i = 0; i < sheet.screens.length; i++) {
        const sc = sheet.screens[i];
        const hp = outdir + '/.frame.html';
        fs.writeFileSync(hp, html(W, H, sheet, sc, loc));
        await page.goto('file://' + hp, { waitUntil: 'load' });
        await page.evaluate(async () => { await document.fonts.load('800 100px Head'); await document.fonts.ready; });
        const box = await page.evaluate(() => {
          const h = document.getElementById('head').getBoundingClientRect();
          return { headBottom: h.bottom };
        });
        const pillTop = Math.round(box.headBottom + H * 0.020);
        const pillH = Math.round(H * 0.058);
        const devTop = Math.round(pillTop + pillH + H * 0.026);
        const devH = Math.round(H - devTop + H * 0.055); // bleeds off the bottom edge
        const devW = Math.round(devH * sheet.screen_aspect + H * 0.016);
        await page.evaluate(({ pillTop, devTop, devH, devW }) => {
          document.getElementById('pill').style.top = pillTop + 'px';
          const d = document.getElementById('dev');
          d.style.top = devTop + 'px';
          d.style.height = devH + 'px';
          d.style.width = devW + 'px';
        }, { pillTop, devTop, devH, devW });
        await new Promise(r => setTimeout(r, 140));
        const out = `${outdir}/${size}-${loc}-${String(i + 1).padStart(2, '0')}.png`;
        await page.screenshot({ path: out });
        console.log(out, `devTop=${devTop} devH=${devH} devW=${devW}`);
      }
    }
  }
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
