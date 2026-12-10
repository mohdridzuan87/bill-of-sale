/* Bill Of Sale (Dummy): form -> A4 sheet laid out like the scanned PDF (every position is in scan pixels, 1 px = 210mm/2060).
   Saved records sync with Google Drive (file "Data Bill of Sale" in the folder "SA Hub Data"), same sign-in as SA Hub. */
"use strict";
const $ = id => document.getElementById(id);
const FS = 40.5;                       // body font size in scan px
const RECS = "bos.records", SYNCON = "bos.sync.on", SYNCMAIL = "bos.sync.email";
const emptyVeh = () => ({ reg: "", model: "", engine: "", chassis: "", year: "", price: "" });
const todayDMY = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function fresh() { return { id: uid(), tpl: "pcm", c: csmDefaults(), n: 1, date: todayDMY(), dateEdited: false, name: "", ic: "", addr: "", v: [emptyVeh(), emptyVeh(), emptyVeh()], chop: true }; }
let S = fresh();

/* ---------- text helpers ---------- */
const up = s => String(s || "").toUpperCase();
function money(s) {
  s = String(s || "").trim(); if (!s) return "";
  const n = parseFloat(s.replace(/[^0-9.]/g, ""));
  const d = Number.isInteger(n) ? 0 : 2;   // whole amounts show no ".00"
  return isFinite(n) ? "RM" + n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: 2 }) : up(s);
}
/* text width from the real Times-Roman character widths (what the PDF uses), so layout is the same on every phone whatever fonts it has */
const TIMES = [250,333,408,500,500,833,778,180,333,333,500,564,250,333,250,278,500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,
  722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,333,278,333,469,500,333,
  444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,480,200,480,541];
function tw(t, bold, size) { let w = 0; for (const ch of String(t)) { const c = ch.charCodeAt(0); w += c >= 32 && c <= 126 ? TIMES[c - 32] : 444; } return w * (size || FS) / 1000; }
function wrap(text, max, size) {
  const out = [];
  String(text).split(/\r?\n/).forEach(par => {
    let cur = "";
    par.split(/\s+/).filter(Boolean).forEach(w => { const t = cur ? cur + " " + w : w; if (cur && tw(t, false, size) > max) { out.push(cur); cur = w; } else cur = t; });
    if (cur || !par) out.push(cur);
  });
  return out.length ? out : [""];
}

/* ---------- the sheet: one scene (positions in scan px), drawn as HTML for the preview and as a real vector PDF ---------- */
const U = "var(--u)";
const px = n => `calc(${U} * ${n})`;
/* Brand/Model: the label "Brand/Model :" is always drawn like "Chassis No :" (same size, same baseline). When the whole line fits it is
   one normal line. When it does not, the filled-in model goes smaller, in two rows to the right of the label, centred in the row;
   a very long model shrinks a bit more, step by step, until two rows fit. Returns [{x, dy (baseline from the box top), t, fs}]. */
