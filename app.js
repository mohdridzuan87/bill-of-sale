/* Bill Of Sale (Dummy): form -> A4 sheet laid out like the scanned PDF (every position is in scan pixels, 1 px = 210mm/2060).
   Saved records sync with Google Drive (file "Data Bill of Sale" in the folder "SA Hub Data"), same sign-in as SA Hub. */
"use strict";
const $ = id => document.getElementById(id);
const FS = 40.5;                       // body font size in scan px
const STORE = "bos.draft", RECS = "bos.records", SYNCON = "bos.sync.on", SYNCMAIL = "bos.sync.email";
const emptyVeh = () => ({ reg: "", model: "", engine: "", chassis: "", year: "", price: "" });
const todayDMY = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

let S = load();
function fresh() { return { id: uid(), n: 2, date: todayDMY(), dateEdited: false, name: "", ic: "", addr: "", v: [emptyVeh(), emptyVeh(), emptyVeh()], chop: true }; }
function load() {
  try { const s = JSON.parse(localStorage.getItem(STORE)); if (s && s.v) { if (!s.dateEdited) s.date = todayDMY(); return s; } } catch (e) { /* none */ }
  return fresh();
}
const keep = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* full */ } };

/* ---------- text helpers ---------- */
const up = s => String(s || "").toUpperCase();
function money(s) {
  s = String(s || "").trim(); if (!s) return "";
  const n = parseFloat(s.replace(/[^0-9.]/g, ""));
  return isFinite(n) ? "RM" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : up(s);
}
let cv; function tw(t) { cv = cv || document.createElement("canvas").getContext("2d"); cv.font = `${FS}px "Times New Roman", Tinos, "Liberation Serif", serif`; return cv.measureText(t).width; }
function wrap(text, max) {
  const out = [];
  String(text).split(/\r?\n/).forEach(par => {
    let cur = "";
    par.split(/\s+/).filter(Boolean).forEach(w => { const t = cur ? cur + " " + w : w; if (cur && tw(t) > max) { out.push(cur); cur = w; } else cur = t; });
    if (cur || !par) out.push(cur);
  });
  return out.length ? out : [""];
}

/* ---------- the sheet ---------- */
const U = "var(--u)";
const px = n => `calc(${U} * ${n})`;
function T(x, base, html, o = {}) {
  const fs = o.fs || FS, top = base - 0.8375 * fs;
  return `<div class="t${o.b ? " b" : ""}" style="left:${px(x)};top:${px(top)};${o.fs ? `font-size:${px(fs)};` : ""}${o.css || ""}">${html}</div>`;
}
function sheet(s, forPrint) {
  const n = s.n, addr = wrap(up(s.addr), 1165), sA = (addr.length - 2) * 48, sV = (n - 2) * 323, sAll = sA + sV;
  const h = [];
  h.push(T(757, 382, "PANGLIMA CITY MOTOR SDN BHD", { b: 1, fs: 40.7 }), T(828, 428, "(Company No.661316-P)", { b: 1, fs: 40.7 }));
  h.push(T(184, 582, "Bill Of Sale", { b: 1, fs: 54, css: `text-decoration:underline;text-decoration-thickness:${px(4)};text-underline-offset:${px(5)};` }));
  h.push(T(1263, 582, "Date : " + esc(s.date)));
  h.push(T(184, 676, "Name"), T(323, 676, ": " + esc(up(s.name))));
  h.push(T(184, 730, "I/C No"), T(328, 730, ": " + esc(s.ic)));
  h.push(T(184, 779, "Address"), T(329, 779, ":"));
  addr.forEach((l, i) => h.push(T(359, 779 + 48 * i, esc(l))));
  h.push(T(184, 873 + sA, "Dear Sir,"));
  { const w = "I hereby warrant that I am the absolute owner of the following Motor Vehicle which is free from"; h.push(T(329, 961 + sA, w, { css: `word-spacing:${px(((1561 - tw(w)) / (w.split(" ").length - 1)).toFixed(2))};` })); }
  h.push(T(186, 1016 + sA, "all encumbrances :-"));
  for (let k = 0; k < n; k++) {
    const v = s.v[k], top = 1144.5 + 323 * k + sA;
    h.push(T(184, top - 19, "Description", { b: 1, css: `text-decoration:underline;text-decoration-thickness:${px(3.5)};text-underline-offset:${px(4)};` }));
    h.push(`<div class="tb" style="left:${px(183.7)};top:${px(top - 1.3)};width:${px(1714.6)};height:${px(218.6)}"></div>`);
    h.push(`<div class="ln" style="left:${px(1041.7)};top:${px(top)};width:${px(2.6)};height:${px(216)}"></div>`);
    [72, 144].forEach(d => h.push(`<div class="ln" style="left:${px(185)};top:${px(top + d - 1.3)};width:${px(1711)};height:${px(2.6)}"></div>`));
    const cell = (x, r, html) => h.push(T(x, top + 72 * r + 47, html, x < 1000 ? { css: "transform:scaleX(1.016);transform-origin:left;" } : {}));
    cell(194, 0, "Registration No : " + esc(up(v.reg))); cell(1054, 0, "Brand/Model : " + esc(up(v.model)));
    cell(194, 1, "Engine No : " + esc(up(v.engine))); cell(1054, 1, "Chassis No : " + esc(up(v.chassis)));
    cell(194, 2, "Year Of Made : <b>" + esc(v.year) + "</b>"); cell(1054, 2, "Final Purchase Price : <b>" + esc(money(v.price)) + "</b>");
  }
  const L = [
    "I shall undertake to indeminify you against all damages, losses, costs and expenses what-soever which",
    "you may sustain arising out of each and every transaction including any misrepresentation by me and",
    "also by reason of any purposed resale of the said motor vehicle, in the event of the said motor vehicle",
    "could not be transferable to you by the Registrar and Inspector of Motor Vehicles. I should refund the",
    "monies that I received from you in relation to the sale of the said motor vehicle."];
  const TG = [1668, 1650, 1654, 1659, 1297];   // line widths of the scanned paragraph (word spacing is fitted to them)
  const fitL = (l, w) => { const sp = l.split(" ").length - 1; return sp ? `word-spacing:${px(((w - tw(l)) / sp).toFixed(2))};` : ""; };
  L.forEach((l, i) => h.push(T(186, 1774 + 53.7 * i + sAll, l, { css: fitL(l, TG[i]) })));
  const sq = "transform:scaleX(.915);transform-origin:left;";
  h.push(T(184, 2096 + sAll, "Thank you.", { css: sq }), T(187, 2197 + sAll, "Your sincerely,", { css: sq }));
  if (s.chop) h.push(`<img class="chop" alt="" src="img/chop-sign.png" style="left:${px(190)};top:${px(2151 + sAll)};width:${px(726)};height:${px(386)}">`);
  else h.push(`<div class="dots" style="left:${px(190)};top:${px(2415 + sAll)};width:${px(680)}"></div>`,
    T(207, 2476 + sAll, "PANGLIMA CITY MOTOR SDN BHD"), T(290, 2530 + sAll, "( 661316-P)"));
  return `<div class="sheet">${h.join("")}</div>`;
}

