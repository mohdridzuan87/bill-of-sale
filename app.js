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
let cv; function tw(t, bold) { cv = cv || document.createElement("canvas").getContext("2d"); cv.font = (bold ? "bold " : "") + FS + 'px "Times New Roman", Tinos, "Liberation Serif", serif'; return cv.measureText(t).width; }
function wrap(text, max) {
  const out = [];
  String(text).split(/\r?\n/).forEach(par => {
    let cur = "";
    par.split(/\s+/).filter(Boolean).forEach(w => { const t = cur ? cur + " " + w : w; if (cur && tw(t) > max) { out.push(cur); cur = w; } else cur = t; });
    if (cur || !par) out.push(cur);
  });
  return out.length ? out : [""];
}

/* ---------- the sheet: one scene (positions in scan px), drawn as HTML for the preview and as a real vector PDF ---------- */
const U = "var(--u)";
const px = n => `calc(${U} * ${n})`;
function scene(s) {
  const n = s.n, addr = wrap(up(s.addr), 1165), sA = (addr.length - 2) * 48, sV = (n - 2) * 323, sAll = sA + sV, ops = [];
  const text = (x, y, t, o = {}) => { if (t !== "") ops.push({ k: "text", x, y, t, fs: o.fs || FS, b: !!o.b }); };
  const label = (x, y, a, bold) => { text(x, y, a); if (bold) text(x + tw(a, false), y, bold, { b: true }); };
  const rect = (x, y, w, h) => ops.push({ k: "rect", x, y, w, h });
  text(757, 382, "PANGLIMA CITY MOTOR SDN BHD", { b: 1, fs: 40.7 }); text(828, 428, "(Company No.661316-P)", { b: 1, fs: 40.7 });
  text(184, 582, "Bill Of Sale", { b: 1, fs: 54 }); rect(182, 588.5, 266, 4);
  text(1263, 582, "Date : " + s.date);
  text(184, 676, "Name"); text(323, 676, ": " + up(s.name));
  text(184, 730, "I/C No"); text(328, 730, ": " + s.ic);
  text(184, 779, "Address"); text(329, 779, ":"); addr.forEach((l, i) => text(359, 779 + 48 * i, l));
  text(184, 873 + sA, "Dear Sir,");
  text(329, 961 + sA, "I hereby warrant that I am the absolute owner of the following Motor Vehicle which is free from");
  text(186, 1016 + sA, "all encumbrances :-");
  for (let k = 0; k < n; k++) {
    const v = s.v[k], top = 1144.5 + 323 * k + sA;
    text(184, top - 19, "Description", { b: 1 }); rect(184, top - 12, 205, 3.5);
    rect(183.7, top - 1.3, 1714.6, 2.6); rect(183.7, top + 214.7, 1714.6, 2.6); rect(183.7, top - 1.3, 2.6, 218.6); rect(1894.3, top - 1.3, 2.6, 218.6);
    rect(1041.7, top, 2.6, 216); rect(185, top + 70.7, 1711, 2.6); rect(185, top + 142.7, 1711, 2.6);
    const y = r => top + 72 * r + 47;
    label(194, y(0), "Registration No : " + up(v.reg)); label(1054, y(0), "Brand/Model : " + up(v.model));
    label(194, y(1), "Engine No : " + up(v.engine)); label(1054, y(1), "Chassis No : " + up(v.chassis));
    label(194, y(2), "Year Of Made : ", v.year); label(1054, y(2), "Final Purchase Price : ", money(v.price));
  }
  ["I shall undertake to indeminify you against all damages, losses, costs and expenses what-soever which",
    "you may sustain arising out of each and every transaction including any misrepresentation by me and",
    "also by reason of any purposed resale of the said motor vehicle, in the event of the said motor vehicle",
    "could not be transferable to you by the Registrar and Inspector of Motor Vehicles. I should refund the",
    "monies that I received from you in relation to the sale of the said motor vehicle."].forEach((l, i) => text(186, 1774 + 53.7 * i + sAll, l));
  text(184, 2096 + sAll, "Thank you."); text(187, 2197 + sAll, "Your sincerely,");
  if (s.chop) ops.unshift({ k: "img", x: 190, y: 2151 + sAll, w: 726, h: 386 }); // drawn first: its white background must stay under the text
  else { ops.push({ k: "dots", x: 190, y: 2415 + sAll, w: 680 }); text(207, 2476 + sAll, "PANGLIMA CITY MOTOR SDN BHD"); text(290, 2530 + sAll, "( 661316-P)"); }
  return ops;
}
function sheet(s) {
  const h = scene(s).map(o => {
    if (o.k === "text") return `<div class="t${o.b ? " b" : ""}" style="left:${px(o.x)};top:${px(o.y - 0.8375 * o.fs)};font-size:${px(o.fs)}">${esc(o.t)}</div>`;
    if (o.k === "rect") return `<div class="ln" style="left:${px(o.x)};top:${px(o.y)};width:${px(o.w)};height:${px(o.h)}"></div>`;
    if (o.k === "dots") { let d = ""; for (let x = 0; x < o.w; x += 12) d += `<i style="left:${px(o.x + x)};top:${px(o.y)}"></i>`; return `<div class="dots">${d}</div>`; }
    return `<img class="chop" alt="" src="img/chop-sign.png" style="left:${px(o.x)};top:${px(o.y)};width:${px(o.w)};height:${px(o.h)}">`;
  });
  return `<div class="sheet">${h.join("")}</div>`;
}

