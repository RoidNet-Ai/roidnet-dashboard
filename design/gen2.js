// Store screenshot generator, reference shape: claim + subhead + one dark rounded
// panel holding the real screen, on a palette gradient with soft shapes.
// Same token sheet as gen.js; adds optional "deep" and "panel" colours.
const puppeteer = require('puppeteer-core');
const fs = require('fs');
function fontUri(p){ return 'data:font/ttf;base64,' + fs.readFileSync(p).toString('base64'); }
const SIZES = { apple:[1320,2868], apple2:[1179,2556], play:[1080,1920] };
const sheet = JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const sizes = (process.argv[3]||'apple').split(',');
const outdir = process.argv[4];
fs.mkdirSync(outdir,{recursive:true});

function hex2rgb(h){ h=h.replace('#',''); return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)); }
function rgb2hex(r){ return '#'+r.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join(''); }
function mix(a,b,t){ const A=hex2rgb(a),B=hex2rgb(b); return rgb2hex(A.map((v,i)=>v+(B[i]-v)*t)); }
function darken(c,t){ return mix(c,'#000000',t); }
const baseBg = sheet.bg || '#101010';
const acc = sheet.accent || '#ffffff';
// A small palette per app: its own ground, a tint toward the accent, the accent
// deepened, and the sheet's deep tone. Each frame takes one, chosen for its claim.
function _lum(hex){ const [r,g,b]=hex2rgb(hex); return (0.2126*r+0.7152*g+0.0722*b)/255; }
const baseLight = _lum(baseBg) > 0.55;
const PAL = baseLight
  ? [ baseBg, mix(baseBg, '#ffffff', 0.35), darken(acc, 0.12), sheet.deep || darken(mix(baseBg, acc, 0.30), 0.45) ]
  : [ baseBg, darken(baseBg, 0.40), darken(acc, 0.55), sheet.deep || darken(mix(baseBg, acc, 0.30), 0.45) ];
const CYCLE = [0, 2, 3, 1, 2, 0, 1, 3, 0, 2];
function lum(hex){ const [r,g,b]=hex2rgb(hex); return (0.2126*r+0.7152*g+0.0722*b)/255; }
function lighten(c,t){ return mix(c,'#ffffff',t); }
let bg = baseBg, deep = PAL[3], panel = sheet.panel || darken(baseBg, 0.55), blob = acc, ink = sheet.text, subInk = acc;