/* ---------- preview ---------- */
function fit() {
  const st = $("stage"), mobile = innerWidth <= 820, avail = st.clientWidth - (mobile ? 20 : 36), W = 793.7, H = 1122.5;
  const k = Math.min(1, avail / W), wrap = $("paperWrap"), host = $("sheetHost");
  wrap.style.width = W * k + "px"; wrap.style.height = H * k + "px";
  host.style.transform = `scale(${k})`; host.style.transformOrigin = "top left";
}
function render() {
  $("sheetHost").innerHTML = sheet(S);
  fit();
}

/* ---------- form ---------- */
function vehForm() {
  const box = $("vehicles"); box.innerHTML = "";
  for (let k = 0; k < S.n; k++) {
    const sec = document.createElement("section"); sec.className = "card";
    sec.innerHTML = `<h2 class="vh"><span class="badge">${k + 1}</span>Description ${k + 1}</h2>
      <label>Registration No<input data-k="${k}" data-f="reg" autocomplete="off" autocapitalize="characters"></label>
      <label>Brand/Model<input data-k="${k}" data-f="model" autocomplete="off" autocapitalize="characters"></label>
      <div class="two"><label>Engine No<input data-k="${k}" data-f="engine" autocomplete="off" autocapitalize="characters"></label>
      <label>Chassis No<input data-k="${k}" data-f="chassis" autocomplete="off" autocapitalize="characters"></label></div>
      <div class="two"><label>Year Of Make<input data-k="${k}" data-f="year" inputmode="numeric" autocomplete="off"></label>
      <label>Final Purchase Price<input data-k="${k}" data-f="price" inputmode="decimal" autocomplete="off" placeholder="40000"></label></div>`;
    box.append(sec);
    sec.querySelectorAll("input").forEach(i => { i.value = S.v[k][i.dataset.f] || ""; });
  }
}
function fillForm() {
  $("f_date").value = S.date; $("f_name").value = S.name; $("f_ic").value = S.ic; $("f_addr").value = S.addr; $("f_chop").checked = S.chop;
  document.querySelectorAll("#seg button").forEach(b => b.classList.toggle("on", +b.dataset.n === S.n));
  vehForm();
}
function changed() { S.upd = Date.now(); keep(); render(); }
$("seg").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; S.n = +b.dataset.n; fillForm(); changed(); });
$("f_date").addEventListener("input", e => { S.date = e.target.value; S.dateEdited = true; changed(); });
$("f_name").addEventListener("input", e => { S.name = e.target.value; changed(); });
$("f_ic").addEventListener("input", e => { S.ic = e.target.value; changed(); });
$("f_addr").addEventListener("input", e => { S.addr = e.target.value; changed(); });
$("f_chop").addEventListener("change", e => { S.chop = e.target.checked; changed(); });
$("vehicles").addEventListener("input", e => { const i = e.target; if (i.dataset.f) { S.v[+i.dataset.k][i.dataset.f] = i.value; changed(); } });
$("printBtn").addEventListener("click", () => { $("printArea").innerHTML = `<div class="sheet-host">${sheet(S)}</div>`; setTimeout(() => print(), 60); });
$("newBtn").addEventListener("click", () => { if (S.name || S.v.some(v => v.reg)) saveRecord(true); S = fresh(); keep(); fillForm(); render(); });
addEventListener("resize", fit);

