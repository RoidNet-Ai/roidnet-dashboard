const puppeteer = require('puppeteer-core');
const fs = require('fs');
const { execSync } = require('child_process');
const BASE = process.argv[2];
const OUT = process.argv[3];
const PLAN = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'));
const DSF = 3;
const VW = +(process.env.VIEW_W || 360), VH = +(process.env.VIEW_H || 640);

function ocrLines(png) {
  // White-on-colour buttons are invisible to plain OCR, so a high-contrast
  // copy is read as well and the two line sets are merged.
  const inv = png.replace('.png', '-inv.png');
  try { execSync('magick ' + png + ' -colorspace gray -normalize -threshold 55% ' + inv); } catch (e) {}
  let tsv = execSync('tesseract ' + png + ' - tsv 2>/dev/null', { maxBuffer: 64 * 1024 * 1024 }).toString();
  try { tsv += execSync('tesseract ' + inv + ' - tsv 2>/dev/null', { maxBuffer: 64 * 1024 * 1024 }).toString(); } catch (e) {}
  const rows = tsv.split('\n').slice(1).map(l => l.split('\t'));
  const lines = new Map();
  for (const r of rows) {
    if (r.length < 12 || r[0] !== '5') continue;
    const left = +r[6], top = +r[7], w = +r[8], h = +r[9], conf = +r[10], text = r[11];
    if (!text || !text.trim() || conf < 40) continue;
    const k = r[1] + ':' + r[2] + ':' + r[3] + ':' + r[4];
    if (!lines.has(k)) lines.set(k, { text: '', x0: left, y0: top, x1: left + w, y1: top + h });
    const l = lines.get(k);
    l.text += (l.text ? ' ' : '') + text;
    l.x1 = Math.max(l.x1, left + w); l.y1 = Math.max(l.y1, top + h);
  }
  return [...lines.values()];
}

async function clickText(page, needle) {
  const tmp = '/tmp/ocr-' + Date.now() + '.png';
  await page.screenshot({ path: tmp });
  const lines = ocrLines(tmp);
  const hit = lines.find(l => l.text.toLowerCase().includes(needle.toLowerCase()));
  if (!hit) return { ok: false, lines: lines.map(l => l.text) };
  const cx = (hit.x0 + hit.x1) / 2 / DSF, cy = (hit.y0 + hit.y1) / 2 / DSF;
  await page.mouse.click(cx, cy);
  return { ok: true, at: [Math.round(cx), Math.round(cy)] };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars',
           '--use-gl=swiftshader','--enable-unsafe-swiftshader',
           '--force-device-scale-factor=1','--font-render-hinting=none'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: VW, height: VH, deviceScaleFactor: DSF });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'language', { get: () => 'en' });
    Object.defineProperty(navigator, 'languages', { get: () => ['en', 'en-US'] });
  });
  await page.goto(BASE + '/', { waitUntil: 'networkidle2', timeout: 90000 });
  try { await page.waitForSelector('flutter-view', { timeout: 60000 }); } catch (e) {}
  await new Promise(r => setTimeout(r, 6000));
  for (const step of PLAN) {
    if (step.goto !== undefined) {
      await page.evaluate((r) => { location.hash = '#/' + r; }, step.goto);
      await new Promise(r => setTimeout(r, step.wait || 4500));
    }
    if (step.dump) {
      const tmp = '/tmp/ocr-' + Date.now() + '.png';
      await page.screenshot({ path: tmp });
      console.log('TEXT ' + step.dump + ' :: ' + JSON.stringify(ocrLines(tmp).map(l => l.text)));
    }
    if (step.clickAt) {
      const cx = process.env.SCALE_CLICKS ? step.clickAt[0] * VW / 440 : step.clickAt[0];
      const cy = process.env.SCALE_CLICKS ? step.clickAt[1] * VH / 956 : step.clickAt[1];
      await page.mouse.click(cx, cy);
      console.log('clickedAt ' + JSON.stringify(step.clickAt));
      await new Promise(r => setTimeout(r, step.after || 2500));
    }
    if (step.click) {
      const res = await clickText(page, step.click);
      console.log((res.ok ? 'clicked ' : 'MISS ') + step.click + ' ' + JSON.stringify(res.at || res.lines));
      await new Promise(r => setTimeout(r, step.after || 2500));
    }
    if (step.type) {
      await page.keyboard.type(step.type, { delay: 45 });
      console.log('typed ' + step.type);
      await new Promise(r => setTimeout(r, step.after || 1200));
    }
    if (step.scroll) {
      await page.mouse.move(VW / 2, VH / 2);
      await page.mouse.wheel({ deltaY: step.scroll });
      console.log('scrolled ' + step.scroll);
      await new Promise(r => setTimeout(r, step.after || 1500));
    }
    if (step.shot) {
      const f = OUT + '/' + step.shot + '.png';
      await page.screenshot({ path: f });
      console.log('captured ' + f);
    }
  }
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