function html(W,H,s,sc,loc,idx){
  const gi = (typeof sc.g === 'number') ? sc.g : CYCLE[idx % CYCLE.length];
  bg = sc.bg || PAL[gi] || baseBg;
  deep = sc.deep || darken(mix(bg, PAL[3], 0.55), 0.28);
  panel = sheet.panel || darken(bg, 0.55);
  const L = lum(bg);
  ink = sc.text || (L > 0.55 ? sheet.text : '#FFFFFF');
  subInk = L > 0.55 ? sheet.accent : lighten(sheet.accent, 0.42);
  blob = L > 0.55 ? sheet.accent : lighten(sheet.accent, 0.25);
  const fontData = fontUri(loc==='ar'? s.font_ar : s.font_en);
  return `<!doctype html><meta charset="utf-8">
<style>
@font-face { font-family:Head; src:url('${fontData}'); font-weight:800; }
*{box-sizing:border-box}
html,body{margin:0;padding:0;width:${W}px;height:${H}px;overflow:hidden;
  background:linear-gradient(178deg, ${bg} 0%, ${mix(bg,deep,0.55)} 52%, ${deep} 100%);}
.blob{position:absolute;border-radius:50%;filter:blur(${Math.round(H*0.02)}px);}
#b1{width:${Math.round(W*0.95)}px;height:${Math.round(W*0.95)}px;left:${Math.round(-W*0.30)}px;top:${Math.round(-H*0.05)}px;
  background:radial-gradient(circle, ${blob}44 0%, ${blob}00 70%);}
#b2{width:${Math.round(W*0.80)}px;height:${Math.round(W*0.80)}px;right:${Math.round(-W*0.25)}px;top:${Math.round(H*0.16)}px;
  background:radial-gradient(circle, ${blob}33 0%, ${blob}00 70%);}
#b3{width:${Math.round(W*1.1)}px;height:${Math.round(W*0.6)}px;left:${Math.round(-W*0.05)}px;bottom:${Math.round(-H*0.10)}px;
  background:radial-gradient(ellipse, ${blob}22 0%, ${blob}00 72%);}
.vig{position:absolute;inset:0;background:radial-gradient(120% 80% at 50% 26%, rgba(255,255,255,0.05) 0%, rgba(0,0,0,${lum(bg)>0.55?0.12:0.26}) 100%);}
#head{position:absolute;top:${Math.round(H*0.040)}px;left:${Math.round(W*0.06)}px;width:${Math.round(W*0.88)}px;
  text-align:center;font-family:Head;font-weight:800;color:${ink};font-size:${Math.round(H*0.058)}px;line-height:1.08;
  letter-spacing:-0.5px;}
#sub{position:absolute;left:${Math.round(W*0.06)}px;width:${Math.round(W*0.88)}px;text-align:center;
  font-family:Head;font-weight:800;color:${subInk};font-size:${Math.round(H*0.030)}px;line-height:1.2;}
#panel{position:absolute;left:50%;transform:translateX(-50%);background:${panel};overflow:hidden;
  border-radius:${Math.round(H*0.045)}px ${Math.round(H*0.045)}px 0 0;
  box-shadow:0 ${Math.round(H*0.010)}px ${Math.round(H*0.040)}px rgba(0,0,0,0.45);}
#panel img{width:100%;height:100%;object-fit:cover;object-position:top center;display:block;}
</style>
<div class="blob" id="b1"></div><div class="blob" id="b2"></div><div class="blob" id="b3"></div>
<div class="vig"></div>
<div id="head">${sc[loc]}</div>
<div id="sub">${sc['pill_'+loc]}</div>
<div id="panel"><img src="file://${s.shot_dir}/${(loc==='ar' && sc.file_ar) ? sc.file_ar : sc.file}"></div>`;
}

(async()=>{
  const browser = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--allow-file-access-from-files','--force-device-scale-factor=1']});
  const page = await browser.newPage();
  for (const size of sizes){
    const [W,H]=SIZES[size];
    await page.setViewport({width:W,height:H,deviceScaleFactor:1});
    for (const loc of ['en','ar']){
      for (let i=0;i<sheet.screens.length;i++){
        const sc=sheet.screens[i];
        const hp=outdir+'/.frame.html';
        fs.writeFileSync(hp, html(W,H,sheet,sc,loc,i));
        await page.goto('file://'+hp,{waitUntil:'load'});
        await page.evaluate(async()=>{await document.fonts.load('800 100px Head');await document.fonts.ready;});
        const box = await page.evaluate(()=>{
          const h=document.getElementById('head').getBoundingClientRect();
          return {hb:h.bottom, ht:h.height};
        });
        const subTop = Math.round(box.hb + H*0.016);
        // The subhead is measured, not assumed: a line that wraps is still a
        // subhead, and a panel placed on a guessed height sits on top of it.
        await page.evaluate(({subTop})=>{document.getElementById('sub').style.top=subTop+'px';},{subTop});
        const sbox = await page.evaluate(()=>{
          const r=document.getElementById('sub').getBoundingClientRect();
          return {sb:r.bottom};
        });
        const panelTop = Math.round(sbox.sb + H*0.030);
        const panelH = Math.round(H - panelTop + H*0.05);
        const panelW = Math.round(W*0.86);
        await page.evaluate(({panelTop,panelH,panelW})=>{
          const p=document.getElementById('panel');
          p.style.top=panelTop+'px'; p.style.height=panelH+'px'; p.style.width=panelW+'px';
        },{subTop,panelTop,panelH,panelW});
        await new Promise(r=>setTimeout(r,140));
        const out=`${outdir}/${size}-${loc}-${String(i+1).padStart(2,'0')}.png`;
        await page.screenshot({path:out});
        console.log(out,`headBottom=${Math.round(box.hb)} panelTop=${panelTop} panelH=${panelH}`);
      }
    }
  }
  await browser.close();
})().catch(e=>{console.error('FAIL',e.message);process.exit(1);});