/* ---------- saved records + Google sync ---------- */
let recs = []; try { recs = JSON.parse(localStorage.getItem(RECS)) || []; } catch (e) { recs = []; }
const keepRecs = () => { try { localStorage.setItem(RECS, JSON.stringify(recs)); } catch (e) { /* full */ } };
function saveRecord(silent) {
  const copy = JSON.parse(JSON.stringify(S)); copy.upd = Date.now();
  const i = recs.findIndex(r => r.id === S.id), r = { id: S.id, upd: copy.upd, del: false, d: copy };
  if (i >= 0) recs[i] = r; else recs.unshift(r);
  keepRecs(); listRecs(); if (!silent) note("Saved on this device" + (Drive_on() ? ", syncing…" : "."));
  syncSoon();
}
$("saveBtn").addEventListener("click", () => saveRecord(false));
function listRecs() {
  const live = recs.filter(r => !r.del).sort((a, b) => b.upd - a.upd);
  $("recCount").textContent = live.length ? "(" + live.length + ")" : "";
  $("records").innerHTML = live.length ? live.map(r => {
    const d = r.d, car = (d.v || []).slice(0, d.n || 1).map(v => v.reg).filter(Boolean).join(" · ");
    return `<div class="rec"><div class="m" data-open="${r.id}"><b>${esc(d.name || "(no name)")}</b><span>${esc(d.date || "")}${car ? " · " + esc(car) : ""}</span></div><button data-del="${r.id}" type="button">Delete</button></div>`;
  }).join("") : `<div class="empty">Nothing saved yet. Records you save appear here and sync to your Google Drive.</div>`;
}
$("records").addEventListener("click", e => {
  const o = e.target.closest("[data-open]"), d = e.target.closest("[data-del]");
  if (o) { const r = recs.find(x => x.id === o.dataset.open); if (r) { S = JSON.parse(JSON.stringify(r.d)); keep(); fillForm(); render(); scrollTo(0, 0); } }
  if (d && confirm("Delete this record?")) { const r = recs.find(x => x.id === d.dataset.del); if (r) { r.del = true; r.upd = Date.now(); r.d = { id: r.id }; keepRecs(); listRecs(); syncSoon(); } }
});
function note(t) { $("note").textContent = t || ""; }

const Drive_on = () => !!window.Drive && localStorage.getItem(SYNCON) === "1";
let syncing = false, timer = 0, state = "off";
function setState(st, txt) {
  state = st; $("syncDot").className = "dot " + (st === "on" ? "on" : st === "busy" ? "busy" : st === "err" ? "err" : "");
  $("syncTxt").textContent = txt || (st === "on" ? (localStorage.getItem(SYNCMAIL) || "Google synced") : "Google sync");
}
function merge(remote) {
  const map = new Map(recs.map(r => [r.id, r]));
  (remote || []).forEach(r => { const m = map.get(r.id); if (!m || (r.upd || 0) > (m.upd || 0)) map.set(r.id, r); });
  recs = [...map.values()]; keepRecs(); listRecs();
}
function syncNow(interactive) {
  if (!window.Drive || syncing) return Promise.resolve();
  syncing = true; setState("busy", "Syncing…");
  return Drive.getToken(!!interactive, localStorage.getItem(SYNCMAIL) || "", !!interactive).then(() => Drive.findFiles()).then(files => {
    const f = files[0];
    return (f ? Drive.read(f.id) : Promise.resolve(null)).then(data => {
      merge(data && data.records);
      const body = { app: "Bill Of Sale (Dummy)", saved: Date.now(), records: recs };
      return f ? Drive.update(f.id, body) : Drive.create(body);
    });
  }).then(() => Drive.email().then(m => { if (m) localStorage.setItem(SYNCMAIL, m); }))
    .then(() => { localStorage.setItem(SYNCON, "1"); setState("on"); note("Synced with Google Drive."); })
    .catch(e => { setState("err", e && e.message === "AUTH_EXPIRED" ? "Reconnect Google" : "Sync failed"); note(String(e && e.message || e)); })
    .finally(() => { syncing = false; });
}
function syncSoon() { if (!Drive_on() || !Drive.connected()) return; clearTimeout(timer); timer = setTimeout(() => syncNow(false), 1200); }
$("syncBtn").addEventListener("click", () => syncNow(true));

/* ---------- start ---------- */
fillForm(); listRecs(); render();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);
if (Drive_on()) { setState("busy", "Google…"); if (window.Drive.connected()) syncNow(false); else setState("off", "Reconnect Google"); }
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