function modelLayout(model) {
  const lab = "Brand/Model : ", val = up(model), X = 1054;
  if (tw(lab + val) <= 1884 - X) return [{ x: X, dy: 47, t: lab + val, fs: FS }];
  const x2 = X + tw(lab), room = 1884 - x2, words = val.split(/\s+/).filter(Boolean), out = [{ x: X, dy: 47, t: lab, fs: FS }];
  for (const k of [0.8, 0.72, 0.64, 0.58, 0.52, 0.46]) {
    const fs = FS * k; let best = null;
    for (let i = 1; i < words.length; i++) {   /* the most even split into two rows */
      const a = words.slice(0, i).join(" "), b = words.slice(i).join(" "), w = Math.max(tw(a, false, fs), tw(b, false, fs));
      if (!best || w < best.w) best = { a, b, w };
    }
    if (!best) best = { a: val, b: "", w: tw(val, false, fs) };
    if (best.w <= room || k === 0.46) {
      if (!best.b) { out.push({ x: x2, dy: 47, t: best.a, fs }); return out; }
      const b1 = 31, b2 = b1 + 0.66 * fs + 10;   /* two rows centred in the 72px row, 10px between them */
      out.push({ x: x2, dy: b1, t: best.a, fs }, { x: x2, dy: b2, t: best.b, fs }); return out;
    }
  }
}
function scenePcm(s) {
  const n = s.n, addr = wrap(up(s.addr), 1165), sA = (addr.length - 2) * 48, sV = (n - 2) * 323, sAll = sA + sV, ops = [];
  const text = (x, y, t, o = {}) => { if (t !== "") ops.push({ k: "text", x, y, t, fs: o.fs || FS, b: !!o.b }); };
  /* label + bold value are ONE line of text (the value follows the label directly), never two separately positioned pieces */
  const label = (x, y, a, bold) => ops.push({ k: "text", x, y, t: a, fs: FS, b: false, tail: bold || "" });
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
    label(194, y(0), "Registration No : " + up(v.reg));
    modelLayout(v.model).forEach(o => text(o.x, top + o.dy, o.t, { fs: o.fs }));
    label(194, y(1), "Engine No : " + up(v.engine)); label(1054, y(1), "Chassis No : " + up(v.chassis));
    label(194, y(2), "Year Of Made : ", v.year); label(1054, y(2), "Final Purchase Price : ", money(v.price));
  }
  ["I shall undertake to indeminify you against all damages, losses, costs and expenses what-soever which",
    "you may sustain arising out of each and every transaction including any misrepresentation by me and",
    "also by reason of any purposed resale of the said motor vehicle, in the event of the said motor vehicle",
    "could not be transferable to you by the Registrar and Inspector of Motor Vehicles. I should refund the",
    "monies that I received from you in relation to the sale of the said motor vehicle."].forEach((l, i) => text(186, 1774 + 53.7 * i + sAll, l));
  text(184, 2096 + sAll, "Thank you."); text(187, 2197 + sAll, "Your sincerely,");
  if (s.chop) ops.unshift({ k: "img", src: "img/chop-sign.png", x: 190, y: 2151 + sAll, w: 726, h: 386 }); // drawn first: its white background must stay under the text
  else { ops.push({ k: "dots", x: 190, y: 2415 + sAll, w: 680 }); text(207, 2476 + sAll, "PANGLIMA CITY MOTOR SDN BHD"); text(290, 2530 + sAll, "( 661316-P)"); }
  return ops;
}
function scene(s) { return s.tpl === "csm" ? { pages: sceneCarsome(s), pt: 1, csm: true } : { pages: [scenePcm(s)], pt: PT0, csm: false }; }
const GAP = 40;   // px between the two pages in the preview
function sheet(s) {
  const sc = scene(s);
  return sc.pages.map((ops, pi) => {
    const csm = sc.csm, asc = csm ? 0.8465 : 0.8375, col = c => c ? `color:#${c};` : "";
    const h = ops.map(o => {
      if (o.k === "text") return `<div class="t${o.b ? " b" : ""}${o.i ? " i" : ""}" style="left:${px(o.x)};top:${px(o.y - asc * o.fs)};font-size:${px(o.fs)};${col(o.c)}">${esc(o.t)}${o.tail ? "<b>" + esc(o.tail) + "</b>" : ""}</div>`;
      if (o.k === "rect") return `<div class="ln" style="left:${px(o.x)};top:${px(o.y)};width:${px(o.w)};height:${px(o.h)};${o.c ? "background:#" + o.c : ""}"></div>`;
      if (o.k === "dots") { let d = ""; for (let x = 0; x < o.w; x += 12) d += `<i style="left:${px(o.x + x)};top:${px(o.y)}"></i>`; return `<div class="dots">${d}</div>`; }
      if (o.k === "tick") return `<svg class="tick" viewBox="0 0 1 1" style="left:${px(o.x)};top:${px(o.y)};width:${px(o.w)};height:${px(o.w)}"><path d="M.15 .55 L.38 .82 L.85 .15" fill="none" stroke="#000" stroke-width=".11" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      return `<img class="chop" alt="" src="${o.src}" style="left:${px(o.x)};top:${px(o.y)};width:${px(o.w)};height:${px(o.h)}">`;
    });
    return `<div class="sheet${csm ? " csm" : ""}" style="--u:calc(210mm / ${csm ? 595.276 : 2060});top:calc(297mm * ${pi} + ${GAP * pi}px)">${h.join("")}</div>`;
  }).join("");
}

/* ---------- real PDF: vector text in Times (built into every PDF viewer), A4, own minimal writer, no libraries ---------- */
const PT0 = 595.276 / 2060, PH = 841.89;
const winAnsi = t => String(t).replace(/\u2019/g, "\u0001").replace(/\u00a0/g, " ").replace(/[^\x20-\x7e\u0001]/g, "?").replace(/([\\()])/g, "\\$1").replace(/\u0001/g, "\\222");
const f2 = n => (+n).toFixed(2);
function imgGray(src) {
  return new Promise((res, rej) => {
    const im = new Image(); im.onload = () => {
      const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, o = new Uint8Array(c.width * c.height);
      for (let i = 0; i < o.length; i++) o[i] = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]);
      res({ w: c.width, h: c.height, data: o });
    }; im.onerror = () => rej(new Error("image " + src)); im.src = src;
  });
}
const rgb = h => { const n = parseInt(h || "000000", 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => (v / 255).toFixed(3)).join(" "); };
async function buildPDF(s) {
  const sc = scene(s), PT = sc.pt, np = sc.pages.length, srcs = [];
  sc.pages.forEach(ops => ops.forEach(o => { if (o.k === "img" && !srcs.includes(o.src)) srcs.push(o.src); }));
  const imgs = await Promise.all(srcs.map(imgGray));
  const font = o => sc.csm ? (o.b ? "F4" : o.i ? "F5" : "F3") : (o.b ? "F2" : "F1");
  const streams = sc.pages.map(ops => {
    let c = "0 g\n";
    ops.forEach(o => {
      if (o.k === "rect") c += `${rgb(o.c)} rg ${f2(o.x * PT)} ${f2(PH - (o.y + o.h) * PT)} ${f2(o.w * PT)} ${f2(o.h * PT)} re f\n`;
      else if (o.k === "dots") { for (let x = 0; x < o.w; x += 12) c += `${f2((o.x + x) * PT)} ${f2(PH - (o.y + 5) * PT)} ${f2(5 * PT)} ${f2(5 * PT)} re f\n`; }
      else if (o.k === "text") c += `${rgb(o.c)} rg BT /${font(o)} ${f2(o.fs * PT)} Tf ${f2(o.x * PT)} ${f2(PH - o.y * PT)} Td (${winAnsi(o.t)}) Tj${o.tail ? ` /F2 ${f2(o.fs * PT)} Tf (${winAnsi(o.tail)}) Tj` : ""} ET\n`;
      else if (o.k === "tick") { const p = (a, b) => `${f2((o.x + a * o.w) * PT)} ${f2(PH - (o.y + b * o.w) * PT)}`; c += `0 G ${f2(o.w * 0.11 * PT)} w 1 J 1 j ${p(.15, .55)} m ${p(.38, .82)} l ${p(.85, .15)} l S\n`; }
      else if (o.k === "img") c += `q ${f2(o.w * PT)} 0 0 ${f2(o.h * PT)} ${f2(o.x * PT)} ${f2(PH - (o.y + o.h) * PT)} cm /Im${srcs.indexOf(o.src) + 1} Do Q\n`;
    });
    return new TextEncoder().encode(c);
  });
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const push = b => { const u = typeof b === "string" ? enc.encode(b) : b; parts.push(u); len += u.length; };
  const obj = (i, body, stream) => { offs[i] = len; push(`${i} 0 obj\n${body}`); if (stream) { push("\nstream\n"); push(stream); push("\nendstream"); } push("\nendobj\n"); };
  /* objects: 1 catalog, 2 pages, 3..2+np pages, then 5 fonts, then np content streams, then images */
  const fBase = 3 + np, cBase = fBase + 5, iBase = cBase + np;
  const xo = srcs.length ? ` /XObject << ${srcs.map((_, i) => `/Im${i + 1} ${iBase + i} 0 R`).join(" ")} >>` : "";
  push("%PDF-1.4\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, `<< /Type /Pages /Kids [${sc.pages.map((_, i) => `${3 + i} 0 R`).join(" ")}] /Count ${np} >>`);
  sc.pages.forEach((_, i) => obj(3 + i, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.276 841.89] /Resources << /Font << ${[1, 2, 3, 4, 5].map(k => `/F${k} ${fBase + k - 1} 0 R`).join(" ")} >>${xo} >> /Contents ${cBase + i} 0 R >>`));
  ["Times-Roman", "Times-Bold", "Helvetica", "Helvetica-Bold", "Helvetica-Oblique"].forEach((n, k) => obj(fBase + k, `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`));
  streams.forEach((cb, i) => obj(cBase + i, `<< /Length ${cb.length} >>`, cb));
  imgs.forEach((im, i) => obj(iBase + i, `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Interpolate true /Length ${im.data.length} >>`, im.data));
  const nObj = iBase + imgs.length - 1, xr = len;
  let x = `xref\n0 ${nObj + 1}\n0000000000 65535 f \n`; for (let i = 1; i <= nObj; i++) x += String(offs[i]).padStart(10, "0") + " 00000 n \n";
  push(x + `trailer\n<< /Size ${nObj + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
  const out = new Uint8Array(len); let p = 0; parts.forEach(b => { out.set(b, p); p += b.length; });
  return new Blob([out], { type: "application/pdf" });
}
const docName = () => S.tpl === "csm" ? "Bill of Purchase" : "Bill of Sale";
const pdfName = () => docName() + " - " + (S.name || "draft").replace(/[^\w .-]+/g, "").trim() + ".pdf";
function download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 4000); }
/* mode: "save" = download the PDF; "share" = system share sheet; "wa" = share sheet (pick WhatsApp), or download + open WhatsApp where files cannot be shared */
async function outPDF(mode) {
  try {
    note("Making PDF…"); const blob = await buildPDF(S), name = pdfName(), file = new File([blob], name, { type: "application/pdf" });
    upsert(); // finished: keep it in the list (and Google Drive) to open again later
    if (mode !== "save" && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: docName() }); note("Shared. Saved in your list."); return; }
    download(blob, name);
    if (mode === "wa") { window.open("https://wa.me/?text=" + encodeURIComponent(docName() + (S.name ? " - " + S.name : "")), "_blank", "noopener"); note("PDF saved. Saved in your list. WhatsApp opened: attach the PDF from your downloads."); }
    else note("PDF saved. Saved in your list.");
  } catch (e) { if (e && e.name === "AbortError") note(""); else note("PDF failed: " + (e && e.message || e)); }
}


/* ---------- preview ---------- */
function fit() {
  const st = $("stage"), mobile = innerWidth <= 820, avail = st.clientWidth - (mobile ? 20 : 36), W = 793.7, H = 1122.5 * (S.tpl === "csm" ? 2 : 1) + (S.tpl === "csm" ? GAP : 0);
  const k = Math.min(1, avail / W), wrap = $("paperWrap"), host = $("sheetHost");
  wrap.style.width = W * k + "px"; wrap.style.height = H * k + "px"; host.style.height = H + "px";
  host.style.transform = `scale(${k})`; host.style.transformOrigin = "top left";
}
function render() {
  $("sheetHost").innerHTML = sheet(S);
  fit();
}

/* ---------- form ---------- */
function vehForm() {
  const box = $("vehicles"); box.innerHTML = "";
  for (let k = 0; k < (S.tpl === "csm" ? 1 : S.n); k++) {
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
  S.c = Object.assign(csmDefaults(), S.c || {}); S.tpl = S.tpl || "pcm";
  document.querySelectorAll("#tplSeg button").forEach(b => b.classList.toggle("on", b.dataset.t === S.tpl));
  document.body.classList.toggle("is-csm", S.tpl === "csm");
  document.querySelectorAll("[data-c]").forEach(i => { i.value = S.c[i.dataset.c] || ""; });
  document.querySelectorAll("[data-ct]").forEach(i => { i.checked = !!S.c.ind[+i.dataset.ct]; });
  document.querySelectorAll("#seg button").forEach(b => b.classList.toggle("on", +b.dataset.n === S.n));
  vehForm();
}
/* every change is kept straight away in the list (once something is typed), so nothing is lost */
function changed() { S.upd = Date.now(); upsert(); render(); }
$("seg").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; S.n = +b.dataset.n; fillForm(); changed(); });
$("tplSeg").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; S.tpl = b.dataset.t; fillForm(); changed(); });
document.querySelectorAll("[data-c]").forEach(i => i.addEventListener("input", () => { S.c[i.dataset.c] = i.value; changed(); }));
document.querySelectorAll("[data-ct]").forEach(i => i.addEventListener("change", () => { S.c.ind[+i.dataset.ct] = i.checked ? 1 : 0; changed(); }));
$("f_date").addEventListener("input", e => { S.date = e.target.value; S.dateEdited = true; changed(); });
$("f_name").addEventListener("input", e => { S.name = e.target.value; changed(); });
$("f_ic").addEventListener("input", e => { S.ic = e.target.value; changed(); });
$("f_addr").addEventListener("input", e => { S.addr = e.target.value; changed(); });
$("f_chop").addEventListener("change", e => { S.chop = e.target.checked; changed(); });
$("vehicles").addEventListener("input", e => { const i = e.target; if (i.dataset.f) { S.v[+i.dataset.k][i.dataset.f] = i.value; changed(); } });
$("pdfBtn").addEventListener("click", () => outPDF("save"));
$("shareBtn").addEventListener("click", () => outPDF("share"));
addEventListener("resize", fit);

/* ---------- records + Google sync ---------- */
let recs = []; try { recs = JSON.parse(localStorage.getItem(RECS)) || []; } catch (e) { recs = []; }
const keepRecs = () => { try { localStorage.setItem(RECS, JSON.stringify(recs)); } catch (e) { /* full */ } };
const hasContent = s => !!(s.name || s.ic || s.addr || s.v.some(v => v.reg || v.model || v.price));
function upsert() {
  if (!hasContent(S)) return false;
  const copy = JSON.parse(JSON.stringify(S)); copy.upd = S.upd = Date.now();
  const i = recs.findIndex(r => r.id === S.id), r = { id: S.id, upd: copy.upd, del: false, d: copy };
  if (i >= 0) recs[i] = r; else recs.unshift(r);
  keepRecs(); syncSoon(); return true;
}
let toastT = 0;
function note(t) { const el = $("toast"); clearTimeout(toastT); if (!t) { el.hidden = true; return; } el.textContent = t; el.hidden = false; toastT = setTimeout(() => { el.hidden = true; }, 3500); }
const num = s => { const n = parseFloat(String(s || "").replace(/[^0-9.]/g, "")); return isFinite(n) ? n : 0; };

/* ---------- screens: list (like VSO Order) and edit ---------- */
function showList() {
  $("listView").hidden = false; $("editView").hidden = true; $("editBar").hidden = true; $("backBtn").hidden = true;
  $("title").textContent = "Bill Of Sale (Dummy)";
  renderList(); scrollTo(0, 0);
}
function showEdit() {
  fillForm(); $("listView").hidden = true; $("editView").hidden = false; $("editBar").hidden = false; $("backBtn").hidden = false;
  $("title").textContent = S.name || "New bill of sale";
  if (location.hash !== "#edit") location.hash = "edit";
  render(); requestAnimationFrame(fit); scrollTo(0, 0);
}
function openRec(id) { const r = recs.find(x => x.id === id && !x.del); if (!r) return; S = JSON.parse(JSON.stringify(r.d)); if (!S.dateEdited) S.date = todayDMY(); showEdit(); }
function newRec() { S = fresh(); showEdit(); }
function renderList() {
  const q = $("search").value.trim().toLowerCase(), box = $("orderList"); box.innerHTML = "";
  const live = recs.filter(r => !r.del).sort((a, b) => b.upd - a.upd);
  const shown = !q ? live : live.filter(r => { const d = r.d; return [d.name, d.ic, ...(d.v || []).map(v => [v.reg, v.model].join(" "))].join(" ").toLowerCase().includes(q); });
  $("emptyMsg").hidden = live.length > 0;
  if (Drive_on() && !Drive.connected()) {
    const rb = document.createElement("button"); rb.type = "button"; rb.className = "banner"; rb.textContent = "☁ Reconnect Google Drive to sync";
    rb.addEventListener("click", () => syncNow(true)); box.append(rb);
  }
  shown.forEach(r => {
    const d = r.d, vs = (d.v || []).slice(0, d.tpl === "csm" ? 1 : (d.n || 1)), total = vs.reduce((a, v) => a + num(v.price), 0);
    const meta = [d.tpl === "csm" ? "Carsome" : "", vs.map(v => v.reg).filter(Boolean).join(" · "), vs.map(v => v.model).filter(Boolean)[0], d.date].filter(Boolean).join(" | ");
    const card = document.createElement("div"); card.className = "order";
    card.innerHTML = `<div class="info"><div class="name">${esc(up(d.name) || "(no name yet)")}</div><div class="meta">${esc(meta || "Draft")}</div>` +
      `${total ? `<div class="amt">Total: ${esc(money(String(total)))}</div>` : ""}</div>` +
      `<div class="acts"><button class="small" data-copy type="button">Copy</button><button class="small danger" data-del type="button">Delete</button></div>`;
    card.querySelector(".info").addEventListener("click", () => openRec(r.id));
    card.querySelector("[data-copy]").addEventListener("click", () => {
      const c = JSON.parse(JSON.stringify(r.d)); c.id = uid(); c.date = todayDMY(); c.dateEdited = false; c.upd = Date.now();
      recs.unshift({ id: c.id, upd: c.upd, del: false, d: c }); keepRecs(); renderList(); syncSoon(); note("Copied");
    });
    card.querySelector("[data-del]").addEventListener("click", () => {
      if (!confirm("Delete the bill of sale for " + (d.name || "this customer") + "? This cannot be undone.")) return;
      r.del = true; r.upd = Date.now(); r.d = { id: r.id }; keepRecs(); renderList(); syncSoon();
    });
    box.append(card);
  });
}
$("search").addEventListener("input", renderList);
$("newBtn").addEventListener("click", newRec);
$("backBtn").addEventListener("click", () => { if (location.hash === "#edit") history.back(); else { upsert(); showList(); } });
$("saveBtn").addEventListener("click", () => { upsert(); note(hasContent(S) ? "Saved" : "Nothing to save yet"); if (location.hash === "#edit") history.back(); else showList(); });
addEventListener("hashchange", () => { if (location.hash !== "#edit" && !$("editView").hidden) { upsert(); showList(); } });

const Drive_on = () => !!window.Drive && localStorage.getItem(SYNCON) === "1";
let syncing = false, timer = 0;
function setState(st, tip) { $("syncBtn").className = "iconbtn cloudbtn " + st; $("syncBtn").title = tip || ""; }
function merge(remote) {
  const map = new Map(recs.map(r => [r.id, r]));
  (remote || []).forEach(r => { const m = map.get(r.id); if (!m || (r.upd || 0) > (m.upd || 0)) map.set(r.id, r); });
  recs = [...map.values()]; keepRecs(); if (!$("listView").hidden) renderList();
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
    .then(() => { localStorage.setItem(SYNCON, "1"); setState("on", localStorage.getItem(SYNCMAIL) || "Synced"); note("Synced with Google Drive"); })
    .catch(e => { setState("err", "Sync failed"); note(String(e && e.message === "AUTH_EXPIRED" ? "Reconnect Google Drive" : e && e.message || e)); })
    .finally(() => { syncing = false; });
}
function syncSoon() { if (!Drive_on() || !Drive.connected()) return; clearTimeout(timer); timer = setTimeout(() => syncNow(false), 1200); }
$("syncBtn").addEventListener("click", () => syncNow(true));

/* ---------- start ---------- */
if (location.hash === "#edit") history.replaceState(null, "", location.pathname + location.search);
setState("off", "Google Drive sync");
showList();
if (document.fonts) { document.fonts.load("40px Tinos").catch(() => {}); document.fonts.load("bold 40px Tinos").catch(() => {}); document.fonts.ready.then(() => { if (!$("editView").hidden) render(); }); }
if (Drive_on()) { setState("busy", "Google…"); if (window.Drive.connected()) syncNow(false); else { setState("off", "Reconnect Google Drive"); renderList(); } }
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
