const BUILD = "68";
(async () => { try { const v = (await (await fetch("version.txt?t=" + Date.now(), { cache: "no-store" })).text()).trim(); if (v && v !== BUILD && !sessionStorage.getItem("rn_reload_" + v)) { sessionStorage.setItem("rn_reload_" + v, "1"); location.replace(location.pathname + "?r=" + Date.now() + location.hash); } } catch (e) {} })();
(() => {
const API = (window.ROID_API || "").replace(/\/$/, "");
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const LS = "roid.pass";
const STATUS = { running: "يعمل", progress: "قيد التقدم", waiting: "بانتظارك", blocked: "متوقف", done: "مكتمل", off: "مطفأ" };
const SPACES = { instinct: "عمر 1", agent2: "عمر 2" };
function badge(p) { return p.on ? p.status : "off"; }
const OVR = "rn_ovr";
const getOvr = () => { try { return JSON.parse(localStorage.getItem(OVR) || "{}"); } catch (e) { return {}; } };
function applyOvr() { const o = getOvr(), now = Date.now(); let ch = false; for (const k in o) { if (now - o[k].t > 120000) { delete o[k]; ch = true; continue; } const p = state.projects.find(x => x.id === k && o[k].s === space); if (p) p.on = o[k].on; } if (ch) localStorage.setItem(OVR, JSON.stringify(o)); }
let notes = [], accs = [], state = null, tab = "overview", busy = new Set(), projId = null, space = "instinct";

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
function syncNow() { sync(true, "آخر مزامنة " + new Date().toLocaleTimeString("ar-u-nu-latn", { hour: "2-digit", minute: "2-digit" })); }
function ago(iso) { if (!iso) return ""; const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? "الآن" : m < 60 ? `منذ ${m} دقيقة` : `منذ ${Math.round(m / 60)} ساعة`; }
const when = iso => { const d = new Date(iso); return d.toLocaleDateString("ar-u-nu-latn", { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString("ar-u-nu-latn", { hour: "2-digit", minute: "2-digit" }); };
const days = iso => { const d = Math.floor((Date.now() - new Date(iso + "T00:00:00")) / 864e5); return d <= 0 ? "منذ اليوم" : d === 1 ? "منذ أمس" : d === 2 ? "بانتظار يومين" : d <= 10 ? `بانتظار ${d} أيام` : `بانتظار ${d} يومًا`; };
let editT = null, editOY = null, pdMode = null, pdId = null, pdArm = false, boxScope = null;
const ASGL = { user: "عليك", agent1: "عمر 1", agent2: "عمر 2" };
const WRL = { user: "أنت", instinct: "عمر 1", agent: "عمر 1", agent1: "عمر 1", agent2: "عمر 2" };
const asgSel = (cls, cur, extra = "") => `<select class="${cls}" ${extra} aria-label="الإسناد">${["user", "agent1", "agent2"].map(v => `<option value="${v}" ${v === cur ? "selected" : ""}>${ASGL[v]}</option>`).join("")}</select>`;
const ownChip = by => by === "user" ? `<span class="who you">أنت</span>` : `<span class="who agents">${SPACES[by] || "الوكيل"}</span>`;
const amr = n => n === 1 ? "أمر واحد يحتاجك" : n === 2 ? "أمران يحتاجانك" : n <= 10 ? `${n} أمور تحتاجك` : `${n} أمرًا يحتاجك`;
const sinceTxt = iso => { if (!iso) return ""; const d = Math.floor((Date.now() - new Date(iso.length === 10 ? iso + "T00:00:00" : iso)) / 864e5); return d <= 0 ? "منذ اليوم" : d === 1 ? "منذ أمس" : d === 2 ? "منذ يومين" : d <= 10 ? `منذ ${d} أيام` : `منذ ${d} يومًا`; };

function blockerList() {
  const out = [], oy = state.onYou || [], openOy = oy.filter(x => !x.done);
  if (space !== "instinct") openOy.forEach(x => out.push({ what: x.blocks || x.title, why: x.title, who: "عليك", since: x.since }));
  state.projects.forEach(p => {
    const subs = (p.sub || []).filter(x => x.status === "blocked" || x.status === "waiting");
    subs.forEach(x => { const lnk = x.oy && oy.some(o => o.id === x.oy); if (!lnk) out.push({ what: x.title, why: x.reason || x.detail || "", who: "", since: "" }); });
    if (!(p.sub || []).length && (p.status === "blocked" || p.status === "waiting")) out.push({ what: p.title, why: p.next || p.detail || "", who: "", since: p.updated || "" });
  });
  return out.sort((a, b) => (a.since || "9").localeCompare(b.since || "9"));
}
function stats() {
  const on = state.projects.filter(p => p.on).length, tasks = Object.values(state.tasks || {}).flat().filter(x => !x.done);
  const oyn = (state.onYou || []).filter(x => !x.done).length, tUser = tasks.filter(x => x.assignee === "user").length, tAg = tasks.length - tUser;
  const today = dayKey(new Date().toISOString()), wk = Date.now() - 7 * 864e5;
  const aT = accs.filter(a => dayKey(a.ts) === today).length, aW = accs.filter(a => new Date(a.ts) >= wk).length;
  const bs = blockerList(), bl = bs.length;
  const nw = (state.now || []).length;
  $("#statstrip").innerHTML = [
    `<button class="sitem c-ok" data-scroll="accomp"><span class="v">${aT}</span><span class="k">أُنجز اليوم</span><span class="s">${aW} هذا الأسبوع</span></button>`,
    `<button class="sitem c-hold" data-tab="onyou"><span class="v">${oyn + tUser}</span><span class="k">بانتظارك</span><span class="s">بنود + مهام مسندة لك</span></button>`,
    `<button class="sitem c-ok" data-scroll="nowsec"><span class="v">${nw}</span><span class="k">شغالة حالياً</span><span class="s">مهام في يد الوكلاء</span></button>`,
    `<button class="sitem" data-scroll="projects"><span class="v">${tAg}</span><span class="k">عند الوكلاء</span><span class="s">مهام مفتوحة</span></button>`,
    `<button class="sitem" data-scroll="projects"><span class="v">${on}<small style="color:var(--mut2);font-size:15px">/${state.projects.length}</small></span><span class="k">مشاريع مفعّلة</span><span class="s">المفاتيح توجّه العمل</span></button>`
  ].join("");
  const bc = $("#bcount"); bc.hidden = !bl; bc.textContent = bl;
  $("#blockerslist").innerHTML = bs.length ? bs.map(b => `<div class="brow"><div class="bwhat">${esc(b.what)}</div><div class="bwhy">بانتظار: ${esc(b.why)}</div><div class="bmeta">${b.who ? `<span class="who you">${esc(b.who)}</span>` : ""}${b.since ? `<span>${sinceTxt(b.since)}</span>` : ""}</div></div>`).join("") : `<div class="muted">لا شيء مؤخّر.</div>`;
  const oy = (state.onYou || []).filter(x => !x.done), ut2 = utList(), needN = oy.length + ut2.length;
  $("#needs").innerHTML = needN ? `<div class="card needs" data-tab="onyou" role="button" tabindex="0"><span class="ic">⚡</span><div><b>${amr(needN)}</b><p>${esc(oy.concat(ut2.map(u => ({ title: u.text }))).slice(0, 3).map(x => x.title).join(" · "))}${needN > 3 ? " · وغيرها" : ""}</p></div><span class="btn primary sm go">اطلع عليها</span></div>` : "";
  if (space === "instinct") showOwnerCount();
  const pc = $("#pcount"); if (pc) pc.textContent = state.projects.length ? state.projects.length : "";
}
const dayKey = iso => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
const accCard = a => { const pr = a.project && state.projects.find(p => p.id === a.project); return `<article class="card accitem" data-id="${esc(a.id)}"><div class="acch"><span class="accdot"></span><div class="acct"><b>${esc(a.title)}</b><div class="meta">${new Date(a.ts).toLocaleTimeString("ar-u-nu-latn", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" })}${pr ? " · " + esc(pr.title) : ""} · ${esc(WRL[a.by] || a.by)}</div></div><span class="acchev">‹</span></div><div class="accdet">${a.details ? esc(a.details) : "لا تفاصيل مسجّلة بعد."}</div></article>`; };
function accomp() {
  const today = dayKey(new Date().toISOString()), t = accs.filter(a => dayKey(a.ts) === today), old = accs.filter(a => dayKey(a.ts) !== today);
  $("#acccap").textContent = t.length ? `${t.length} اليوم · اضغط واحدة لترى ما تم فعلًا` : "لا شيء مسجّل اليوم بعد";
  $("#accomp").innerHTML = t.map(accCard).join("") + (old.length ? `<details class="donearea"><summary>سابقًا (${old.length})</summary>${old.map(accCard).join("")}</details>` : "");
}
const taskProg = tl => { const td = tl.filter(x => x.done).length, pct = Math.round(td / tl.length * 100);
  return `<div class="pnum"><div class="pnrow"><span class="pnbig">${td}<span class="pnsep">/</span>${tl.length}</span><span class="pnlbl">مهام مكتملة</span><span class="pnpct">${pct}٪</span></div><div class="ppbar"><span style="width:${pct}%"></span></div></div>`; };
const cntr = p => {
  if (p.target > 0) { const pct = Math.round((p.current || 0) / p.target * 100);
    return `<div class="pnum"><div class="pnrow"><span class="pnbig">${p.current || 0}<span class="pnsep">/</span>${p.target}</span>${p.clabel ? `<span class="pnlbl">${esc(p.clabel)}</span>` : ""}<span class="pnpct">${pct}٪</span></div><div class="ppbar"><span style="width:${Math.min(100, pct)}%"></span></div></div>`; }
  if (p.current > 0) return `<div class="pnum"><div class="pnrow"><span class="pnbig">${p.current}</span>${p.clabel ? `<span class="pnlbl">${esc(p.clabel)}</span>` : ""}</div></div>`;
  return "";
};
const subLine = s => {
  const oy = s.oy && (state.onYou || []).find(o => o.id === s.oy), resolved = !!(oy && oy.done);
  const ns = resolved ? (oy.notes || []) : [], last = ns.length ? ns[ns.length - 1] : null;
  const ans = resolved ? String((last && (last.text || last.title)) || last || "").slice(0, 160) : "";
  const chk = s.oy && oy ? `<button class="oychk sm ${resolved ? "on" : ""}" data-id="${esc(s.oy)}" data-done="${resolved ? 0 : 1}" role="checkbox" aria-checked="${resolved}" aria-label="تم"></button>` : `<span class="sdot st-${resolved ? "done" : esc(s.status)}"></span>`;
  return `<div class="subp">${chk}<div><b>${esc(s.title)}</b><div class="why2">${esc(s.detail)}</div>${resolved ? `<div class="resolved">أجبت: ${esc(ans || "تمت الإجابة")}</div>` : (s.reason ? `<div class="reason">${esc(s.reason)}</div>` : "")}</div></div>`;
};
function projCard(p) {
  const st = badge(p), tl = (state.tasks || {})[p.id] || [], td = tl.filter(x => x.done).length;
  return `<article class="card pcard ${p.on ? "on" : ""}" data-pid="${esc(p.id)}">
    <div class="pc-top"><span class="pill st-${esc(st)}"><i></i>${STATUS[st] || esc(st)}</span>
    <button class="tgl" role="switch" aria-checked="${p.on}" aria-label="${esc(p.title)}" data-id="${esc(p.id)}" ${busy.has(p.id) ? "disabled" : ""}></button></div>
    <h3>${esc(p.title)}</h3>
    <p class="pd oneline">${esc(p.detail)}</p>
    ${cntr(p)}
    ${tl.length ? taskProg(tl) : ""}
    <div class="pc-actions"><button class="btn primary sm openp grow" data-id="${esc(p.id)}">فتح المشروع</button><button class="ibtn pedit" data-id="${esc(p.id)}" title="تعديل المشروع" aria-label="تعديل المشروع">✎</button><button class="ibtn addnote" data-type="project" data-id="${esc(p.id)}" data-label="${esc(p.title)}" title="أضف ملاحظة أو مهمة" aria-label="أضف ملاحظة أو مهمة">＋</button><span class="pmv"><button class="ibtn pmove" data-id="${esc(p.id)}" data-dir="-1" title="قدّم" aria-label="قدّم">▶</button><button class="ibtn pmove" data-id="${esc(p.id)}" data-dir="1" title="أخّر" aria-label="أخّر">◀</button></span></div>
    <div class="pc-foot"><span>${p.on ? "مفعّل. الوكلاء يعملون عليه" : "مطفأ"}</span><span>${p.updated ? "حُدّث " + ago(p.updated) : ""}</span></div></article>`;
}
function projects() {
  const empty = `<div class="card muted">لا مشاريع بعد في هذه المساحة. أضف أول مشروع من الزر أدناه.</div>`;
  $("#projects").innerHTML = (state.projects.length ? state.projects.map(projCard).join("") : empty) + pending() + `<button class="card addproj" id="addproj"><b>+</b><span>أضف مشروعًا</span></button>`;
}
function pending() {
  return notes.filter(n => n.target.type === "newproject" && n.status !== "done").map(n => `<article class="card pcard"><div class="pc-top"><span class="pill st-waiting"><i></i>مطلوب</span></div>
    <h3>${esc(n.target.label)}</h3>
    <p class="pd">${esc(n.text.length > 220 ? n.text.slice(0, 220) + "..." : n.text)}</p>
    <div class="pc-foot"><span class="nst ${n.status}">${n.status === "new" ? "أُرسل. يستلمه الوكلاء خلال 15 دقيقة" : "اطّلع عليه الوكلاء"}</span><span>${when(n.ts)}</span></div>${n.reply ? `<div class="reply">${esc(n.reply)}</div>` : ""}</article>`).join("");
}
/* ---- generic project collections ---- */
const workBatch = pid => space === "instinct" && pid === "pr2";
const hasWorkBatch = (c, pid) => workBatch(pid) && c.rows.some(r => r.workStatus === "active");
const NEW10 = ["ykstytdeneme","kpssales","ekpssprep","learnarabic","nooraniqaida.learnquran","ehliyetsinav","series7series63","dgsprep","yds","turkishforarabic"];
const coll = {}; let cui = { pid: null, stage: 0, q: "", shown: 60 };
const nTarget = (pid, key) => pid === "pr2" ? { type: "app", id: key } : { type: "item", id: pid + ":" + key };
const cTitle = c => c.columns.find(x => x.type === "title") || c.columns[0];
const cStage = c => c.columns.find(x => x.type === "stage");
const isLatin = v => /^[\x00-\x7f]+$/.test(String(v));
function cellVal(col, v) {
  if (v === undefined || v === null || v === "") return "";
  if (col.type === "number") return esc(v);
  if (col.type === "ltr") return ltr(v);
  if (col.type === "stage") return esc((col.options || {})[v] || v);
  if (col.type === "list") return (Array.isArray(v) ? v : [v]).map(x => esc((col.options || {})[x] || x)).join("، ");
  return esc(v);
}
const PGAPPS = { "zakatcalculator": "zakat", "sleepsounds.whitenoise": "sleep", "invoice": "invoice", "cdlprep": "cdl", "citizenshiptest": "citizen", "savingscircle.organizer": "jamiya", "agecalculator.hijri": "hijri", "quitvaping.vapefree": "vape" };
const pgid = (k, st) => { const kk = String(k).replace(/^com\.roidnet\./, ""); return PGAPPS[kk] || ((st >= 5 || ((state.tasks || {})["app-" + kk.replace(/[^a-z0-9]/g, "").slice(0, 30)] || []).length) ? kk.replace(/[^a-z0-9]/g, "").slice(0, 30) : ""); };
const ctOpen = new Set(), ctSec = new Set(), ctDone = new Set(), ctHid = new Set();
const ctTitle = t => { const x = String(t.text).split(/\. /)[0]; return x.length > 70 ? x.slice(0, 68) + "…" : x; };
const cardTasks = (key, st) => { const g = pgid(key, st); if (!g) return ""; const tp = "app-" + g, tl = (state.tasks || {})[tp] || [], op = tl.filter(x => !x.done && !x.hidden), dn = tl.filter(x => x.done && !x.hidden), hd = tl.filter(x => x.hidden), mine = op.filter(x => x.assignee === "user").length;
  const full = t => `<div class="ctfull"><div class="ttext">${esc(t.text)}</div>${t.value ? `<div class="tval"><textarea class="tvin" readonly dir="ltr" rows="${Math.min(7, t.value.split("\n").length)}">${esc(t.value)}</textarea><button type="button" class="btn sm primary tvcp">نسخ</button></div>` : ""}${(t.notes || []).map(n => `<div class="noteline">${esc(n.text)}</div>`).join("")}<div class="ctacts">${true ? `<button class="btn sm cthide" data-p="${tp}" data-id="${esc(t.id)}" data-h="${t.hidden ? 0 : 1}">${t.hidden ? "إظهار" : "إخفاء نهائيًا"}</button>` : ""}<button class="btn sm ctdel" data-p="${tp}" data-id="${esc(t.id)}">حذف</button></div></div>`;
  const row = t => `<div class="ctask ${t.done ? "isdone" : ""}"><button class="tchk ${t.done ? "on" : ""}" data-p="${tp}" data-id="${esc(t.id)}" data-done="${t.done ? 0 : 1}" role="checkbox" aria-checked="${!!t.done}" aria-label="تمت"></button><div class="ctm"><button class="ctrow" data-k="${tp}/${esc(t.id)}"><span class="ctt">${esc(ctTitle(t))}</span>${t.assignee === "user" && !t.done ? `<span class="ctme">عليك</span>` : ""}${t.value ? `<span class="ctcp">نسخ ⧉</span>` : ""}<i>${ctOpen.has(tp + "/" + t.id) ? "▴" : "▾"}</i></button>${ctOpen.has(tp + "/" + t.id) ? full(t) : ""}</div></div>`;
  const secOpen = ctSec.has(tp), dOpen = ctDone.has(tp), hOpen = ctHid.has(tp);
  return `<div class="ctasks"><button class="ctsec" data-k="${tp}"><b>المهام</b><span>${op.length ? op.length + " مفتوحة" : "لا مهام مفتوحة"}</span>${mine ? `<span class="ctme">عليك ${mine}</span>` : ""}<i>${secOpen ? "▴" : "▾"}</i></button>${secOpen ? `<div class="ctbody">${op.map(row).join("")}${dn.length ? `<button class="ctlink" data-k="${tp}" data-w="d">${dOpen ? "إخفاء المنتهية" : "المنتهية (" + dn.length + ")"}</button>${dOpen ? dn.map(row).join("") : ""}` : ""}${hd.length ? `<button class="ctlink" data-k="${tp}" data-w="h">${hOpen ? "إخفاء المخفية" : "المخفية (" + hd.length + ")"}</button>${hOpen ? hd.map(row).join("") : ""}` : ""}<form class="ctadd" data-p="${tp}"><input class="search" maxlength="300" placeholder="مهمة جديدة..." autocomplete="off" required><button class="btn sm" type="submit">إضافة</button></form></div>` : ""}</div>`; };
function itemCard(c, r, pid) {
  const tc = cTitle(c), sc = cStage(c), lc = c.columns.find(x => x.type === "list"), key = String(r[tc.key]);
  const smax = sc ? Object.keys(sc.options || {}).length || 5 : 0, sv = sc ? +r[sc.key] || 0 : 0;
  const bar = sc ? Array.from({ length: smax }, (_, i) => `<span class="${i + 1 <= sv ? "f" : ""}"></span>`).join("") : "";
  const lv = lc ? (Array.isArray(r[lc.key]) ? r[lc.key] : (r[lc.key] ? [r[lc.key]] : [])) : null;
  const tags = lc && (r[lc.key] !== undefined || !workBatch(pid) || !r.workStatus) ? (lv.length ? lv.map(x => `<span class="tag bad">${esc((lc.options || {})[x] || x)}</span>`).join("") : (lc.empty ? `<span class="tag good">${esc(lc.empty)}</span>` : "")) : "";
  const rest = c.columns.filter(x => x !== tc && x !== sc && x !== lc && r[x.key] !== undefined && r[x.key] !== null && r[x.key] !== "");
  const showWork = workBatch(pid);
  const work = !showWork ? "" : r.workStatus === "active" ? "نعمل عليه الآن" : r.workStatus === "finished" ? "تم" : "";
  const name = showWork && r.displayName ? r.displayName : key;
  const packages = showWork && r.androidPackage ? `<div class="miss"><span class="tag" dir="ltr">${r.iosBundle ? "Android: " : ""}${esc(r.androidPackage)}</span>${r.iosBundle ? `<span class="tag" dir="ltr">iOS: ${esc(r.iosBundle)}</span>` : ""}</div>` : "";
  const pv = ((state.projects.find(p => p.id === pid) || {}).previews || []).find(v => v.pkg === key);
  const privateApp = showWork && r.workStatus === "active";
  const page = privateApp ? key : pgid(key, sv);
  const tryrow = pv ? (pv.url ? `<a class="trybtn" href="${esc(pv.url)}" target="_blank" rel="noopener">جرّب التطبيق ‹</a>${pv.expiry ? `<span class="tryexp">ينتهي: ${esc(pv.expiry)}</span>` : ""}` : `<span class="trybtn pending">الرابط يُنشأ عند الطلب</span>`) : "";
  return `<article class="card app" data-n="${esc(key)}" data-pid="${esc(pid)}" data-pv="${pv ? 1 : 0}"><div class="t"><span class="ring s${sv}"></span>${name !== key ? `<b dir="auto">${esc(name)}</b>` : isLatin(key) ? ltr(key) : esc(key)}${sc && (sv || !work) ? `<em>${esc((sc.options || {})[sv] || "")}</em>` : ""}</div>
    ${work ? `<div class="miss"><span class="tag ${r.workStatus === "finished" ? "good" : ""}">${work}</span></div>` : ""}${packages}
    ${sc && (sv || !work) ? `<div class="bar" style="grid-template-columns:repeat(${smax},1fr)">${bar}</div>` : ""}${tags ? `<div class="miss">${tags}</div>` : ""}
    ${tryrow ? `<div class="tryrow">${tryrow}</div>` : ""}
    ${page ? `<a class="pgbtn" href="${privateApp ? ownerUrl(page) : `apps/#${encodeURIComponent(page)}`}" ${privateApp ? "" : `target="_blank" rel="noopener"`} onclick="event.stopPropagation()">${privateApp ? "صفحة التطبيق الخاصة" : "صفحة التطبيق"} ‹</a>` : ""}
    ${rest.length ? `<details class="cdet"><summary>تفاصيل</summary><dl class="detail">${rest.map(x => `<dt>${esc(x.label)}</dt><dd>${cellVal(x, r[x.key])}</dd>`).join("")}</dl></details>` : ""}
    ${cardTasks(key, sv)}
    </article>`;
}
function collRows(c) {
  const sc = cStage(c), tc = cTitle(c), q = cui.q.trim().toLowerCase();
  const batch = hasWorkBatch(c, cui.pid);
  const isN = r => cui.pid === "pr2" && (batch ? r.workStatus === "active" : NEW10.includes(String(r[tc.key])));
  const out = c.rows.filter(r => (!cui.stage || (cui.stage === -1 ? isN(r) : cui.stage === -2 ? batch && r.workStatus === "finished" : (sc && +r[sc.key] === cui.stage))) && (!q || [r[tc.key], ...(batch ? [r.displayName, r.androidPackage, r.iosBundle] : [])].some(v => String(v ?? "").toLowerCase().includes(q))));
  return cui.pid === "pr2" ? [...out.filter(isN), ...out.filter(r => !isN(r))] : out;
}
function collList() {
  const c = coll[cui.pid], el = $("#collist"); if (!c || !el) return;
  const rows = collRows(c);
  $("#collcap").textContent = rows.length ? `${rows.length} عنصرًا مطابقًا. اضغط واحدًا لفتح تفاصيله.` : "لا عناصر مطابقة.";
  el.innerHTML = rows.slice(0, cui.shown).map(r => itemCard(c, r, cui.pid)).join("");
  const mb = $("#collmore"); mb.hidden = rows.length <= cui.shown; mb.textContent = `أظهر المزيد (متبقٍ ${rows.length - cui.shown})`;
}
function renderColl() {
  const host = $("#collcard"); if (!host) return; const c = coll[cui.pid];
  if (!c) { host.innerHTML = `<h3 class="sect">…</h3>`; return; }
  const sc = cStage(c), cnt = {}; if (sc) c.rows.forEach(r => { cnt[r[sc.key]] = (cnt[r[sc.key]] || 0) + 1; });
  const keys = sc ? Object.keys(sc.options || {}).sort((a, b) => b - a) : [];
  const seg = sc ? keys.map(k => `<span class="s${k}" style="flex:${Math.max(cnt[k] || 0, 1)}" title="${esc(sc.options[k])} ${cnt[k] || 0}"></span>`).join("") : "";
  const batch = hasWorkBatch(c, cui.pid);
  const workChips = batch ? [[-1, "نعمل عليها الآن " + c.rows.filter(r => r.workStatus === "active").length], [-2, "تمت " + c.rows.filter(r => r.workStatus === "finished").length]] : cui.pid === "pr2" ? [[-1, "10 جديدة"]] : [];
  const chips = sc ? [...workChips, [0, "الكل " + c.rows.length], ...keys.map(k => [+k, sc.options[k] + " " + (cnt[k] || 0)])].map(([k, l]) => `<button class="chip ${cui.stage === k ? "on" : ""}" data-s="${k}">${esc(l)}</button>`).join("") : "";
  host.innerHTML = `<h3 class="sect">${esc(c.title)} <span class="muted">(${c.rows.length.toLocaleString("en")})</span></h3>
    ${sc ? `<div class="seg">${seg}</div>` : ""}
    ${c.meta && c.meta.method ? `<p class="method">${esc(c.meta.method)}</p>` : ""}
    <p id="collcap" class="muted"></p>
    <input id="collq" class="search" type="search" placeholder="ابحث في ${esc(c.title)}" autocomplete="off" value="${esc(cui.q)}">
    ${chips ? `<div class="chips" id="chips">${chips}</div>` : ""}
    <div class="grid apps" id="collist"></div><div class="more"><button id="collmore" class="btn" hidden>أظهر المزيد</button></div>`;
  collList();
}
async function loadColl(pid) {
  if (cui.pid !== pid) cui = { pid, stage: pid === "pr2" ? -1 : 0, q: "", shown: 60 };
  if (!state.collections || !state.collections[pid]) return;
  try { const c = await api("/api/items?project=" + encodeURIComponent(pid)); coll[pid] = c; if (projId === pid) renderColl(); } catch (e) {}
}
const NST = { new: "أُرسلت", open: "مفتوحة", seen: "اطّلع عليها الوكلاء", done: "منجزة" };
function noteLines(type, id) {
  const ns = notes.filter(n => n.target.type === type && n.target.id === id && n.status !== "done").slice(-2);
  return ns.map(n => `<div class="noteline"><span class="nst ${n.status}">${NST[n.status] || n.status}</span> ${ownChip(n.by)} ${esc(n.kind === "task" ? "مهمة: " : "")}${esc(n.text.length > 140 ? n.text.slice(0, 140) + "..." : n.text)}<div class="meta">${when(n.ts)}</div>${n.reply ? `<div class="reply">${esc(n.reply)}</div>` : ""}</div>`).join("");
}
function oyCard(x) {
  const pr = state.projects.find(p => p.id === x.project);
  const tgt = x.app ? { type: "app", id: x.app, label: x.app } : { type: "project", id: x.project, label: (pr ? pr.title : x.project) + (x.sub ? ": " + x.sub : "") };
  const ns = x.notes || [];
  return `<article class="card oy pcard ${x.done ? "isdone" : ""}"><div class="head"><button class="oychk ${x.done ? "on" : ""}" data-id="${esc(x.id)}" data-done="${x.done ? 0 : 1}" role="checkbox" aria-checked="${!!x.done}" aria-label="تم"></button><div class="oyt"><span class="pill st-${x.done ? "done" : "waiting"}"><i></i>${x.done ? "خلصت" : x.size === "small" ? "سريعة" : "عليك"}</span>${editOY === x.id ? "" : `<h3 style="margin-top:10px">${esc(x.title)}</h3>`}${x.sub ? `<div class="why2">${pr ? esc(pr.title) : ""}: ${esc(x.sub)}</div>` : ""}</div></div>
      ${editOY === x.id ? `<form class="oyeditform" data-id="${esc(x.id)}"><label class="fl">العنوان<input class="search" name="title" maxlength="200" value="${esc(x.title)}" required></label><label class="fl">المطلوب منك<textarea name="ask" rows="3" maxlength="600">${esc(x.ask)}</textarea></label><label class="fl">يعطّل<input class="search" name="blocks" maxlength="300" value="${esc(x.blocks)}"></label><div class="dlgbtn"><button type="button" class="btn sm oycancel">إلغاء</button><button type="submit" class="btn sm primary">حفظ</button></div></form>` : `<p class="why">${esc(x.ask)}</p><div class="blk"><b>يعطّل:</b> ${esc(x.blocks)}</div>`}
      ${x.app ? noteLines(tgt.type, tgt.id) : ""}
      ${ns.length ? `<div class="oynotes">${ns.map(n => `<div class="noteline">${esc(n.text)}<div class="meta">${esc(WRL[n.by] || n.by)} · ${when(n.ts)}</div></div>`).join("")}</div>` : ""}
      <form class="oynoteform" data-id="${esc(x.id)}"><input class="search" maxlength="1500" placeholder="اكتب ملاحظة على هذا البند..." autocomplete="off" required><button class="btn sm" type="submit">إضافة ملاحظة</button></form>
      <div class="row2"><span class="age">${x.done ? "تم " + ago(x.doneAt) : days(x.since)}</span>${editOY === x.id ? "" : `<button class="btn sm oyedit" data-id="${esc(x.id)}">تعديل</button>`}</div></article>`;
}
function utList() { const out = []; for (const pid in (state.tasks || {})) (state.tasks[pid] || []).forEach(x => { if (x.assignee === "user" && !x.done && !x.hidden) out.push({ ...x, pid }); }); return out; }
function utCard(u) { const p = state.projects.find(x => x.id === u.pid); return `<article class="card oy"><div class="head"><button class="tchk utchk" data-p="${esc(u.pid)}" data-id="${esc(u.id)}" data-done="1" role="checkbox" aria-checked="false" aria-label="تم"></button><div class="oyt"><span class="pill st-waiting"><i></i>عليك</span><h3 style="margin-top:10px">${esc(u.text)}</h3><div class="why2">مهمة من مشروع: ${p ? esc(p.title) : esc(u.pid)}</div></div></div></article>`; }
function onyou() {
  $("#older-back").hidden = space !== "instinct";
  const oy = state.onYou || [], open = oy.filter(x => !x.done), dn = oy.filter(x => x.done), ut = utList(), total = open.length + ut.length;
  $("#oyheading").textContent = space === "instinct" ? "قائمة المهام القديمة" : "عليك";
  $("#oycap").textContent = space === "instinct" ? "هذه القائمة القديمة لم تُراجع اليوم. ليست جزءًا من المطلوب الحالي في صفحات التطبيقات الخاصة." : total ? `${total} أمور لا يستطيع غيرك فعلها. علّم ✓ عند الانتهاء أو اكتب ملاحظة على أي بند.` : "لا شيء بانتظارك في هذه المساحة.";
  $("#onyou").innerHTML = open.map(oyCard).join("") + ut.map(utCard).join("") + (dn.length ? `<details class="donearea"><summary>خلصت (${dn.length})</summary><div class="grid projects">${dn.map(oyCard).join("")}</div></details>` : "");
}
function notesTab() {
  const el = $("#notes"); if (!el) return;
  const ns = notes.slice().reverse();
  el.innerHTML = ns.length ? ns.map(n => `<article class="card note"><div class="tgt">${n.target.type === "general" ? "عامة" : n.target.type === "newproject" ? "طلب مشروع جديد" : n.target.type === "project" ? "مشروع" : n.target.type === "item" ? "عنصر" : "تطبيق"}${n.target.type === "general" ? "" : ": " + esc(n.target.label)} · ${when(n.ts)} · ${ownChip(n.by)}</div>
    <p>${esc(n.kind === "task" ? "مهمة: " : "")}${esc(n.text)}</p>
    <div class="row2"><span class="nst ${n.status}">${NST[n.status] || n.status}${n.status === "seen" && n.seenAt ? " " + when(n.seenAt) : ""}</span><button class="btn sm donebtn" data-id="${esc(n.id)}" data-done="${n.status === "done" ? 0 : 1}">${n.status === "done" ? "إعادة فتح" : "وضع علامة منجزة"}</button><button class="btn sm ndel" data-id="${esc(n.id)}">حذف</button></div>
    ${n.reply ? `<div class="reply"><b>الوكلاء:</b> ${esc(n.reply)}</div>` : ""}</article>`).join("") : `<div class="card muted">لا ملاحظات بعد. استخدم «أضف ملاحظة أو مهمة» على أي بطاقة.</div>`;
}
function badges() {
  if (space === "instinct") showOwnerCount();
  else { const oy = (state.onYou || []).filter(x => !x.done).length + utList().length;
    $$(".b-onyou").forEach(b => { b.hidden = !oy; b.textContent = oy; }); }
  const open = notes.filter(n => n.status !== "done").length;
  $$(".b-notes").forEach(b => { b.hidden = !open; b.textContent = open; });
}
/* ---- notes & files box ---- */
const SECRET_RE = /(password|passwd|secret|api[_ -]?key|private[ _-]?key|keystore|token|bearer|كلمة\s*(السر|المرور)|سرّ|سري|مفتاح سري|توكن)/i;
function openBox(scope, label) {
  boxScope = scope;
  $("#boxtitle").textContent = "ملاحظات وملفات — " + label;
  $("#boxadmob").hidden = !scope.startsWith("app:");
  $("#boxnotes").value = ""; $("#boxfiles").innerHTML = "<span class='muted'>…</span>";
  ["ad_android", "ad_ios", "ad_banner", "ad_inter"].forEach(i => $("#" + i).value = "");
  $("#boxdlg").showModal();
  api("/api/box?scope=" + encodeURIComponent(scope)).then(bx => {
    if (boxScope !== scope) return;
    $("#boxnotes").value = bx.notes || "";
    const a = bx.admob || {}; $("#ad_android").value = a.appAndroid || ""; $("#ad_ios").value = a.appIos || ""; $("#ad_banner").value = a.banner || ""; $("#ad_inter").value = a.interstitial || "";
    renderBoxFiles(bx.files || []);
  }).catch(() => { $("#boxfiles").innerHTML = "<span class='muted'>تعذر التحميل.</span>"; });
}
function renderBoxFiles(fs) {
  $("#boxfiles").innerHTML = fs.length ? fs.map(f => `<div class="frow"><span class="fname">${esc(f.name)}</span><span class="muted small">${Math.max(1, Math.round(f.size / 1024))} KB</span><button class="btn sm boxdl" data-id="${esc(f.id)}">تحميل</button><button class="btn sm boxdel" data-id="${esc(f.id)}">حذف</button></div>`).join("") : `<span class="muted small">لا ملفات بعد.</span>`;
}
async function saveBox() {
  const scope = boxScope; if (!scope) return;
  const notes = $("#boxnotes").value;
  const body = { scope, notes };
  if (scope.startsWith("app:")) body.admob = { appAndroid: $("#ad_android").value.trim(), appIos: $("#ad_ios").value.trim(), banner: $("#ad_banner").value.trim(), interstitial: $("#ad_inter").value.trim() };
  const joined = notes + " " + (body.admob ? Object.values(body.admob).join(" ") : "");
  if (SECRET_RE.test(joined) && !confirm("يبدو أن في النص سرًّا (كلمة مرور أو مفتاح). الأسرار لا تُخزَّن هنا. هل تريد المتابعة؟")) return;
  try { await api("/api/box", { method: "PUT", body: JSON.stringify(body) }); toast("حُفظت. تصل الوكلاء خلال 15 دقيقة."); } catch (er) { toast("تعذر الحفظ."); }
}

const APPPG = { "app-zakat": "zakat", "app-sleep": "sleep", "app-invoice": "invoice", "app-cdl": "cdl", "app-citizen": "citizen", "app-jamiya": "jamiya", "app-hijri": "hijri", "app-vape": "vape" };
function taskItem(t) {
  const a = t.assignee || "agent1", ns = t.notes || [];
  return `<div class="titem ${t.done ? "isdone" : ""}" data-id="${esc(t.id)}">${t.every ? `<span class="recicon" title="مهمة متكررة لا تُغلق">🔁</span>` : `<button class="tchk ${t.done ? "on" : ""}" data-id="${esc(t.id)}" data-done="${t.done ? 0 : 1}" role="checkbox" aria-checked="${!!t.done}" aria-label="تمت"></button>`}${t.done ? "" : `<span class="dhandle" title="اسحب لإعادة الترتيب">⠿</span>`}<div class="tmain">${editT === t.id ? `<form class="teditform" data-id="${esc(t.id)}"><input class="search" maxlength="300" value="${esc(t.text)}" required autocomplete="off"><button type="submit" class="btn sm primary">حفظ</button><button type="button" class="btn sm tcancel">إلغاء</button></form>` : `<span class="ttext">${esc(t.text)}</span>`}${t.value ? `<div class="tval"><textarea class="tvin" readonly dir="ltr" rows="${Math.min(7, t.value.split("\n").length)}">${esc(t.value)}</textarea><button type="button" class="btn sm primary tvcp">نسخ</button></div>` : ""}${t.every ? recLine(t) : ""}<span class="meta">كتبها: ${esc(WRL[t.by] || "عمر 1")}${t.done ? " · تمت " + ago(t.doneAt) : ""}</span>
    ${ns.length ? `<div class="oynotes">${ns.map(n => `<div class="noteline">${esc(n.text)}<div class="meta">${esc(WRL[n.by] || n.by)} · ${when(n.ts)}</div></div>`).join("")}</div>` : ""}
    <form class="tnoteform" data-id="${esc(t.id)}"><input class="search" maxlength="1500" placeholder="ملاحظة على المهمة..." autocomplete="off" required><button class="btn sm" type="submit">إضافة</button></form></div><span class="asg a-${esc(a)}"><label>مسندة إلى</label>${asgSel("tasg", a, `data-id="${esc(t.id)}"`)}</span><button class="tedit" data-id="${esc(t.id)}" aria-label="تعديل المهمة">✎</button>${t.every || t.done ? "" : `<button class="trec" data-id="${esc(t.id)}" title="اجعلها متكررة" aria-label="اجعلها متكررة">🔁</button>`}<button class="tdel" data-id="${esc(t.id)}" aria-label="حذف المهمة">✕</button></div>`;
}
const cadLbl = n => n === 1 ? "يوميًا" : n === 7 ? "أسبوعيًا" : n === 2 ? "كل يومين" : n <= 10 ? `كل ${n} أيام` : `كل ${n} يومًا`;
const recSelHtml = attrs => `<select class="recsel" ${attrs}><option value="1">يومي</option><option value="3">كل 3 أيام</option><option value="7">أسبوعي</option><option value="x">كل X يوم</option></select><input type="number" class="recx" min="2" max="30" value="2" hidden>`;
const recVal = wrap => { const sel = wrap && wrap.querySelector(".recsel"); if (!sel) return 0; if (sel.value === "x") return Math.min(30, Math.max(2, +wrap.querySelector(".recx").value || 2)); return +sel.value; };
async function recConvert(id, wrap) {
  const n = recVal(wrap);
  try { const r = await api("/api/tasks/recur", { method: "POST", body: JSON.stringify({ project: projId, id, every: n }) }); Object.assign(state.tasks[projId].find(x => x.id === id), r.task); renderProj(); toast("صارت مهمة متكررة."); } catch (er) { toast("تعذر التحديث."); }
}
const nextRun = t => { if (!t.lastRun) return null; const d = new Date(t.lastRun); if (isNaN(d)) return null; d.setDate(d.getDate() + (t.every || 1)); return d; };
const fmtDay = d => d.toLocaleDateString("ar-u-nu-latn", { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString("ar-u-nu-latn", { hour: "2-digit", minute: "2-digit" });
const recLine = t => { const nx = nextRun(t); return `<div class="recln">🔁 متكررة · ${cadLbl(t.every)} · آخر مرة: ${t.lastRun ? ago(t.lastRun) : "لم تُشغَّل بعد"} · التالي: ${nx ? fmtDay(nx) : "بعد أول تشغيل"}${t.lastResult ? ` · <span class="recrs">${esc(t.lastResult)}</span>` : ""}</div>`; };
function renderProj() {
  const p = state && state.projects.find(x => x.id === projId);
  const el = $("#projpage");
  if (!p) { el.innerHTML = `<p class="backrow"><a href="#/" class="backlink">⟵ كل المشاريع</a></p><div class="card muted">المشروع غير موجود.</div>`; return; }
  const st = badge(p);
  const tlist = (state.tasks || {})[p.id] || [];
  const rules = (state.rules || {})[p.id] || "";
  const td = tlist.filter(x => x.done).length;
  el.innerHTML = `
  <p class="backrow"><a href="#/" class="backlink">⟵ كل المشاريع</a></p>
  <article class="card pcard ppage-head ${p.on ? "on" : ""}">
    <div class="pc-top"><span class="pill st-${esc(st)}"><i></i>${STATUS[st] || esc(st)}</span>
    <button class="tgl" role="switch" aria-checked="${p.on}" aria-label="${esc(p.title)}" data-id="${esc(p.id)}" ${busy.has(p.id) ? "disabled" : ""}></button></div>
    <div class="pp-title"><h1>${esc(p.title)}</h1></div>
    <p class="pd">${esc(p.detail)}</p>
    ${cntr(p)}
    ${tlist.length ? taskProg(tlist) : ""}
    ${(p.sub || []).map(subLine).join("")}
    ${p.next ? `<div class="pnext"><span class="who ${p.owner === "you" ? "you" : "agents"}">${p.owner === "you" ? "عليك" : "الوكلاء"}</span><span>${esc(p.next)}</span></div>` : ""}
    <div class="pp-actions"><button class="btn sm pedit" data-id="${esc(p.id)}">تعديل المشروع</button></div>
  </article>
  <article class="card">
    <h3 class="sect">المهام</h3>
    <p class="muted small">اسحب مهمة من مقبضها لإعادة ترتيبها. تعديلاتك تصل الوكلاء خلال 15 دقيقة.</p>
    <div class="tlist" id="tlist">${tlist.some(x => !x.done) ? tlist.filter(x => !x.done).map(taskItem).join("") : `<div class="muted">${tlist.length ? "كل المهام خلصت." : "لا مهام بعد."}</div>`}</div>
    ${tlist.some(x => x.done) ? `<details class="donearea"><summary>خلصت (${tlist.filter(x => x.done).length})</summary><div class="tlist">${tlist.filter(x => x.done).map(taskItem).join("")}</div></details>` : ""}
    <form id="taskform" class="taskform"><input id="tasktext" class="search" maxlength="300" placeholder="مهمة جديدة..." autocomplete="off" required><span class="asg a-new"><label>مسندة إلى</label>${asgSel("", space === "agent2" ? "agent2" : "agent1", `id="taskasg"`)}</span><button type="button" class="rectog" id="rectog" title="مهمة متكررة">🔁</button><span class="recwrap" id="recwrap" hidden>${recSelHtml('id="recsel"')}</span><button class="btn primary" type="submit">إضافة</button></form>
  </article>
  ${(state.collections || {})[p.id] ? `<article class="card" id="collcard"></article>` : ""}
  <article class="card"><h3 class="sect">ملاحظات وملفات</h3><p class="muted small">روابط وأرقام وملفات صغيرة خاصة بهذا المشروع، يراها الوكلاء. الأسرار لا تُخزَّن هنا.</p><button class="btn sm" id="projbox" data-scope="${esc(p.id)}" data-label="${esc(p.title)}">فتح الملاحظات والملفات</button></article>
  <article class="card rules">
    <h3 class="sect">ملف القواعد</h3>
    <p class="rulebanner">الوكلاء يقرأون هذا الملف قبل أي عمل على هذا المشروع.</p>
    <div id="rulesview" class="rulesview">${esc(rules) || "لا قواعد بعد."}</div>
    <div class="row2" style="margin-top:10px"><button class="btn sm" id="rulesedit">تعديل</button></div>
    <form id="rulesform" hidden><textarea id="rulestext" rows="14" maxlength="40000"></textarea><div class="dlgbtn"><button type="button" class="btn" id="rulescancel">إلغاء</button><button type="submit" class="btn primary">حفظ</button></div><p class="muted small">تصل تعديلاتك إلى الوكلاء خلال 15 دقيقة.</p></form>
  </article>
  <article class="card">
    <h3 class="sect">الملاحظات</h3>
    <div id="projnotes">${noteLines("project", p.id) || `<div class="muted">لا ملاحظات بعد.</div>`}</div>
    <div class="row2" style="margin-top:10px"><button class="btn sm addnote" data-type="project" data-id="${esc(p.id)}" data-label="${esc(p.title)}">أضف ملاحظة أو مهمة</button></div>
  </article>`;
  if ((state.collections || {})[p.id]) { if (coll[p.id]) { cui.pid = p.id; renderColl(); } loadColl(p.id); }
}
/* ---- render & load ---- */
function showTab(t) {
  $$(".tab").forEach(s => s.hidden = s.id !== "tab-" + t);
  $$(".navbtn").forEach(b => b.classList.toggle("on", b.dataset.tab === t));
}
function skeleton() {
  $("#needs").innerHTML = ""; $("#statstrip").innerHTML = "";
  $("#projects").innerHTML = `<div class="sk"></div><div class="sk"></div><div class="sk"></div>`;
  $("#accomp").innerHTML = ""; $("#blockerslist").innerHTML = "";
}
function nowSec() {
  const el = $("#nowsec"); if (!el) return;
  const items = state.now || [];
  el.innerHTML = items.length ? `<div class="sechead"><h2>شغال حالياً</h2><span class="sub">ما في يد الوكلاء الآن، يُحدَّث أولًا بأول</span></div><div class="card nowcard">${items.map(x => { const p = (state.projects || []).find(y => y.id === x.project); return `<div class="nowitem"><span class="chip">${esc(p ? p.title : (x.project || "عام"))}</span><span class="nowtx">${esc(x.text)}</span><span class="nowmeta">${x.agent === "agent2" ? "عمر 2" : "عمر 1"} · منذ ${when(x.ts)}</span></div>`; }).join("")}</div>` : "";
}
function rulesTab() {
  const el = $("#rulescontent"); if (!el) return;
  const t = (state.rules || {}).general || "";
  const body = t.split("\n").map(l => l.startsWith("## ") ? `<h3 class="rsec">${esc(l.slice(3))}</h3>` : esc(l)).join("\n");
  el.innerHTML = `<article class="card">
    <div class="rulesview rls-view" data-p="general">${body || "لا قواعد بعد."}</div>
    <div class="row2" style="margin-top:10px"><button class="btn sm rls-edit" data-p="general">تعديل</button></div>
    <form class="rls-form" data-p="general" hidden><textarea rows="12" maxlength="40000">${esc(t)}</textarea><div class="dlgbtn"><button type="button" class="btn rls-cancel">إلغاء</button><button type="submit" class="btn primary">حفظ</button></div></form>
  </article>`;
}
function render() {
  if (!state) return;
  stats(); projects(); accomp(); onyou(); badges(); rulesTab(); nowSec();
  if (space === "instinct") { refreshOwnerCount(); if (ownerKey() !== null) { showTab("owner"); renderOwner(); } }
  if (projId) renderProj();
}
async function accessmem() {
  try {
    const r = await api("/api/accessmem");
    $("#accessmemlist").innerHTML = r.rows.map(x => `<div class="brow ${x.c}"><div class="bwhat">${esc(x.what)}</div><div class="bwhy">${esc(x.why)}</div><div class="bmeta"><span>${esc(x.meta)}</span></div></div>`).join("") + `<p class="muted small" style="margin-top:10px">أسماء وحالات فقط — لا توجد هنا أي مفاتيح أو أسرار. آخر تحقق: ${esc(r.checked)}.</p>`;
  } catch (e) { const d = $("#accessmem"); if (d) d.hidden = true; }
}
async function load(first) {
  try {
    state = await api("/api/state"); applyOvr();
    try { notes = (await api("/api/notes")).notes || []; } catch (e) { notes = []; }
    try { accs = (await api("/api/accomplishments")).accomplishments || []; } catch (e) { accs = []; }
    $("#lock").hidden = true; $("#app").hidden = false;
    syncNow();
    render();
    accessmem();
  } catch (e) {
    if (e.auth) { localStorage.removeItem(LS); $("#lock").hidden = false; $("#app").hidden = true; if (!first) { $("#lockerr").textContent = "كلمة المرور غير صحيحة"; $("#lockerr").hidden = false; } }
    else { sync(false, "غير متصل"); if (!state) { $("#lockerr").textContent = "تعذر الوصول إلى خدمة البيانات"; $("#lockerr").hidden = false; } }
  }
}
async function toggle(id) {
  const p = state.projects.find(x => x.id === id); if (!p || busy.has(id)) return;
  const prev = p.on; p.on = !prev; busy.add(id); projects(); stats(); if (projId) renderProj();
  try { const r = await api("/api/toggle", { method: "POST", body: JSON.stringify({ id, on: p.on }) }); Object.assign(p, r.project || {}); const o = getOvr(); o[id] = { on: p.on, t: Date.now(), s: space }; localStorage.setItem(OVR, JSON.stringify(o)); }
  catch (e) { p.on = prev; toast("تعذر حفظ المفتاح. حاول مجددًا."); }
  busy.delete(id); projects(); stats(); if (projId) renderProj();
}
/* ---- note dialog ---- */
let tgt = null;
function openProjDlg(mode, id) {
  pdMode = mode; pdId = id || null; pdArm = false; const p = mode === "edit" ? state.projects.find(x => x.id === id) : null;
  $("#pdtitle").textContent = mode === "new" ? "مشروع جديد" : "تعديل المشروع";
  $("#pd_title").value = p ? p.title : ""; $("#pd_detail").value = p ? p.detail || "" : ""; $("#pd_next").value = p ? p.next || "" : ""; $("#pd_status").value = p ? p.status : "progress";
  $("#pd_target").value = p && p.target ? p.target : ""; $("#pd_current").value = p && p.current ? p.current : ""; $("#pd_clabel").value = p && p.clabel ? p.clabel : "";
  $("#pd_warn").hidden = true; const d = $("#pd_delete"); d.hidden = mode === "new"; d.textContent = "حذف المشروع";
  $("#pdlg").showModal(); $("#pd_title").focus();
}
function openNote(t, re) { tgt = t; $("#pnamewrap").hidden = t.type !== "newproject"; $("#pname").required = t.type === "newproject"; $("#pname").value = ""; $("#dlgtitle").textContent = t.type === "newproject" ? "أضف مشروعًا" : t.type === "general" ? "ملاحظة عامة" : (t.type === "project" ? "ملاحظة على مشروع" : t.type === "item" ? "ملاحظة على عنصر" : "ملاحظة على تطبيق"); $("#dlgsub").textContent = t.type === "newproject" ? "سمّه واكتب ما تريد. وكلاؤك يبدؤونه." : t.type === "general" ? "لوكلاءك. أي شيء." : t.label; $("#notetext").value = re ? "ردًا على: " + re + "\n" : ""; $("#dlg").showModal(); $("#notetext").focus(); }
$("#dlgcancel").addEventListener("click", () => $("#dlg").close());
/* Private owner requests. The prompts and responses live in the scoped backend. */
const ownerKey = () => {
  const m = location.hash.match(/^#\/my-apps(?:\/([a-z0-9.]+))?$/);
  return m ? (m[1] || '') : null;
};
let ownerView = null;
let ownerCount = null, ownerLoad = null, ownerEpoch = 0;
const ownerPending = config => config.fields.filter(f => !String(f.value || '').trim()).length;
function showOwnerCount() {
  const label = ownerCount === 0 ? 'لا شيء مطلوب منك الآن في التطبيقات الخاصة.' : ownerCount === null ? 'لم يُتحقّق بعد من عدد الطلبات الحالية.' : `${ownerCount} حقول بانتظارك في التطبيقات الخاصة.`;
  $$('.b-onyou').forEach(b => { b.hidden = ownerCount === null; b.textContent = ownerCount ?? ''; b.title = label; });
  const info = $('#owner-current-count'); if (info) info.textContent = label;
  const stat = $('#statstrip .c-hold');
  if (stat) { stat.removeAttribute('data-tab'); stat.dataset.ownerNav = ''; stat.querySelector('.v').textContent = ownerCount ?? '…'; stat.querySelector('.s').textContent = 'حقول التطبيقات الخاصة'; }
  const banner = $('#needs'); if (banner) banner.innerHTML = `<div class="card needs" data-owner-nav role="button" tabindex="0"><span class="ic">⚡</span><div><b>${label}</b></div><span class="btn primary sm go">افتح التطبيقات الخاصة</span></div>`;
}
async function refreshOwnerCount(again = false) {
  if (space !== 'instinct' || !state) return;
  if (ownerLoad && !again) return ownerLoad;
  const ticket = ++ownerEpoch;
  const pending = (async () => {
    try {
      const {rows} = await api('/api/items?project=pr2');
      if (ticket !== ownerEpoch || space !== 'instinct') return;
      const configs = await Promise.all(rows.filter(r => r.workStatus === 'active').map(async r => {
        const box = await api('/api/box?scope=' + encodeURIComponent(ownerScope(r.n)));
        return box.notes ? JSON.parse(box.notes) : {fields:[]};
      }));
      if (ticket !== ownerEpoch || space !== 'instinct') return;
      ownerCount = configs.reduce((n,c)=>n+ownerPending(c),0);
    } catch (_) { if(ticket===ownerEpoch) ownerCount=null; }
    finally { if(ticket===ownerEpoch){ownerLoad=null; if(space==='instinct') showOwnerCount();} }
  })();
  ownerLoad = pending;
  return pending;
}
const ownerUrl = key => '#/my-apps/' + encodeURIComponent(key);
const ownerScope = key => 'app:owner.' + key;
async function renderOwner(force = false) {
  const key = ownerKey(), section = $('#ownerpage');
  if (space !== 'instinct' || !state || key === null) { ownerView = null; section.replaceChildren(); return; }
  if (!force && ownerView?.key === key) return;
  const view = ownerView = {key};
  const valid = () => ownerView === view && space === 'instinct' && ownerKey() === key;
  section.innerHTML = '<div class="card muted">جارٍ التحميل…</div>';
  try {
    const data = await api('/api/items?project=pr2');
    if (!valid()) return;
    const rows = data.rows.filter(r => r.workStatus === 'active');
    if (!key) {
      section.innerHTML = `<h1>تطبيقاتي الخاصة</h1><p id="owner-current-count" class="muted" role="status"></p><p><a class="backlink" href="#/older-requests">قائمة المهام القديمة، لم تُراجع اليوم</a></p><div class="grid projects">${rows.map(r=>`<a class="card owner-app" href="${ownerUrl(r.n)}"><b dir="auto">${esc(r.displayName || r.n)}</b><span>افتح صفحة التطبيق الخاصة</span></a>`).join('')}</div>`;
      showOwnerCount();
      return;
    }
    const row = rows.find(r => r.n === key);
    if (!row) { section.innerHTML = '<div class="card">هذا التطبيق غير موجود في الدفعة الحالية. <a href="#/my-apps">العودة إلى التطبيقات</a></div>'; return; }
    const box = await api('/api/box?scope=' + encodeURIComponent(ownerScope(key)));
    if (!valid()) return;
    const config = box.notes ? JSON.parse(box.notes) : null;
    const t = (state.tasks || {})['app-' + key.replace(/[^a-z0-9]/g, '').slice(0,30)] || [];
    const taskList = t.filter(x=>!x.hidden).map(x=>`<li>${esc(x.text)}${x.done?' ✓':''}</li>`).join('');
    section.innerHTML = `<article class="card owner-required"><h1>ما هو المطلوب منك</h1><h2 dir="auto">${esc(row.displayName || row.n)}</h2>${config ? `<p class="muted">ألصق القيم فقط. لا تضع كلمات المرور أو مفاتيح التوقيع هنا.</p><div class="owner-copy"><span>معرّف الحزمة لسجل آبل</span><code dir="ltr">${esc(config.bundle)}</code><button class="btn sm" type="button" id="ownercopy">نسخ</button></div><form id="ownerform">${config.fields.map(f=>`<label class="owner-field"><span>${esc(f.label)}</span><input class="search" name="${esc(f.id)}" value="${esc(f.value || '')}" dir="ltr" inputmode="${f.type==='number'?'numeric':'text'}" autocomplete="off" spellcheck="false" maxlength="80"></label>`).join('')}<div><button class="btn primary" type="submit">حفظ</button><span id="ownerstatus" class="muted" role="status"></span></div></form>` : '<p class="muted">لا توجد طلبات مسجّلة لهذا التطبيق الآن.</p>'}</article><p class="backrow"><a class="backlink" href="#/my-apps">⟵ كل التطبيقات الخاصة</a></p><article class="card owner-work"><h2>العمل على التطبيق</h2><dl><dt>معرّف حزمة أندرويد</dt><dd dir="ltr">${esc(row.androidPackage)}</dd><dt>معرّف حزمة آيفون</dt><dd dir="ltr">${esc(config?.bundle || row.iosBundle || row.androidPackage)}</dd></dl>${taskList?`<ul>${taskList}</ul>`:'<p class="muted">لا توجد مهام على بطاقة التطبيق الآن.</p>'}<a class="btn sm" href="apps/#${encodeURIComponent(key)}">بيانات النشر العامة</a></article>`;
    const form = $('#ownerform');
    if (!form) return;
    $("#ownercopy").addEventListener("click", async e => { const btn=e.currentTarget; try { await navigator.clipboard.writeText(config.bundle); btn.textContent="تم النسخ"; } catch (_) { btn.textContent="انسخ المعرّف من السطر أعلاه"; } });
    form.addEventListener('submit', async e => {
      e.preventDefault(); if (!valid()) return;
      const status = $('#ownerstatus'), button = form.querySelector('button');
      const clean = f => form.elements.namedItem(f.id).value.trim().replace(/[٠-٩]/g, c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
      const fields = config.fields.map(f=>({...f,value:clean(f)}));
      const good = f => !f.value || (f.type==='number' ? /^[0-9]{5,20}$/.test(f.value) : f.type==='app-id' ? /^ca-app-pub-\d{16}~\d{10}$/.test(f.value) : /^ca-app-pub-\d{16}\/\d{10}$/.test(f.value));
      const wrong = fields.find(f=>!good(f)||f.value.includes('3940256099942544'));
      if (wrong) { status.textContent='تحقّق من القيمة في هذا الحقل. لا تستخدم معرّفات الاختبار.'; form.elements.namedItem(wrong.id).focus(); return; }
      button.disabled=true; status.textContent='جارٍ الحفظ…';
      try {
        const cur = await api('/api/box?scope=' + encodeURIComponent(ownerScope(key)));
        if (!valid()) return;
        if (cur.notes !== box.notes) { status.textContent='تغيّرت القيم في جلسة أخرى. أعد فتح الصفحة قبل الحفظ.'; return; }
        const notes = JSON.stringify({...config,fields});
        await api('/api/box',{method:'PUT',body:JSON.stringify({scope:ownerScope(key),notes})});
        if (!valid()) return;
        const saved = await api('/api/box?scope=' + encodeURIComponent(ownerScope(key)));
        if (!valid()) return;
        if (saved.notes !== notes) throw Error('Save not verified');
        box.notes=notes; status.textContent='تم الحفظ في اللوحة الخاصة.'; refreshOwnerCount(true);
      } catch (_) { if(valid()) status.textContent='تعذّر تأكيد الحفظ. أعد فتح الصفحة للتحقّق.'; }
      finally { if(valid()) button.disabled=false; }
    });
  } catch (_) { if(valid()) section.innerHTML='<div class="card muted">تعذّر تحميل صفحة التطبيق الخاصة. <a href="#/my-apps">العودة إلى التطبيقات</a></div>'; }
}

/* ---- routing ---- */
function route() {
  if (ownerKey() !== null && space === "instinct") { projId = null; showTab("owner"); if (state) renderOwner(true); return; }
  ownerView = null; $("#ownerpage").replaceChildren();
  const m = location.hash.match(/#\/p\/([\w-]+)/);
  projId = m ? m[1] : null;
  if (location.hash === "#/older-requests" && space === "instinct") { tab="onyou"; showTab("onyou"); return; }
  if (projId) { showTab("project"); if (state) renderProj(); }
  else if (location.hash === "#/rules") { tab = "rules"; showTab("rules"); }
  else if (state) showTab(tab);
}
window.addEventListener("hashchange", route);
function goHome() { tab = "overview"; if (location.hash && location.hash !== "#/") location.hash = "#/"; else { projId = null; showTab("overview"); } window.scrollTo({ top: 0, behavior: "smooth" }); }
/* ---- submit handlers ---- */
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
    const rw = $("#recwrap"), every = rw && !rw.hidden ? recVal(rw) : 0;
    try { const r = await api("/api/tasks", { method: "POST", body: JSON.stringify({ project: projId, text, assignee: $("#taskasg").value, ...(every ? { every } : {}) }) }); (state.tasks[projId] = state.tasks[projId] || []).push(r.task); renderProj(); toast(every ? "أُضيفت مهمة متكررة. تصل الوكلاء خلال 15 دقيقة." : "أُضيفت المهمة. تصل الوكلاء خلال 15 دقيقة."); }
    catch (er) { toast("تعذر إضافة المهمة."); }
  }
  if (f.id === "pform") {
    e.preventDefault(); const body = { title: $("#pd_title").value.trim(), detail: $("#pd_detail").value, next: $("#pd_next").value, status: $("#pd_status").value, target: +$("#pd_target").value || 0, current: +$("#pd_current").value || 0, clabel: $("#pd_clabel").value.trim() }; if (!body.title) return;
    try {
      if (pdMode === "new") { const r = await api("/api/project/new", { method: "POST", body: JSON.stringify(body) }); state.projects.push(r.project); toast("أُضيف المشروع."); }
      else { const r = await api("/api/project/edit", { method: "POST", body: JSON.stringify({ id: pdId, ...body }) }); Object.assign(state.projects.find(x => x.id === pdId), r.project); toast("حُفظ التعديل."); }
      $("#pdlg").close(); render(); if (projId) renderProj();
    } catch (er) { toast("تعذر الحفظ."); }
  }
  if (f.classList.contains("teditform")) {
    e.preventDefault(); const id = f.dataset.id, text = f.querySelector("input").value.trim(); if (!text) return;
    try { const r = await api("/api/tasks/edit", { method: "POST", body: JSON.stringify({ project: projId, id, text }) }); Object.assign(state.tasks[projId].find(x => x.id === id), r.task); editT = null; renderProj(); toast("حُفظ نص المهمة."); }
    catch (er) { toast("تعذر الحفظ."); }
  }
  if (f.classList.contains("oyeditform")) {
    e.preventDefault(); const id = f.dataset.id, fd = new FormData(f);
    try { const r = await api("/api/onyou/edit", { method: "POST", body: JSON.stringify({ id, title: fd.get("title"), ask: fd.get("ask"), blocks: fd.get("blocks") }) }); Object.assign(state.onYou.find(x => x.id === id), r.item); editOY = null; onyou(); stats(); toast("حُفظ التعديل."); }
    catch (er) { toast("تعذر الحفظ."); }
  }
  if (f.classList.contains("tnoteform")) {
    e.preventDefault(); const inp = f.querySelector("input"), text = inp.value.trim(); if (!text) return; const id = f.dataset.id;
    try { const r = await api("/api/tasks/note", { method: "POST", body: JSON.stringify({ project: projId, id, text }) }); const t = state.tasks[projId].find(x => x.id === id); (t.notes = t.notes || []).push(r.note); renderProj(); toast("حُفظت الملاحظة. تصل الوكلاء خلال 15 دقيقة."); }
    catch (er) { toast("تعذر حفظ الملاحظة."); }
  }
  if (f.classList.contains("oynoteform")) {
    e.preventDefault(); const inp = f.querySelector("input"), text = inp.value.trim(); if (!text) return; const id = f.dataset.id;
    try { const r = await api("/api/onyou/note", { method: "POST", body: JSON.stringify({ id, text }) }); const it = state.onYou.find(x => x.id === id); (it.notes = it.notes || []).push(r.note); onyou(); toast("حُفظت الملاحظة. تصل الوكلاء خلال 15 دقيقة."); }
    catch (er) { toast("تعذر حفظ الملاحظة."); }
  }
  if (f.id === "rulesform") {
    e.preventDefault(); const text = $("#rulestext").value;
    try { await api("/api/rules", { method: "PUT", body: JSON.stringify({ project: projId, text }) }); (state.rules = state.rules || {})[projId] = text; renderProj(); toast("حُفظت القواعد. تصل الوكلاء خلال 15 دقيقة."); }
    catch (er) { toast("تعذر حفظ القواعد."); }
  }
  if (f.classList.contains("rls-form")) {
    e.preventDefault(); const pid2 = f.dataset.p, text2 = f.querySelector("textarea").value;
    try { await api("/api/rules", { method: "PUT", body: JSON.stringify({ project: pid2, text: text2 }) }); (state.rules = state.rules || {})[pid2] = text2; rulesTab(); toast("حُفظت القواعد. تصل الوكلاء خلال 15 دقيقة."); }
    catch (er) { toast("تعذر حفظ القواعد."); }
  }
});
/* ---- click handlers ---- */
document.addEventListener("click", async e => {
  if (e.target.closest(".brand")) { e.preventDefault(); goHome(); return; }
  const of = e.target.closest("[data-openfold]"); if (of) { const d = document.getElementById(of.dataset.openfold); if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth", block: "start" }); } return; }
  const sl = e.target.closest("[data-scroll]"); if (sl) { const el = document.getElementById(sl.dataset.scroll); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  const pe = e.target.closest(".pedit"); if (pe) { openProjDlg("edit", pe.dataset.id); return; }
  const pb = e.target.closest("#projbox, .boxbtn"); if (pb) { openBox(pb.dataset.scope, pb.dataset.label || pb.dataset.scope); return; }
  if (e.target.id === "boxsave") { saveBox(); return; }
  if (e.target.id === "boxclose") { $("#boxdlg").close(); boxScope = null; return; }
  const bdel = e.target.closest(".boxdel"); if (bdel) { try { await api("/api/box/file/delete", { method: "POST", body: JSON.stringify({ scope: boxScope, id: bdel.dataset.id }) }); const bx = await api("/api/box?scope=" + encodeURIComponent(boxScope)); renderBoxFiles(bx.files || []); toast("حُذف الملف."); } catch (er) { toast("تعذر الحذف."); } return; }
  const bdl = e.target.closest(".boxdl"); if (bdl) { try { const f = await api("/api/box/file?scope=" + encodeURIComponent(boxScope) + "&id=" + encodeURIComponent(bdl.dataset.id)); const bin = atob(f.data), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); const u2 = URL.createObjectURL(new Blob([bytes], { type: f.type })); const a2 = document.createElement("a"); a2.href = u2; a2.download = f.name; a2.click(); setTimeout(() => URL.revokeObjectURL(u2), 5000); } catch (er) { toast("تعذر التحميل."); } return; }
  const pm = e.target.closest(".pmove"); if (pm) { const id = pm.dataset.id, d = +pm.dataset.dir, a = state.projects, i = a.findIndex(x => x.id === id), j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; render(); try { await api("/api/project/reorder", { method: "POST", body: JSON.stringify({ ids: a.map(x => x.id) }) }); toast("تغيّر الترتيب."); } catch (er) { toast("تعذر حفظ الترتيب."); load(true); } return; }
  if (e.target.id === "pd_cancel") { $("#pdlg").close(); return; }
  if (e.target.id === "pd_delete") { if (!pdArm) { pdArm = true; $("#pd_warn").hidden = false; e.target.textContent = "نعم، احذف كل شيء"; return; } try { const r = await api("/api/project/delete", { method: "POST", body: JSON.stringify({ id: pdId }) }); state.projects = state.projects.filter(x => x.id !== pdId); delete state.tasks[pdId]; delete (state.rules || {})[pdId]; if (state.collections) delete state.collections[pdId]; state.onYou = (state.onYou || []).filter(x => x.project !== pdId); $("#pdlg").close(); if (projId === pdId) location.hash = "#/"; render(); toast("حُذف المشروع وكل ما تحته."); } catch (er) { toast("تعذر الحذف."); } return; }
  if (e.target.id === "rectog") { const rw = $("#recwrap"); rw.hidden = !rw.hidden; e.target.classList.toggle("on", !rw.hidden); return; }
  const trc = e.target.closest(".trec"); if (trc) { const span = document.createElement("span"); span.className = "recwrap"; span.innerHTML = recSelHtml(`data-tid="${esc(trc.dataset.id)}"`); trc.replaceWith(span); span.querySelector(".recsel").focus(); return; }
  const te = e.target.closest(".tedit"); if (te) { editT = te.dataset.id; renderProj(); const i = document.querySelector(".teditform input"); if (i) i.focus(); return; }
  if (e.target.closest(".tcancel")) { editT = null; renderProj(); return; }
  const oe = e.target.closest(".oyedit"); if (oe) { editOY = oe.dataset.id; onyou(); return; }
  if (e.target.closest(".oycancel")) { editOY = null; onyou(); return; }
  const tk = e.target.closest(".tchk"); if (tk) { const id = tk.dataset.id, pid2 = tk.dataset.p || projId, done = tk.dataset.done === "1"; try { const r = await api("/api/tasks/done", { method: "POST", body: JSON.stringify({ project: pid2, id, done }) }); Object.assign(state.tasks[pid2].find(x => x.id === id), r.task); if (projId) renderProj(); onyou(); stats(); badges(); toast(done ? "علّمتها خلصت. تصل الوكلاء خلال 15 دقيقة." : "أُعيد فتح المهمة."); } catch (er) { toast("تعذر التحديث."); } return; }
  const ck = e.target.closest(".oychk"); if (ck) { const id = ck.dataset.id, done = ck.dataset.done === "1"; try { const r = await api("/api/onyou/done", { method: "POST", body: JSON.stringify({ id, done }) }); Object.assign(state.onYou.find(x => x.id === id), r.item); render(); toast(done ? "علّمتها خلصت. تصل الوكلاء خلال 15 دقيقة." : "أُعيد فتح البند."); } catch (er) { toast("تعذر التحديث."); } return; }
  const an = e.target.closest(".addnote"); if (an) { e.stopPropagation(); openNote({ type: an.dataset.type, id: an.dataset.id, label: an.dataset.label }, an.dataset.re); return; }
  if (e.target.closest("#addproj")) { openProjDlg("new"); return; }
  if (e.target.id === "newgen") { openNote({ type: "general", id: "", label: "عامة" }); return; }
  const nd = e.target.closest(".ndel"); if (nd) { const id = nd.dataset.id; try { await api("/api/notes/delete", { method: "POST", body: JSON.stringify({ id }) }); notes = notes.filter(x => x.id !== id); render(); toast("حُذفت الملاحظة."); } catch (er) { toast("تعذر الحذف."); } return; }
  const db = e.target.closest(".donebtn"); if (db) { api("/api/notes/done", { method: "POST", body: JSON.stringify({ id: db.dataset.id, done: db.dataset.done === "1" }) }).then(r => { const n = notes.find(x => x.id === r.note.id); Object.assign(n, r.note); render(); }).catch(() => toast("تعذر تحديث الملاحظة.")); return; }
  const sp = e.target.closest("[data-space]"); if (sp && sp.dataset.space !== space) { space = sp.dataset.space; ownerCount=null; ownerLoad=null; ownerEpoch++; ownerView = null; $("#ownerpage").replaceChildren(); $$("[data-space]").forEach(b => b.classList.toggle("on", b === sp)); state = null; notes = []; projId = null; if (location.hash) history.replaceState(null, "", location.pathname + location.search); showTab(tab = "overview"); skeleton(); sync(true, "جارٍ التحميل"); load(true); return; }
  if (space === "instinct" && e.target.closest("[data-owner-nav], .navbtn[data-tab=onyou]")) { if (location.hash !== "#/my-apps") location.hash = "#/my-apps"; window.scrollTo({top:0}); return; }
  const t = e.target.closest(".navbtn"); if (t) { tab = t.dataset.tab; projId = null; if (location.hash) history.replaceState(null, "", location.pathname + location.search); showTab(tab); window.scrollTo({ top: 0 }); return; }
  const tb2 = e.target.closest("[data-tab]"); if (tb2) { tab = tb2.dataset.tab; projId = null; if (location.hash) history.replaceState(null, "", location.pathname + location.search); showTab(tab); window.scrollTo({ top: 0 }); return; }
  const g = e.target.closest(".tgl"); if (g) { toggle(g.dataset.id); return; }
  const op = e.target.closest(".openp"); if (op) { location.hash = "#/p/" + op.dataset.id; return; }
  const c = e.target.closest(".chip"); if (c) { cui.stage = +c.dataset.s; cui.shown = 60; renderColl(); return; }
  if (e.target.id === "collmore") { cui.shown += 90; collList(); return; }
  const td = e.target.closest(".tdel"); if (td) { const id = td.dataset.id; try { await api("/api/tasks/delete", { method: "POST", body: JSON.stringify({ project: projId, id }) }); state.tasks[projId] = state.tasks[projId].filter(x => x.id !== id); renderProj(); toast("حُذفت المهمة. يصل ذلك الوكلاء خلال 15 دقيقة."); } catch (er) { toast("تعذر حذف المهمة."); } return; }
  if (e.target.id === "rulesedit") { $("#rulestext").value = (state.rules || {})[projId] || ""; $("#rulesform").hidden = false; $("#rulesview").hidden = true; e.target.hidden = true; $("#rulestext").focus(); return; }
  if (e.target.id === "rulescancel") { $("#rulesform").hidden = true; $("#rulesview").hidden = false; $("#rulesedit").hidden = false; return; }
  const re2 = e.target.closest(".rls-edit"); if (re2) { const card2 = re2.closest(".card"); if (card2) { const fm = card2.querySelector(".rls-form"); fm.hidden = false; card2.querySelector(".rls-view").hidden = true; re2.closest(".row2").hidden = true; fm.querySelector("textarea").focus(); } return; }
  if (e.target.closest(".rls-cancel")) { rulesTab(); return; }
  const pc = e.target.closest(".card.pcard[data-pid]"); if (pc && !e.target.closest("button,a,.tgl,.addnote,select,input")) { location.hash = "#/p/" + pc.dataset.pid; return; }
  const ai = e.target.closest(".accitem"); if (ai) { ai.classList.toggle("open"); return; }
  const a2 = e.target.closest(".app"); if (a2 && !e.target.closest(".appnotes")) a2.classList.toggle("open");
});
/* ---- assign + drag + misc ---- */
document.addEventListener("change", async e => {
  if (e.target.id === "boxfile") {
    const file = e.target.files && e.target.files[0]; e.target.value = ""; if (!file || !boxScope) return;
    if (file.size > 400 * 1024) { toast("الملف أكبر من 400 KB."); return; }
    if (SECRET_RE.test(file.name) && !confirm("اسم الملف يبدو سرًّا. الأسرار لا تُخزَّن هنا. متابعة الرفع؟")) return;
    const rd = new FileReader();
    rd.onload = async () => { try { const data = String(rd.result).split(",")[1]; await api("/api/box/file", { method: "POST", body: JSON.stringify({ scope: boxScope, name: file.name, type: file.type || "application/octet-stream", data }) }); const bx = await api("/api/box?scope=" + encodeURIComponent(boxScope)); renderBoxFiles(bx.files || []); toast("أُضيف الملف. يصل الوكلاء خلال 15 دقيقة."); } catch (er) { toast("تعذر رفع الملف (الحد 400 KB)."); } };
    rd.readAsDataURL(file); return;
  }
  const rs = e.target.closest(".recsel");
  if (rs) {
    const wrap = rs.closest(".recwrap"); const x = wrap && wrap.querySelector(".recx"); if (x) x.hidden = rs.value !== "x";
    if (!rs.dataset.tid || rs.value === "x") return;
    await recConvert(rs.dataset.tid, wrap); return;
  }
  const rx = e.target.closest(".recx");
  if (rx) { const wrap = rx.closest(".recwrap"); const sel2 = wrap && wrap.querySelector(".recsel"); if (sel2 && sel2.dataset.tid && sel2.value === "x") await recConvert(sel2.dataset.tid, wrap); return; }
  const sel = e.target.closest(".tasg"); if (!sel) return; const id = sel.dataset.id;
  try { const r = await api("/api/tasks/assign", { method: "POST", body: JSON.stringify({ project: projId, id, assignee: sel.value }) }); Object.assign(state.tasks[projId].find(x => x.id === id), r.task); renderProj(); toast("تغيّر الإسناد."); } catch (er) { toast("تعذر تغيير الإسناد."); }
});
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
  const all = state.tasks[projId] || [], cur = all.filter(x => !x.done).map(x => x.id);
  if (ids.join() === cur.join()) return;
  const doneT = all.filter(x => x.done); state.tasks[projId] = ids.map(id => all.find(x => x.id === id)).concat(doneT);
  ids.push(...doneT.map(x => x.id));
  try { await api("/api/tasks/reorder", { method: "POST", body: JSON.stringify({ project: projId, ids }) }); toast("أُعيد الترتيب. يصل ذلك الوكلاء خلال 15 دقيقة."); }
  catch (er) { toast("تعذر حفظ الترتيب."); load(true); }
});
document.addEventListener("input", e => { if (e.target.id === "collq") { cui.q = e.target.value; cui.shown = 60; collList(); } });
document.addEventListener("keydown", e => { if (e.key !== "Enter" && e.key !== " ") return; const b = e.target && e.target.closest && e.target.closest(".needs"); if (b) { e.preventDefault(); b.click(); } });
$("#lockform").addEventListener("submit", e => { e.preventDefault(); localStorage.setItem(LS, $("#pass").value); $("#lockerr").hidden = true; load(false); });
/* ---- init ---- */
const hm = location.hash.match(/p=([^&/]+)/); if (hm && !location.hash.startsWith("#/p/")) { localStorage.setItem(LS, decodeURIComponent(hm[1])); history.replaceState(null, "", location.pathname + location.search); }
route();
if (localStorage.getItem(LS)) { skeleton(); $("#app").hidden = false; load(true); } else $("#lock").hidden = false;
setInterval(() => { if ($("#app").hidden || document.hidden) return; if (document.querySelector(".teditform,.oyeditform,.rls-form:not([hidden])") || $("#dlg").open || $("#pdlg").open) return; load(true); }, 120000);
document.addEventListener("click", e => { const b = e.target.closest(".tvcp"); if (!b) return; const i = b.parentNode.querySelector(".tvin"); try { navigator.clipboard.writeText(i.value); } catch (er) { i.select(); document.execCommand("copy"); } b.textContent = "نُسخ ✓"; setTimeout(() => b.textContent = "نسخ", 1500); });
document.addEventListener("click", async e => { const d = e.target.closest(".ctdel"); if (!d) return; const p = d.dataset.p, id = d.dataset.id; try { await api("/api/tasks/delete", { method: "POST", body: JSON.stringify({ project: p, id }) }); state.tasks[p] = (state.tasks[p] || []).filter(x => x.id !== id); collList(); onyou(); toast("حُذفت المهمة."); } catch (er) { toast("تعذر الحذف."); } });
document.addEventListener("click", async e => { const h = e.target.closest(".cthide"); if (!h) return; const p = h.dataset.p, id = h.dataset.id, hv = h.dataset.h === "1"; try { const r = await api("/api/tasks/hide", { method: "POST", body: JSON.stringify({ project: p, id, hidden: hv }) }); Object.assign(state.tasks[p].find(x => x.id === id), r.task); if (!hv) delete state.tasks[p].find(x => x.id === id).hidden; collList(); } catch (er) { toast("تعذر التحديث."); } });
document.addEventListener("click", e => { const a = e.target.closest(".ctsec"), b = e.target.closest(".ctrow"), c = e.target.closest(".ctlink"); if (a) { const k = a.dataset.k; ctSec.has(k) ? ctSec.delete(k) : ctSec.add(k); collList(); } else if (b) { const k = b.dataset.k; ctOpen.has(k) ? ctOpen.delete(k) : ctOpen.add(k); collList(); } else if (c) { const set = c.dataset.w === "d" ? ctDone : ctHid, k = c.dataset.k; set.has(k) ? set.delete(k) : set.add(k); collList(); } });
document.addEventListener("submit", async e => { const f = e.target.closest(".ctadd"); if (!f) return; e.preventDefault(); const inp = f.querySelector("input"), text = inp.value.trim(); if (!text) return; try { const r = await api("/api/tasks", { method: "POST", body: JSON.stringify({ project: f.dataset.p, text, assignee: space === "agent2" ? "agent2" : "agent1" }) }); (state.tasks[f.dataset.p] = state.tasks[f.dataset.p] || []).push(r.task); if (typeof collList === "function") collList(); toast("أُضيفت المهمة."); } catch (er) { toast("تعذر الإضافة."); } });
})();
