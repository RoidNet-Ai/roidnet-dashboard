(() => {
const API = (window.ROID_API || "").replace(/\/$/, "");
const $ = s => document.querySelector(s);
const LS = "roid.pass";
const STAGE = { 4: "Release-ready", 3: "Store pack ready", 2: "Store pack partial", 1: "Code only" };
const STATUS = { running: "Running", progress: "In progress", waiting: "Waiting on you", blocked: "Blocked", done: "Done", off: "Off" };
let state = null, wh = null, tab = "overview", stageF = 0, shown = 60, busy = new Set();

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3500); }
async function api(path, opt = {}) {
  const r = await fetch(API + path, { ...opt, headers: { "x-passcode": localStorage.getItem(LS) || "", "content-type": "application/json" } });
  if (r.status === 401) { const e = new Error("auth"); e.auth = true; throw e; }
  if (!r.ok) throw new Error("http " + r.status);
  return r.json();
}
function sync(ok, txt) { $("#syncdot").className = "dot " + (ok ? "ok" : "bad"); $("#synctxt").textContent = txt; }
function ago(iso) { if (!iso) return ""; const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? "just now" : m < 60 ? m + " min ago" : Math.round(m / 60) + " h ago"; }

function stats() {
  const c = state.counts, st = c.stage, tot = c.apps;
  const on = state.projects.filter(p => p.on).length;
  const seg = [4, 3, 2, 1].map(s => `<span class="s${s}" style="flex:${Math.max(st[s], 1)}" title="${STAGE[s]} ${st[s]}"></span>`).join("");
  $("#stats").innerHTML = [
    `<div class="card stat"><div class="k">Apps in the warehouse</div><div class="v">${tot.toLocaleString()}</div><div class="d">RoidNet-Ai repos, ${state.nonapp || 0} non-app repos left out</div><div class="seg">${seg}</div></div>`,
    `<div class="card stat"><div class="k">Release-ready</div><div class="v">${st[4]}</div><div class="d">${st[3]} more have a store pack</div></div>`,
    `<div class="card stat"><div class="k">Touched today</div><div class="v">${c.touched}</div><div class="d">${esc(c.touchedNote || "apps pushed since this morning")}</div></div>`,
    `<div class="card stat"><div class="k">Projects switched on</div><div class="v">${on}<span style="color:var(--mut);font-size:22px"> / ${state.projects.length}</span></div><div class="d">${esc(state.summaryNote || "")}</div></div>`
  ].join("");
}
function projects() {
  $("#projects").innerHTML = state.projects.map(p => {
    const st = p.on && p.status === "waiting" ? "waiting" : p.status;
    return `<article class="card proj ${p.on ? "on" : ""}" data-id="${esc(p.id)}">
      <div class="head"><div><span class="pill st-${esc(st)}"><i></i>${STATUS[st] || esc(st)}</span><h3 style="margin-top:10px">${esc(p.title)}</h3></div>
      <button class="tgl" role="switch" aria-checked="${p.on}" aria-label="${esc(p.title)} on or off" data-id="${esc(p.id)}" ${busy.has(p.id) ? "disabled" : ""}></button></div>
      <p>${esc(p.detail)}</p>
      <div class="foot"><span>${p.on ? "ON. Agents are working it" : "OFF"}</span><span>${p.updated ? "updated " + ago(p.updated) : ""}</span></div></article>`;
  }).join("");
}
function appCard(a, open) {
  const bar = [1, 2, 3, 4].map(i => `<span class="${i <= a.s ? "f" : ""}"></span>`).join("");
  const miss = a.m.length ? a.m.map(x => `<span class="tag bad">${esc(x)}</span>`).join("") : `<span class="tag good">nothing missing</span>`;
  return `<article class="card app ${open ? "open" : ""}" data-n="${esc(a.n)}"><div class="t"><span class="ring s${a.s}"></span><b>${esc(a.n)}</b><em>${STAGE[a.s]}</em></div>
    <div class="bar">${bar}</div><div class="miss">${miss}</div>
    <dl class="detail"><dt>Created</dt><dd>${esc(a.c || "")}</dd><dt>Last push</dt><dd>${esc(a.p || "")}</dd><dt>Tests</dt><dd>${a.t ?? "?"} files</dd><dt>Screenshots</dt><dd>${a.q ?? "?"} files</dd>${a.d ? `<dt>About</dt><dd>${esc(a.d)}</dd>` : ""}${a.note ? `<dt>Note</dt><dd>${esc(a.note)}</dd>` : ""}</dl></article>`;
}
function work() {
  $("#workcap").textContent = `${state.active.length} apps with recent pushes. Tap one for details.`;
  $("#work").innerHTML = state.active.map(a => appCard(a)).join("");
}
function donut() {
  const st = state.counts.stage, tot = state.counts.apps, R = 52, C = 2 * Math.PI * R; let off = 0;
  const col = { 4: "#38d27a", 3: "#f0c030", 2: "#ff9a3d", 1: "#ff5d5d" };
  const arcs = [4, 3, 2, 1].map(s => { const l = C * st[s] / tot, el = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${col[s]}" stroke-width="16" stroke-dasharray="${l} ${C - l}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`; off += l; return el; }).join("");
  $("#donut").innerHTML = `<svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label="Apps by stage"><circle r="${R}" cx="70" cy="70" fill="none" stroke="#2b2b30" stroke-width="16"/>${arcs}<text x="70" y="68" text-anchor="middle" fill="#f2f2f4" font-size="26" font-weight="700">${tot}</text><text x="70" y="86" text-anchor="middle" fill="#9a9aa3" font-size="11">apps</text></svg>`;
  $("#legend").innerHTML = [4, 3, 2, 1].map(s => `<li><span class="ring s${s}"></span><b>${st[s]}</b>${STAGE[s]}</li>`).join("");
}
function chips() {
  const st = state.counts.stage;
  $("#chips").innerHTML = [[0, "All " + state.counts.apps], ...[4, 3, 2, 1].map(s => [s, STAGE[s] + " " + st[s]])].map(([s, l]) => `<button class="chip ${stageF === s ? "on" : ""}" data-s="${s}">${l}</button>`).join("");
}
function warehouse() {
  if (!wh) { $("#wh").innerHTML = ""; return; }
  const q = $("#q").value.trim().toLowerCase();
  const rows = wh.apps.filter(a => (!stageF || a.s === stageF) && (!q || a.n.toLowerCase().includes(q)));
  $("#whcap").textContent = `${rows.length} apps match. Tap one to open its details.`;
  $("#wh").innerHTML = rows.slice(0, shown).map(a => appCard(a)).join("");
  $("#more").hidden = rows.length <= shown;
  $("#more").textContent = `Show more (${rows.length - shown} left)`;
}
function render() {
  if (!state) return;
  stats(); projects(); work(); donut(); chips(); warehouse();
}
async function load(first) {
  try {
    state = await api("/api/state");
    $("#lock").hidden = true; $("#app").hidden = false;
    sync(true, "synced " + ago(state.updated));
    render();
    if (!wh) { api("/api/warehouse").then(w => { wh = w; warehouse(); }).catch(() => {}); }
  } catch (e) {
    if (e.auth) { localStorage.removeItem(LS); $("#lock").hidden = false; $("#app").hidden = true; if (!first) { $("#lockerr").textContent = "Wrong passcode"; $("#lockerr").hidden = false; } }
    else { sync(false, "offline"); if (!state) { $("#lockerr").textContent = "Cannot reach the data service"; $("#lockerr").hidden = false; } }
  }
}
async function toggle(id) {
  const p = state.projects.find(x => x.id === id); if (!p || busy.has(id)) return;
  const prev = p.on; p.on = !prev; busy.add(id); projects(); stats();
  try { const r = await api("/api/toggle", { method: "POST", body: JSON.stringify({ id, on: p.on }) }); Object.assign(p, r.project || {}); }
  catch (e) { p.on = prev; toast("Could not save the switch. Try again."); }
  busy.delete(id); projects(); stats();
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-tab]"); if (t) { tab = t.dataset.tab; document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b === t)); document.querySelectorAll(".tab").forEach(s => s.hidden = s.id !== "tab-" + tab); return; }
  const g = e.target.closest(".tgl"); if (g) { toggle(g.dataset.id); return; }
  const c = e.target.closest(".chip"); if (c) { stageF = +c.dataset.s; shown = 60; chips(); warehouse(); return; }
  if (e.target.id === "more") { shown += 90; warehouse(); return; }
  const a = e.target.closest(".app"); if (a) a.classList.toggle("open");
});
$("#q").addEventListener("input", () => { shown = 60; warehouse(); });
$("#lockform").addEventListener("submit", e => { e.preventDefault(); localStorage.setItem(LS, $("#pass").value); $("#lockerr").hidden = true; load(false); });
const th = (location.hash.match(/tab=(\w+)/) || [])[1]; if (th) setTimeout(() => { const b = document.querySelector(`[data-tab=${th}]`); b && b.click(); }, 0);
const hm = location.hash.match(/p=([^&]+)/); if (hm) { localStorage.setItem(LS, decodeURIComponent(hm[1])); history.replaceState(null, "", location.pathname + location.search); }
if (localStorage.getItem(LS)) load(true); else $("#lock").hidden = false;
setInterval(() => { if (!$("#app").hidden && !document.hidden) load(true); }, 30000);
})();