/* ---------- real PDF: vector text in Times (built into every PDF viewer), A4, own minimal writer, no libraries ---------- */
const PT = 595.276 / 2060, PH = 841.89;
const winAnsi = t => String(t).replace(/[^\x20-\x7e]/g, "?").replace(/([\\()])/g, "\\$1");
const f2 = n => (+n).toFixed(2);
function chopGray() {
  return new Promise((res, rej) => {
    const im = new Image(); im.onload = () => {
      const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, o = new Uint8Array(c.width * c.height);
      for (let i = 0; i < o.length; i++) o[i] = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]);
      res({ w: c.width, h: c.height, data: o });
    }; im.onerror = () => rej(new Error("chop image")); im.src = "img/chop-sign.png";
  });
}
async function buildPDF(s) {
  const ops = scene(s), img = ops.some(o => o.k === "img") ? await chopGray() : null;
  let c = "0 g\n";
  ops.forEach(o => {
    if (o.k === "rect") c += `${f2(o.x * PT)} ${f2(PH - (o.y + o.h) * PT)} ${f2(o.w * PT)} ${f2(o.h * PT)} re f\n`;
    else if (o.k === "dots") { for (let x = 0; x < o.w; x += 12) c += `${f2((o.x + x) * PT)} ${f2(PH - (o.y + 5) * PT)} ${f2(5 * PT)} ${f2(5 * PT)} re f\n`; }
    else if (o.k === "text") c += `BT /${o.b ? "F2" : "F1"} ${f2(o.fs * PT)} Tf ${f2(o.x * PT)} ${f2(PH - o.y * PT)} Td (${winAnsi(o.t)}) Tj ET\n`;
    else if (o.k === "img") c += `q ${f2(o.w * PT)} 0 0 ${f2(o.h * PT)} ${f2(o.x * PT)} ${f2(PH - (o.y + o.h) * PT)} cm /Im1 Do Q\n`;
  });
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const push = b => { const u = typeof b === "string" ? enc.encode(b) : b; parts.push(u); len += u.length; };
  const obj = (i, body, stream) => { offs[i] = len; push(`${i} 0 obj\n${body}`); if (stream) { push("\nstream\n"); push(stream); push("\nendstream"); } push("\nendobj\n"); };
  push("%PDF-1.4\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.276 841.89] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>${img ? " /XObject << /Im1 7 0 R >>" : ""} >> /Contents 6 0 R >>`);
  obj(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>");
  obj(5, "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>");
  const cb = enc.encode(c); obj(6, `<< /Length ${cb.length} >>`, cb);
  if (img) obj(7, `<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Interpolate true /Length ${img.data.length} >>`, img.data);
  const nObj = img ? 7 : 6, xr = len;
  let x = `xref\n0 ${nObj + 1}\n0000000000 65535 f \n`; for (let i = 1; i <= nObj; i++) x += String(offs[i]).padStart(10, "0") + " 00000 n \n";
  push(x + `trailer\n<< /Size ${nObj + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
  const out = new Uint8Array(len); let p = 0; parts.forEach(b => { out.set(b, p); p += b.length; });
  return new Blob([out], { type: "application/pdf" });
}
const pdfName = () => "Bill of Sale - " + (S.name || "draft").replace(/[^\w .-]+/g, "").trim() + ".pdf";
function download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 4000); }
/* mode: "save" = download the PDF; "share" = system share sheet; "wa" = share sheet (pick WhatsApp), or download + open WhatsApp where files cannot be shared */
async function outPDF(mode) {
  try {
    note("Making PDF…"); const blob = await buildPDF(S), name = pdfName(), file = new File([blob], name, { type: "application/pdf" });
    saveRecord(true); // finished: keep it in Saved records (and Google Drive) to open again later
    if (mode !== "save" && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "Bill Of Sale" }); note("Shared. Record saved."); return; }
    download(blob, name);
    if (mode === "wa") { window.open("https://wa.me/?text=" + encodeURIComponent("Bill Of Sale" + (S.name ? " - " + S.name : "")), "_blank", "noopener"); note("PDF saved. Record saved. WhatsApp opened: attach the PDF from your downloads."); }
    else note("PDF saved. Record saved.");
  } catch (e) { if (e && e.name === "AbortError") note(""); else note("PDF failed: " + (e && e.message || e)); }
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
$("pdfBtn").addEventListener("click", () => outPDF("save"));
$("shareBtn").addEventListener("click", () => outPDF("share"));
$("waBtn").addEventListener("click", () => outPDF("wa"));
$("newBtn").addEventListener("click", () => { if (S.name || S.v.some(v => v.reg)) saveRecord(true); S = fresh(); keep(); fillForm(); render(); note("New form ready. Your last one is in Saved records."); scrollTo(0, 0); });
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
if (document.fonts) { document.fonts.load('40px Tinos').catch(() => {}); document.fonts.load('bold 40px Tinos').catch(() => {}); document.fonts.ready.then(render); }
if (Drive_on()) { setState("busy", "Google…"); if (window.Drive.connected()) syncNow(false); else setState("off", "Reconnect Google"); }
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
