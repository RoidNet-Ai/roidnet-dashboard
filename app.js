(() => {
const API = (window.ROID_API || "").replace(/\/$/, "");
const $ = s => document.querySelector(s);
const LS = "roid.pass";
const STAGE = { 5: "Built", 4: "Store pack complete", 3: "Store text + screens", 2: "Partial", 1: "Code only" };
const SS = [5, 4, 3, 2, 1];
const STATUS = { running: "Running", progress: "In progress", waiting: "Waiting on you", blocked: "Blocked", done: "Done", off: "Off" };
let notes = [], state = null, wh = null, tab = "overview", stageF = 0, shown = 60, busy = new Set();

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
  const seg = SS.map(s => `<span class="s${s}" style="flex:${Math.max(st[s], 1)}" title="${STAGE[s]} ${st[s]}"></span>`).join("");
  const oyn = (state.onYou || []).length;
  $("#stats").innerHTML = [
    `<div class="card stat"><div class="k">Apps in the warehouse</div><div class="v">${tot.toLocaleString()}</div><div class="d">RoidNet-Ai repos, ${state.nonapp || 0} non-app repos left out</div><div class="seg">${seg}</div></div>`,
    `<div class="card stat"><div class="k">Built</div><div class="v">${st[5]}</div><div class="d">have a release build. ${c.published || 0} verified published</div></div>`,
    `<div class="card stat"><div class="k">On you</div><div class="v">${oyn}</div><div class="d">${oyn ? "things I need from you" : "nothing needed from you"}</div></div>`,
    `<div class="card stat"><div class="k">Touched today</div><div class="v">${c.touched}</div><div class="d">${esc(c.touchedNote || "apps pushed since this morning")}</div></div>`,
    `<div class="card stat"><div class="k">Projects switched on</div><div class="v">${on}<span style="color:var(--mut);font-size:22px"> / ${state.projects.length}</span></div><div class="d">${esc(state.summaryNote || "")}</div></div>`
  ].join("");
  const oy = state.onYou || [];
  $("#needs").innerHTML = oy.length ? `<div class="card needs" data-tab="onyou" role="button" tabindex="0"><div><b>${oy.length} thing${oy.length > 1 ? "s" : ""} need you</b><p>${esc(oy.slice(0, 3).map(x => x.title).join(" · "))}${oy.length > 3 ? " · and more" : ""}</p></div><span class="btn primary go">See what I need</span></div>` : "";
}
function projects() {
  $("#projects").innerHTML = state.projects.map(p => {
    const st = p.on && p.status === "waiting" ? "waiting" : p.status;
    return `<article class="card proj ${p.on ? "on" : ""}" data-id="${esc(p.id)}">
      <div class="head"><div><span class="pill st-${esc(st)}"><i></i>${STATUS[st] || esc(st)}</span><h3 style="margin-top:10px">${esc(p.title)}</h3></div>
      <button class="tgl" role="switch" aria-checked="${p.on}" aria-label="${esc(p.title)} on or off" data-id="${esc(p.id)}" ${busy.has(p.id) ? "disabled" : ""}></button></div>
      <p>${esc(p.detail)}</p>
      ${(p.sub || []).map(s => `<div class="subp"><span class="sdot st-${esc(s.status)}"></span><div><b>${esc(s.title)}</b><div class="why2">${esc(s.detail)}</div>${s.reason ? `<div class="reason">${esc(s.reason)}</div>` : ""}</div></div>`).join("")}
      ${p.next ? `<div class="next"><span class="who ${p.owner === "you" ? "you" : "agents"}">${p.owner === "you" ? "On you" : "Agents"}</span><span>${esc(p.next)}</span></div>` : ""}
      ${noteLines("project", p.id)}
      <div class="row2"><button class="btn sm addnote" data-type="project" data-id="${esc(p.id)}" data-label="${esc(p.title)}">Add note or task</button></div>
      <div class="foot"><span>${p.on ? "ON. Agents are working it" : "OFF"}</span><span>${p.updated ? "updated " + ago(p.updated) : ""}</span></div></article>`;
  }).join("") + pending() + `<button class="card addproj" id="addproj"><b>+</b><span>Add a project</span></button>`;
}
function pending() {
  return notes.filter(n => n.target.type === "newproject" && n.status !== "done").map(n => `<article class="card proj"><div class="head"><div><span class="pill st-waiting"><i></i>Requested</span><h3 style="margin-top:10px">${esc(n.target.label)}</h3></div></div>
    <p>${esc(n.text.length > 220 ? n.text.slice(0, 220) + "..." : n.text)}</p>
    <div class="foot"><span class="nst ${n.status}">${n.status === "new" ? "Sent. Agents pick it up within 15 min" : "Seen by agents"}</span><span>${when(n.ts)}</span></div>${n.reply ? `<div class="reply">${esc(n.reply)}</div>` : ""}</article>`).join("");
}
function appCard(a, open) {
  const bar = [1, 2, 3, 4, 5].map(i => `<span class="${i <= a.s ? "f" : ""}"></span>`).join("");
  const miss = a.m.length ? a.m.map(x => `<span class="tag bad">${esc(x)}</span>`).join("") : `<span class="tag good">nothing missing</span>`;
  return `<article class="card app ${open ? "open" : ""}" data-n="${esc(a.n)}"><div class="t"><span class="ring s${a.s}"></span><b>${esc(a.n)}</b><em>${STAGE[a.s]}</em></div>
    <div class="bar">${bar}</div><div class="miss">${miss}</div>
    <dl class="detail"><dt>Created</dt><dd>${esc(a.c || "")}</dd><dt>Last push</dt><dd>${esc(a.p || "")}</dd><dt>Tests</dt><dd>${a.t ?? "?"} files</dd><dt>Screenshots</dt><dd>${a.q ?? "?"} files</dd>${a.d ? `<dt>About</dt><dd>${esc(a.d)}</dd>` : ""}${a.b ? `<dt>Build</dt><dd>${esc(a.b)}</dd>` : ""}${a.note ? `<dt>Note</dt><dd>${esc(a.note)}</dd>` : ""}</dl>
    <div class="appnotes">${noteLines("app", a.n)}<div class="row2"><button class="btn sm addnote" data-type="app" data-id="${esc(a.n)}" data-label="${esc(a.n)}">Add note or task</button></div></div></article>`;
}
function work() {
  $("#workcap").textContent = `${state.active.length} apps with recent pushes. Tap one for details.`;
  $("#work").innerHTML = state.active.map(a => appCard(a)).join("");
}
function donut() {
  const st = state.counts.stage, tot = state.counts.apps, R = 52, C = 2 * Math.PI * R; let off = 0;
  const col = { 5: "#d6a8f5", 4: "#38d27a", 3: "#f0c030", 2: "#ff9a3d", 1: "#ff5d5d" };
  const arcs = SS.map(s => { const l = C * st[s] / tot, el = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${col[s]}" stroke-width="16" stroke-dasharray="${l} ${C - l}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`; off += l; return el; }).join("");
  $("#donut").innerHTML = `<svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label="Apps by stage"><circle r="${R}" cx="70" cy="70" fill="none" stroke="#2b2b30" stroke-width="16"/>${arcs}<text x="70" y="68" text-anchor="middle" fill="#f2f2f4" font-size="26" font-weight="700">${tot}</text><text x="70" y="86" text-anchor="middle" fill="#9a9aa3" font-size="11">apps</text></svg>`;
  $("#legend").innerHTML = SS.map(s => `<li><span class="ring s${s}"></span><b>${st[s]}</b>${STAGE[s]}</li>`).join("");
}
function chips() {
  const st = state.counts.stage;
  $("#chips").innerHTML = [[0, "All " + state.counts.apps], ...SS.map(s => [s, STAGE[s] + " " + st[s]])].map(([s, l]) => `<button class="chip ${stageF === s ? "on" : ""}" data-s="${s}">${l}</button>`).join("");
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
const when = iso => { const d = new Date(iso); return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }); };
const NST = { new: "Sent", open: "Open", seen: "Seen by agents", done: "Done" };
function noteLines(type, id) {
  const ns = notes.filter(n => n.target.type === type && n.target.id === id && n.status !== "done").slice(-2);
  return ns.map(n => `<div class="noteline"><span class="nst ${n.status}">${NST[n.status] || n.status}</span> ${esc(n.kind === "task" ? "Task: " : "")}${esc(n.text.length > 140 ? n.text.slice(0, 140) + "..." : n.text)}<div class="meta">${when(n.ts)}</div>${n.reply ? `<div class="reply">${esc(n.reply)}</div>` : ""}</div>`).join("");
}
const days = iso => { const d = Math.floor((Date.now() - new Date(iso + "T00:00:00")) / 864e5); return d <= 0 ? "since today" : d === 1 ? "since yesterday" : `waiting ${d} days`; };
function onyou() {
  const oy = state.onYou || [];
  $("#oycap").textContent = oy.length ? `${oy.length} things only you can do. Each one says what it blocks. Tap Reply to answer here.` : "Nothing is waiting on you.";
  $("#onyou").innerHTML = oy.map(x => {
    const pr = state.projects.find(p => p.id === x.project);
    const tgt = x.app ? { type: "app", id: x.app, label: x.app } : { type: "project", id: x.project, label: (pr ? pr.title : x.project) + (x.sub ? ": " + x.sub : "") };
    return `<article class="card oy proj"><div class="head"><div><span class="pill st-waiting"><i></i>${x.size === "small" ? "Quick one" : "On you"}</span><h3 style="margin-top:10px">${esc(x.title)}</h3>${x.sub ? `<div class="why2">App factory: ${esc(x.sub)}</div>` : ""}</div></div>
      <p class="why">${esc(x.ask)}</p><div class="blk"><b>Blocks:</b> ${esc(x.blocks)}</div>
      ${x.app ? noteLines(tgt.type, tgt.id) : ""}
      <div class="row2"><button class="btn primary sm addnote" data-type="${tgt.type}" data-id="${esc(tgt.id)}" data-label="${esc(tgt.label)}" data-re="${esc(x.title)}">Reply</button><span class="age">${days(x.since)}</span></div></article>`;
  }).join("");
}
function notesTab() {
  const ns = notes.slice().reverse();
  $("#notes").innerHTML = ns.length ? ns.map(n => `<article class="card note"><div class="tgt">${n.target.type === "general" ? "General" : n.target.type === "newproject" ? "New project request" : n.target.type === "project" ? "Project" : "App"}${n.target.type === "general" ? "" : ": " + esc(n.target.label)} · ${when(n.ts)}${n.by === "agent" ? " · from agents" : ""}</div>
    <p>${esc(n.kind === "task" ? "Task: " : "")}${esc(n.text)}</p>
    <div class="row2"><span class="nst ${n.status}">${NST[n.status] || n.status}${n.status === "seen" && n.seenAt ? " " + when(n.seenAt) : ""}</span><button class="btn sm donebtn" data-id="${esc(n.id)}" data-done="${n.status === "done" ? 0 : 1}">${n.status === "done" ? "Reopen" : "Mark done"}</button></div>
    ${n.reply ? `<div class="reply"><b>Agents:</b> ${esc(n.reply)}</div>` : ""}</article>`).join("") : `<div class="card muted">No notes yet. Use Add note or task on any card.</div>`;
}
function badges() {
  const oy = (state.onYou || []).length, nn = notes.filter(n => n.status !== "done" && n.reply && !n.seenByUser).length;
  const b1 = $("#b-onyou"); b1.hidden = !oy; b1.textContent = oy;
  const open = notes.filter(n => n.status !== "done").length, b2 = $("#b-notes"); b2.hidden = !open; b2.textContent = open;
}
function render() {
  if (!state) return;
  stats(); projects(); work(); donut(); chips(); warehouse(); onyou(); notesTab(); badges();
  const m = $("#method"); if (m) m.textContent = state.counts.method || "";
}
async function load(first) {
  try {
    state = await api("/api/state");
    try { notes = (await api("/api/notes")).notes || []; } catch (e) {}
    $("#lock").hidden = true; $("#app").hidden = false;
    sync(true, "synced just now");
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
let tgt = null;
function openNote(t, re) { tgt = t; $("#pnamewrap").hidden = t.type !== "newproject"; $("#pname").required = t.type === "newproject"; $("#pname").value = ""; $("#dlgtitle").textContent = t.type === "newproject" ? "Add a project" : t.type === "general" ? "General note" : (t.type === "project" ? "Note on project" : "Note on app"); $("#dlgsub").textContent = t.type === "newproject" ? "Name it and say what you want. Your agents start it." : t.type === "general" ? "For your agents. Anything." : t.label; $("#notetext").value = re ? "Re: " + re + "\n" : ""; $("#dlg").showModal(); $("#notetext").focus(); }
$("#dlgcancel").addEventListener("click", () => $("#dlg").close());
$("#noteform").addEventListener("submit", async e => {
  e.preventDefault(); const text = $("#notetext").value.trim(); if (!text || !tgt) return;
  const kind = document.querySelector("input[name=kind]:checked").value;
  if (tgt.type === "newproject") { const nm = $("#pname").value.trim(); if (!nm) return; tgt = { type: "newproject", id: nm.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60), label: nm }; }
  $("#dlg").close();
  try { const r = await api("/api/notes", { method: "POST", body: JSON.stringify({ target: tgt, text, kind }) }); notes.push(r.note); render(); toast("Sent. Your agents read it within 15 minutes."); }
  catch (er) { toast("Could not send the note. Try again."); }
});
document.addEventListener("click", e => {
  const an = e.target.closest(".addnote"); if (an) { e.stopPropagation(); openNote({ type: an.dataset.type, id: an.dataset.id, label: an.dataset.label }, an.dataset.re); return; }
  if (e.target.closest("#addproj")) { openNote({ type: "newproject", id: "", label: "" }); return; }
  if (e.target.id === "newgen") { openNote({ type: "general", id: "", label: "General" }); return; }
  const db = e.target.closest(".donebtn"); if (db) { api("/api/notes/done", { method: "POST", body: JSON.stringify({ id: db.dataset.id, done: db.dataset.done === "1" }) }).then(r => { const n = notes.find(x => x.id === r.note.id); Object.assign(n, r.note); render(); }).catch(() => toast("Could not update the note.")); return; }
  const t = e.target.closest("[data-tab]"); if (t) { tab = t.dataset.tab; document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b === t)); document.querySelectorAll(".tab").forEach(s => s.hidden = s.id !== "tab-" + tab); return; }
  const g = e.target.closest(".tgl"); if (g) { toggle(g.dataset.id); return; }
  const c = e.target.closest(".chip"); if (c) { stageF = +c.dataset.s; shown = 60; chips(); warehouse(); return; }
  if (e.target.id === "more") { shown += 90; warehouse(); return; }
  const a = e.target.closest(".app"); if (a && !e.target.closest(".appnotes")) a.classList.toggle("open");
});
$("#q").addEventListener("input", () => { shown = 60; warehouse(); });
$("#lockform").addEventListener("submit", e => { e.preventDefault(); localStorage.setItem(LS, $("#pass").value); $("#lockerr").hidden = true; load(false); });
const th = (location.hash.match(/tab=(\w+)/) || [])[1]; if (th) setTimeout(() => { const b = document.querySelector(`[data-tab=${th}]`); b && b.click(); }, 0);
const hm = location.hash.match(/p=([^&]+)/); if (hm) { localStorage.setItem(LS, decodeURIComponent(hm[1])); history.replaceState(null, "", location.pathname + location.search); }
if (localStorage.getItem(LS)) load(true); else $("#lock").hidden = false;
setInterval(() => { if (!$("#app").hidden && !document.hidden) load(true); }, 30000);
})();
