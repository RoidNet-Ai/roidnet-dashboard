(() => {
const API = (window.ROID_API || "").replace(/\/$/, "");
const $ = s => document.querySelector(s);
const LS = "roid.pass";
const STAGE = { 5: "مبني", 4: "حزمة المتجر كاملة", 3: "نص المتجر + اللقطات", 2: "جزئي", 1: "كود فقط" };
const SS = [5, 4, 3, 2, 1];
const STATUS = { running: "يعمل", progress: "قيد التقدم", waiting: "بانتظارك", blocked: "متوقف", done: "مكتمل", off: "مطفأ" };
const MISS = { tests: "اختبارات", "Android store text": "نص متجر Android", "iOS store text": "نص متجر iOS", screenshots: "لقطات الشاشة", "privacy file": "ملف الخصوصية", "release workflow": "سير عمل النشر", "release build": "نسخة النشر" };
const SPACES = { instinct: "عمر 1", agent2: "عمر 2" };
function badge(p) { return p.on ? p.status : (p.status === "running" || p.status === "progress" ? "off" : p.status); }
let notes = [], state = null, wh = null, tab = "overview", stageF = 0, shown = 60, busy = new Set(), projId = null, space = "instinct";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ltr = s => `<b class="ltr">${esc(s)}</b>`;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3500); }
async function api(path, opt = {}) {
  const sep = path.includes("?") ? "&" : "?";
  const r = await fetch(API + path + sep + "space=" + space, { ...opt, headers: { "x-passcode": localStorage.getItem(LS) || "", "content-type": "application/json" } });
  if (r.status === 401) { const e = new Error("auth"); e.auth = true; throw e; }
  if (!r.ok) throw new Error("http " + r.status);
  return r.json();
}
function sync(ok, txt) { $("#syncdot").className = "dot " + (ok ? "ok" : "bad"); $("#synctxt").textContent = txt; }
function ago(iso) { if (!iso) return ""; const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? "الآن" : m < 60 ? `منذ ${m} دقيقة` : `منذ ${Math.round(m / 60)} ساعة`; }
const when = iso => { const d = new Date(iso); return d.toLocaleDateString("ar-u-nu-latn", { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString("ar-u-nu-latn", { hour: "2-digit", minute: "2-digit" }); };
const days = iso => { const d = Math.floor((Date.now() - new Date(iso + "T00:00:00")) / 864e5); return d <= 0 ? "منذ اليوم" : d === 1 ? "منذ أمس" : d === 2 ? "بانتظار يومين" : d <= 10 ? `بانتظار ${d} أيام` : `بانتظار ${d} يومًا`; };
const ownChip = by => by === "user" ? `<span class="who you">أنت</span>` : `<span class="who agents">${SPACES[by] || "الوكيل"}</span>`;
const amr = n => n === 1 ? "أمر واحد يحتاجك" : n === 2 ? "أمران يحتاجانك" : n <= 10 ? `${n} أمور تحتاجك` : `${n} أمرًا يحتاجك`;

function stats() {
  const c = state.counts, st = c.stage, tot = c.apps;
  const on = state.projects.filter(p => p.on).length;
  const seg = SS.map(s => `<span class="s${s}" style="flex:${Math.max(st[s], 1)}" title="${STAGE[s]} ${st[s]}"></span>`).join("");
  const oyn = (state.onYou || []).length;
  $("#stats").innerHTML = [
    `<div class="card stat"><div class="k">تطبيقات في المستودع</div><div class="v">${tot.toLocaleString("en")}</div><div class="d">مستودعات RoidNet-Ai، استُبعد ${state.nonapp || 0} من غير التطبيقات</div><div class="seg">${seg}</div></div>`,
    `<div class="card stat"><div class="k">مبنية</div><div class="v">${st[5]}</div><div class="d">لها نسخة نشر. المنشور الموثّق ${c.published || 0}</div></div>`,
    `<div class="card stat"><div class="k">عليك</div><div class="v">${oyn}</div><div class="d">${oyn ? "أمور أحتاجها منك" : "لا شيء مطلوب منك"}</div></div>`,
    `<div class="card stat"><div class="k">عُدّل اليوم</div><div class="v">${c.touched}</div><div class="d">${esc(c.touchedNote || "")}</div></div>`,
    `<div class="card stat"><div class="k">مشاريع مفعّلة</div><div class="v">${on}<span style="color:var(--mut);font-size:22px"> / ${state.projects.length}</span></div><div class="d">${esc(state.summaryNote || "")}</div></div>`
  ].join("");
  const oy = state.onYou || [];
  $("#needs").innerHTML = oy.length ? `<div class="card needs" data-tab="onyou" role="button" tabindex="0"><div><b>${amr(oy.length)}</b><p>${esc(oy.slice(0, 3).map(x => x.title).join(" · "))}${oy.length > 3 ? " · وغيرها" : ""}</p></div><span class="btn primary go">اطلع على ما أحتاجه</span></div>` : "";
}
function projCard(p) {
  const st = badge(p);
  return `<article class="card proj ${p.on ? "on" : ""}" data-pid="${esc(p.id)}">
    <div class="head"><div><span class="pill st-${esc(st)}"><i></i>${STATUS[st] || esc(st)}</span><h3 style="margin-top:10px">${esc(p.title)}</h3></div>
    <button class="tgl" role="switch" aria-checked="${p.on}" aria-label="${esc(p.title)}" data-id="${esc(p.id)}" ${busy.has(p.id) ? "disabled" : ""}></button></div>
    <p>${esc(p.detail)}</p>
    ${(p.sub || []).map(s => `<div class="subp"><span class="sdot st-${esc(s.status)}"></span><div><b>${esc(s.title)}</b><div class="why2">${esc(s.detail)}</div>${s.reason ? `<div class="reason">${esc(s.reason)}</div>` : ""}</div></div>`).join("")}
    ${p.next ? `<div class="next"><span class="who ${p.owner === "you" ? "you" : "agents"}">${p.owner === "you" ? "عليك" : "الوكلاء"}</span><span>${esc(p.next)}</span></div>` : ""}
    ${noteLines("project", p.id)}
    <div class="row2"><button class="btn sm openp" data-id="${esc(p.id)}">صفحة المشروع</button><button class="btn sm addnote" data-type="project" data-id="${esc(p.id)}" data-label="${esc(p.title)}">أضف ملاحظة أو مهمة</button></div>
    <div class="foot"><span>${p.on ? "مفعّل. الوكلاء يعملون عليه" : "مطفأ"}</span><span>${p.updated ? "حُدّث " + ago(p.updated) : ""}</span></div></article>`;
}
function projects() {
  const empty = `<div class="card muted">لا مشاريع بعد في هذه المساحة.</div>`;
  $("#projects").innerHTML = (state.projects.length ? state.projects.map(projCard).join("") : empty) + pending() + `<button class="card addproj" id="addproj"><b>+</b><span>أضف مشروعًا</span></button>`;
}
function pending() {
  return notes.filter(n => n.target.type === "newproject" && n.status !== "done").map(n => `<article class="card proj"><div class="head"><div><span class="pill st-waiting"><i></i>مطلوب</span><h3 style="margin-top:10px">${esc(n.target.label)}</h3></div></div>
    <p>${esc(n.text.length > 220 ? n.text.slice(0, 220) + "..." : n.text)}</p>
    <div class="foot"><span class="nst ${n.status}">${n.status === "new" ? "أُرسل. يستلمه الوكلاء خلال 15 دقيقة" : "اطّلع عليه الوكلاء"}</span><span>${when(n.ts)}</span></div>${n.reply ? `<div class="reply">${esc(n.reply)}</div>` : ""}</article>`).join("");
}
function appCard(a, open) {
  const bar = [1, 2, 3, 4, 5].map(i => `<span class="${i <= a.s ? "f" : ""}"></span>`).join("");
  const miss = a.m.length ? a.m.map(x => `<span class="tag bad">${esc(MISS[x] || x)}</span>`).join("") : `<span class="tag good">لا شيء ناقص</span>`;
  return `<article class="card app ${open ? "open" : ""}" data-n="${esc(a.n)}"><div class="t"><span class="ring s${a.s}"></span>${ltr(a.n)}<em>${STAGE[a.s]}</em></div>
    <div class="bar">${bar}</div><div class="miss">${miss}</div>
    <dl class="detail"><dt>أُنشئ</dt><dd>${esc(a.c || "")}</dd><dt>آخر دفع</dt><dd>${esc(a.p || "")}</dd><dt>اختبارات</dt><dd>${a.t ?? "?"} ملفات</dd><dt>لقطات</dt><dd>${a.q ?? "?"} ملفات</dd>${a.d ? `<dt>نبذة</dt><dd>${ltr(a.d)}</dd>` : ""}${a.b ? `<dt>بناء</dt><dd>${ltr(a.b)}</dd>` : ""}${a.note ? `<dt>ملاحظة</dt><dd>${esc(a.note)}</dd>` : ""}</dl>
    <div class="appnotes">${noteLines("app", a.n)}<div class="row2"><button class="btn sm addnote" data-type="app" data-id="${esc(a.n)}" data-label="${esc(a.n)}">أضف ملاحظة أو مهمة</button></div></div></article>`;
}
function work() {
  $("#workcap").textContent = state.active.length ? `${state.active.length} تطبيقًا بدفعات حديثة. اضغط واحدًا للتفاصيل.` : "لا تطبيقات قيد العمل بعد في هذه المساحة.";
  $("#work").innerHTML = state.active.map(a => appCard(a)).join("");
}
function donut() {
  const st = state.counts.stage, tot = state.counts.apps || 0, R = 52, C = 2 * Math.PI * R; let off = 0;
  const col = { 5: "#d6a8f5", 4: "#38d27a", 3: "#f0c030", 2: "#ff9a3d", 1: "#ff5d5d" };
  const arcs = tot ? SS.map(s => { const l = C * st[s] / tot, el = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${col[s]}" stroke-width="16" stroke-dasharray="${l} ${C - l}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`; off += l; return el; }).join("") : "";
  $("#donut").innerHTML = `<svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label="التطبيقات حسب المرحلة"><circle r="${R}" cx="70" cy="70" fill="none" stroke="#2b2b30" stroke-width="16"/>${arcs}<text x="70" y="68" text-anchor="middle" fill="#f2f2f4" font-size="26" font-weight="700">${tot}</text><text x="70" y="86" text-anchor="middle" fill="#9a9aa3" font-size="11">تطبيق</text></svg>`;
  $("#legend").innerHTML = SS.map(s => `<li><span class="ring s${s}"></span><b>${st[s]}</b>${STAGE[s]}</li>`).join("");
}
function chips() {
  const st = state.counts.stage;
  $("#chips").innerHTML = [[0, "الكل " + state.counts.apps], ...SS.map(s => [s, STAGE[s] + " " + st[s]])].map(([s, l]) => `<button class="chip ${stageF === s ? "on" : ""}" data-s="${s}">${l}</button>`).join("");
}
function warehouse() {
  if (!wh) { $("#wh").innerHTML = ""; return; }
  const q = $("#q").value.trim().toLowerCase();
  const rows = wh.apps.filter(a => (!stageF || a.s === stageF) && (!q || a.n.toLowerCase().includes(q)));
  $("#whcap").textContent = rows.length ? `${rows.length} تطبيقًا مطابقًا. اضغط واحدًا لفتح تفاصيله.` : "لا تطبيقات بعد في هذه المساحة.";
  $("#wh").innerHTML = rows.slice(0, shown).map(a => appCard(a)).join("");
  $("#more").hidden = rows.length <= shown;
  $("#more").textContent = `أظهر المزيد (متبقٍ ${rows.length - shown})`;
}
const NST = { new: "أُرسلت", open: "مفتوحة", seen: "اطّلع عليها الوكلاء", done: "منجزة" };
function noteLines(type, id) {
  const ns = notes.filter(n => n.target.type === type && n.target.id === id && n.status !== "done").slice(-2);
  return ns.map(n => `<div class="noteline"><span class="nst ${n.status}">${NST[n.status] || n.status}</span> ${ownChip(n.by)} ${esc(n.kind === "task" ? "مهمة: " : "")}${esc(n.text.length > 140 ? n.text.slice(0, 140) + "..." : n.text)}<div class="meta">${when(n.ts)}</div>${n.reply ? `<div class="reply">${esc(n.reply)}</div>` : ""}</div>`).join("");
}
function onyou() {
  const oy = state.onYou || [];
  $("#oycap").textContent = oy.length ? `${oy.length} أمور لا يستطيع غيرك فعلها. كل واحد يوضح ما يعطّله. اضغط ردّ للإجابة هنا.` : "لا شيء بانتظارك في هذه المساحة.";
  $("#onyou").innerHTML = oy.map(x => {
    const pr = state.projects.find(p => p.id === x.project);
    const tgt = x.app ? { type: "app", id: x.app, label: x.app } : { type: "project", id: x.project, label: (pr ? pr.title : x.project) + (x.sub ? ": " + x.sub : "") };
    return `<article class="card oy proj"><div class="head"><div><span class="pill st-waiting"><i></i>${x.size === "small" ? "سريعة" : "عليك"}</span><h3 style="margin-top:10px">${esc(x.title)}</h3>${x.sub ? `<div class="why2">${pr ? esc(pr.title) : ""}: ${esc(x.sub)}</div>` : ""}</div></div>
      <p class="why">${esc(x.ask)}</p><div class="blk"><b>يعطّل:</b> ${esc(x.blocks)}</div>
      ${x.app ? noteLines(tgt.type, tgt.id) : ""}
      <div class="row2"><button class="btn primary sm addnote" data-type="${tgt.type}" data-id="${esc(tgt.id)}" data-label="${esc(tgt.label)}" data-re="${esc(x.title)}">ردّ</button><span class="age">${days(x.since)}</span></div></article>`;
  }).join("");
}
function notesTab() {
  const ns = notes.slice().reverse();
  $("#notes").innerHTML = ns.length ? ns.map(n => `<article class="card note"><div class="tgt">${n.target.type === "general" ? "عامة" : n.target.type === "newproject" ? "طلب مشروع جديد" : n.target.type === "project" ? "مشروع" : "تطبيق"}${n.target.type === "general" ? "" : ": " + esc(n.target.label)} · ${when(n.ts)} · ${ownChip(n.by)}</div>
    <p>${esc(n.kind === "task" ? "مهمة: " : "")}${esc(n.text)}</p>
    <div class="row2"><span class="nst ${n.status}">${NST[n.status] || n.status}${n.status === "seen" && n.seenAt ? " " + when(n.seenAt) : ""}</span><button class="btn sm donebtn" data-id="${esc(n.id)}" data-done="${n.status === "done" ? 0 : 1}">${n.status === "done" ? "إعادة فتح" : "وضع علامة منجزة"}</button></div>
    ${n.reply ? `<div class="reply"><b>الوكلاء:</b> ${esc(n.reply)}</div>` : ""}</article>`).join("") : `<div class="card muted">لا ملاحظات بعد. استخدم «أضف ملاحظة أو مهمة» على أي بطاقة.</div>`;
}
function badges() {
  const oy = (state.onYou || []).length;
  const b1 = $("#b-onyou"); b1.hidden = !oy; b1.textContent = oy;
  const open = notes.filter(n => n.status !== "done").length, b2 = $("#b-notes"); b2.hidden = !open; b2.textContent = open;
}
/* ---- project page ---- */
function taskItem(t) {
  return `<div class="titem" data-id="${esc(t.id)}"><span class="dhandle" title="اسحب لإعادة الترتيب">⠿</span><span class="ttext">${esc(t.text)}</span>${ownChip(t.by)}<button class="tdel" data-id="${esc(t.id)}" aria-label="حذف المهمة">✕</button></div>`;
}
function renderProj() {
  const p = state && state.projects.find(x => x.id === projId);
  const el = $("#projpage");
  if (!p) { el.innerHTML = `<p class="backrow"><a href="#/" class="backlink">&#10554; كل المشاريع</a></p><div class="card muted">المشروع غير موجود.</div>`; return; }
  const st = badge(p);
  const tlist = (state.tasks || {})[p.id] || [];
  const rules = (state.rules || {})[p.id] || "";
  el.innerHTML = `
  <p class="backrow"><a href="#/" class="backlink">&#10554; كل المشاريع</a></p>
  <article class="card proj ${p.on ? "on" : ""}">
    <div class="head"><div><span class="pill st-${esc(st)}"><i></i>${STATUS[st] || esc(st)}</span><h3 style="margin-top:10px">${esc(p.title)}</h3></div>
    <button class="tgl" role="switch" aria-checked="${p.on}" aria-label="${esc(p.title)}" data-id="${esc(p.id)}" ${busy.has(p.id) ? "disabled" : ""}></button></div>
    <p>${esc(p.detail)}</p>
    ${(p.sub || []).map(s => `<div class="subp"><span class="sdot st-${esc(s.status)}"></span><div><b>${esc(s.title)}</b><div class="why2">${esc(s.detail)}</div>${s.reason ? `<div class="reason">${esc(s.reason)}</div>` : ""}</div></div>`).join("")}
    ${p.next ? `<div class="next"><span class="who ${p.owner === "you" ? "you" : "agents"}">${p.owner === "you" ? "عليك" : "الوكلاء"}</span><span>${esc(p.next)}</span></div>` : ""}
  </article>
  <article class="card">
    <h3 class="sect">المهام</h3>
    <p class="muted">اسحب مهمة من مقبضها لإعادة ترتيبها. تعديلاتك تصل الوكلاء خلال 15 دقيقة.</p>
    <div class="tlist" id="tlist">${tlist.length ? tlist.map(taskItem).join("") : `<div class="muted">لا مهام بعد.</div>`}</div>
    <form id="taskform" class="taskform"><input id="tasktext" class="search" maxlength="300" placeholder="مهمة جديدة..." autocomplete="off" required><button class="btn primary" type="submit">إضافة</button></form>
  </article>
  <article class="card rules">
    <h3 class="sect">ملف القواعد</h3>
    <p class="rulebanner">الوكلاء يقرأون هذا الملف قبل أي عمل على هذا المشروع.</p>
    <div id="rulesview" class="rulesview">${esc(rules) || "لا قواعد بعد."}</div>
    <div class="row2" style="margin-top:10px"><button class="btn sm" id="rulesedit">تعديل</button></div>
    <form id="rulesform" hidden><textarea id="rulestext" rows="14" maxlength="8000"></textarea><div class="dlgbtn"><button type="button" class="btn" id="rulescancel">إلغاء</button><button type="submit" class="btn primary">حفظ</button></div><p class="muted small">تصل تعديلاتك إلى الوكلاء خلال 15 دقيقة.</p></form>
  </article>
  <article class="card">
    <h3 class="sect">الملاحظات</h3>
    <div id="projnotes">${noteLines("project", p.id) || `<div class="muted">لا ملاحظات بعد.</div>`}</div>
    <div class="row2" style="margin-top:10px"><button class="btn sm addnote" data-type="project" data-id="${esc(p.id)}" data-label="${esc(p.title)}">أضف ملاحظة أو مهمة</button></div>
  </article>`;
}
/* ---- render & load ---- */
function showTab(t) {
  document.querySelectorAll(".tab").forEach(s => s.hidden = s.id !== "tab-" + t);
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === t));
}
function render() {
  if (!state) return;
  stats(); projects(); work(); donut(); chips(); warehouse(); onyou(); notesTab(); badges();
  const m = $("#method"); if (m) m.textContent = state.counts.method || "";
  if (projId) renderProj();
}
async function load(first) {
  try {
    state = await api("/api/state");
    try { notes = (await api("/api/notes")).notes || []; } catch (e) { notes = []; }
    $("#lock").hidden = true; $("#app").hidden = false;
    sync(true, "تمت المزامنة الآن");
    render();
    if (!wh) { api("/api/warehouse").then(w => { wh = w; warehouse(); }).catch(() => {}); }
  } catch (e) {
    if (e.auth) { localStorage.removeItem(LS); $("#lock").hidden = false; $("#app").hidden = true; if (!first) { $("#lockerr").textContent = "كلمة المرور غير صحيحة"; $("#lockerr").hidden = false; } }
    else { sync(false, "غير متصل"); if (!state) { $("#lockerr").textContent = "تعذر الوصول إلى خدمة البيانات"; $("#lockerr").hidden = false; } }
  }
}
async function toggle(id) {
  const p = state.projects.find(x => x.id === id); if (!p || busy.has(id)) return;
  const prev = p.on; p.on = !prev; busy.add(id); projects(); stats(); if (projId) renderProj();
  try { const r = await api("/api/toggle", { method: "POST", body: JSON.stringify({ id, on: p.on }) }); Object.assign(p, r.project || {}); }
  catch (e) { p.on = prev; toast("تعذر حفظ المفتاح. حاول مجددًا."); }
  busy.delete(id); projects(); stats(); if (projId) renderProj();
}
/* ---- note dialog ---- */
let tgt = null;
function openNote(t, re) { tgt = t; $("#pnamewrap").hidden = t.type !== "newproject"; $("#pname").required = t.type === "newproject"; $("#pname").value = ""; $("#dlgtitle").textContent = t.type === "newproject" ? "أضف مشروعًا" : t.type === "general" ? "ملاحظة عامة" : (t.type === "project" ? "ملاحظة على مشروع" : "ملاحظة على تطبيق"); $("#dlgsub").textContent = t.type === "newproject" ? "سمّه واكتب ما تريد. وكلاؤك يبدؤونه." : t.type === "general" ? "لوكلاءك. أي شيء." : t.label; $("#notetext").value = re ? "ردًا على: " + re + "\n" : ""; $("#dlg").showModal(); $("#notetext").focus(); }
$("#dlgcancel").addEventListener("click", () => $("#dlg").close());
/* ---- routing ---- */
function route() {
  const m = location.hash.match(/#\/p\/([\w-]+)/);
  projId = m ? m[1] : null;
  if (projId) { showTab("project"); if (state) renderProj(); }
  else if (state) showTab(tab);
}
window.addEventListener("hashchange", route);
/* ---- events ---- */
document.addEventListener("submit", async e => {
  const f = e.target;
  if (f.id === "noteform") {
    e.preventDefault(); const text = $("#notetext").value.trim(); if (!text || !tgt) return;
    const kind = document.querySelector("input[name=kind]:checked").value;
    if (tgt.type === "newproject") { const nm = $("#pname").value.trim(); if (!nm) return; tgt = { type: "newproject", id: nm.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60), label: nm }; }
    $("#dlg").close();
    try { const r = await api("/api/notes", { method: "POST", body: JSON.stringify({ target: tgt, text, kind }) }); notes.push(r.note); render(); toast("أُرسلت. يقرؤها وكلاؤك خلال 15 دقيقة."); }
    catch (er) { toast("تعذر إرسال الملاحظة. حاول مجددًا."); }
  }
  if (f.id === "taskform") {
    e.preventDefault(); const inp = $("#tasktext"); const text = inp.value.trim(); if (!text || !projId) return; inp.value = "";
    try { const r = await api("/api/tasks", { method: "POST", body: JSON.stringify({ project: projId, text }) }); (state.tasks[projId] = state.tasks[projId] || []).push(r.task); renderProj(); toast("أُضيفت المهمة. تصل الوكلاء خلال 15 دقيقة."); }
    catch (er) { toast("تعذر إضافة المهمة."); }
  }
  if (f.id === "rulesform") {
    e.preventDefault(); const text = $("#rulestext").value;
    try { await api("/api/rules", { method: "PUT", body: JSON.stringify({ project: projId, text }) }); (state.rules = state.rules || {})[projId] = text; renderProj(); toast("حُفظت القواعد. تصل الوكلاء خلال 15 دقيقة."); }
    catch (er) { toast("تعذر حفظ القواعد."); }
  }
});
document.addEventListener("click", async e => {
  const an = e.target.closest(".addnote"); if (an) { e.stopPropagation(); openNote({ type: an.dataset.type, id: an.dataset.id, label: an.dataset.label }, an.dataset.re); return; }
  if (e.target.closest("#addproj")) { openNote({ type: "newproject", id: "", label: "" }); return; }
  if (e.target.id === "newgen") { openNote({ type: "general", id: "", label: "عامة" }); return; }
  const db = e.target.closest(".donebtn"); if (db) { api("/api/notes/done", { method: "POST", body: JSON.stringify({ id: db.dataset.id, done: db.dataset.done === "1" }) }).then(r => { const n = notes.find(x => x.id === r.note.id); Object.assign(n, r.note); render(); }).catch(() => toast("تعذر تحديث الملاحظة.")); return; }
  const sp = e.target.closest("[data-space]"); if (sp && sp.dataset.space !== space) { space = sp.dataset.space; document.querySelectorAll("[data-space]").forEach(b => b.classList.toggle("on", b === sp)); state = null; wh = null; notes = []; projId = null; if (location.hash) history.replaceState(null, "", location.pathname + location.search); showTab(tab = "overview"); sync(true, "جارٍ التحميل"); load(true); return; }
  const t = e.target.closest("[data-tab]"); if (t) { tab = t.dataset.tab; showTab(tab); return; }
  const g = e.target.closest(".tgl"); if (g) { toggle(g.dataset.id); return; }
  const op = e.target.closest(".openp"); if (op) { location.hash = "#/p/" + op.dataset.id; return; }
  const c = e.target.closest(".chip"); if (c) { stageF = +c.dataset.s; shown = 60; chips(); warehouse(); return; }
  if (e.target.id === "more") { shown += 90; warehouse(); return; }
  const td = e.target.closest(".tdel"); if (td) { const id = td.dataset.id; try { await api("/api/tasks/delete", { method: "POST", body: JSON.stringify({ project: projId, id }) }); state.tasks[projId] = state.tasks[projId].filter(x => x.id !== id); renderProj(); toast("حُذفت المهمة. يصل ذلك الوكلاء خلال 15 دقيقة."); } catch (er) { toast("تعذر حذف المهمة."); } return; }
  if (e.target.id === "rulesedit") { $("#rulestext").value = (state.rules || {})[projId] || ""; $("#rulesform").hidden = false; $("#rulesview").hidden = true; e.target.hidden = true; $("#rulestext").focus(); return; }
  if (e.target.id === "rulescancel") { $("#rulesform").hidden = true; $("#rulesview").hidden = false; $("#rulesedit").hidden = false; return; }
  const pc = e.target.closest(".card.proj[data-pid]"); if (pc && !e.target.closest("button,a,.tgl,.addnote")) { location.hash = "#/p/" + pc.dataset.pid; return; }
  const a = e.target.closest(".app"); if (a && !e.target.closest(".appnotes")) a.classList.toggle("open");
});
/* ---- drag to reorder ---- */
let drag = null;
document.addEventListener("pointerdown", e => {
  const h = e.target.closest(".dhandle"); if (!h) return;
  e.preventDefault();
  const item = h.closest(".titem");
  drag = { item, list: item.parentElement };
  item.classList.add("dragging");
});
document.addEventListener("pointermove", e => {
  if (!drag) return;
  const items = [...drag.list.querySelectorAll(".titem:not(.dragging)")];
  const y = e.clientY;
  const after = items.find(el => { const r = el.getBoundingClientRect(); return y < r.top + r.height / 2; });
  if (after) drag.list.insertBefore(drag.item, after); else drag.list.appendChild(drag.item);
});
document.addEventListener("pointerup", async () => {
  if (!drag) return;
  const item = drag.item; item.classList.remove("dragging"); const list = drag.list; drag = null;
  const ids = [...list.querySelectorAll(".titem")].map(x => x.dataset.id);
  const cur = (state.tasks[projId] || []).map(x => x.id);
  if (ids.join() === cur.join()) return;
  state.tasks[projId] = ids.map(id => state.tasks[projId].find(x => x.id === id));
  try { await api("/api/tasks/reorder", { method: "POST", body: JSON.stringify({ project: projId, ids }) }); toast("أُعيد الترتيب. يصل ذلك الوكلاء خلال 15 دقيقة."); }
  catch (er) { toast("تعذر حفظ الترتيب."); load(true); }
});
$("#q").addEventListener("input", () => { shown = 60; warehouse(); });
$("#lockform").addEventListener("submit", e => { e.preventDefault(); localStorage.setItem(LS, $("#pass").value); $("#lockerr").hidden = true; load(false); });
const th = (location.hash.match(/tab=(\w+)/) || [])[1]; if (th) setTimeout(() => { const b = document.querySelector(`[data-tab=${th}]`); b && b.click(); }, 0);
const hm = location.hash.match(/p=([^&/]+)/); if (hm && !location.hash.startsWith("#/p/")) { localStorage.setItem(LS, decodeURIComponent(hm[1])); history.replaceState(null, "", location.pathname + location.search); }
route();
if (localStorage.getItem(LS)) load(true); else $("#lock").hidden = false;
setInterval(() => { if (!$("#app").hidden && !document.hidden) load(true); }, 30000);
})();
