/* Upload the customer's JPJ vehicle ownership certificate (VOC, "Sijil Pemilikan Kenderaan") as a photo, screenshot or PDF.
   It is read on this device with OCR (Tesseract.js, loaded on first use) and the fields are filled in: name, I/C, address,
   registration, model, engine, chassis, year. The picture never leaves the phone. The price is always typed by hand.
   OCR can misread a letter or digit, especially on a photocopy, so the picture is shown next to the form to check against. */
"use strict";
const CDN = { tess: "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js", pdf: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js", pdfw: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js" };
const scripts = {};
function loadScript(url) {
  return scripts[url] || (scripts[url] = new Promise((res, rej) => { const s = document.createElement("script"); s.src = url; s.onload = res; s.onerror = () => { delete scripts[url]; rej(new Error("Could not load the reader. Check the internet connection and try again.")); }; document.head.append(s); }));
}
const say = t => { $("ocrMsg").textContent = t; };

/* ---------- image helpers ---------- */
function canvasOf(src, w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(src, 0, 0, w, h); return c; }
function toLong(cv, long) { const k = long / Math.max(cv.width, cv.height); return canvasOf(cv, Math.round(cv.width * k), Math.round(cv.height * k)); }
function rotate(cv, deg) {
  if (!deg) return cv;
  const c = document.createElement("canvas"), sw = deg === 180;
  c.width = sw ? cv.width : cv.height; c.height = sw ? cv.height : cv.width;
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.translate(c.width / 2, c.height / 2); g.rotate(deg * Math.PI / 180); g.drawImage(cv, -cv.width / 2, -cv.height / 2); return c;
}
/* grey + local threshold: removes the watermark and paper noise of a photocopy so the text stands out */
function binarize(cv) {
  const w = cv.width, h = cv.height, g = cv.getContext("2d"), im = g.getImageData(0, 0, w, h), d = im.data, grey = new Float32Array(w * h);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) grey[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  const W = w + 1, I = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += grey[y * w + x]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + row; } }
  const r = Math.max(12, Math.round(w / 90)), out = document.createElement("canvas"); out.width = w; out.height = h;
  const o = out.getContext("2d"), oi = o.createImageData(w, h), od = oi.data;
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), n = (x1 - x0) * (y1 - y0);
      const m = (I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / n, v = grey[y * w + x] < m * 0.86 ? 0 : 255, q = (y * w + x) * 4;
      od[q] = od[q + 1] = od[q + 2] = v; od[q + 3] = 255;
    }
  }
  o.putImageData(oi, 0, 0); return out;
}
/* a phone photo can be 12 MP+: shrink it first (phones run out of memory), and fall back to a plain <img> where the browser lacks createImageBitmap options */
async function imageCanvas(file) {
  let src, w, h;
  try { src = await createImageBitmap(file, { imageOrientation: "from-image" }); w = src.width; h = src.height; }
  catch (e) {
    const url = URL.createObjectURL(file);
    try { src = new Image(); src.src = url; await src.decode(); w = src.naturalWidth; h = src.naturalHeight; }
    catch (e2) { throw new Error("That file is not a picture this phone can open. Try a JPG or PNG screenshot, or a PDF."); }
    finally { URL.revokeObjectURL(url); }
  }
  const k = Math.min(1, 3200 / Math.max(w, h));
  return canvasOf(src, Math.round(w * k), Math.round(h * k));
}
async function pdfCanvases(file) {
  await loadScript(CDN.pdf);
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob(["importScripts('" + CDN.pdfw + "');"], { type: "text/javascript" }));
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise, out = [];
  for (let i = 1; i <= Math.min(pdf.numPages, 3); i++) {
    const pg = await pdf.getPage(i), vp0 = pg.getViewport({ scale: 1 }), k = 2000 / Math.max(vp0.width, vp0.height), vp = pg.getViewport({ scale: k });
    const c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: g, viewport: vp }).promise; out.push(c);
  }
  return out;
}

/* ---------- OCR (the page may be sideways: try 0, 90, 270, 180 degrees until the certificate headings are found) ---------- */
let worker = null;
async function getWorker() {
  if (worker) return worker;
  await loadScript(CDN.tess);
  worker = await Tesseract.createWorker("eng");
  await worker.setParameters({ tessedit_pageseg_mode: "6", preserve_interword_spaces: "1" });
  return worker;
}
const KEYS = [/SIJIL/i, /PEMILIKAN|KENDERAAN/i, /PENDAFTAR/i, /ALAMAT/i, /PEMUNYA|BERDAFTAR/i, /CHASIS|ENJIN/i, /MODEL/i];
const score = t => KEYS.reduce((a, re) => a + (re.test(t) ? 1 : 0), 0);
async function orient(cv) {
  const w = await getWorker(); let best = { deg: 0, sc: -1 };
  for (const deg of [0, 90, 270, 180]) {
    const sc = score((await w.recognize(toLong(rotate(cv, deg), 1100))).data.text);
    if (sc > best.sc) best = { deg, sc };
    if (sc >= 4) break;
  }
  return best.deg;
}
/* one row per text line, with how sure the reader was about that line */
const clean = s => s.replace(/[|_]/g, " ").replace(/\s+/g, " ").trim();
const ocr = async cv => (await (await getWorker()).recognize(cv, {}, { text: true, blocks: true })).data.lines.map(l => ({ t: clean(l.text), c: l.confidence })).filter(r => r.t);

/* ---------- parse the certificate text ---------- */
/* drop OCR junk at the end of a value: symbol-only bits and stray lowercase letters (real values are in capitals) */
const tidy = s => { const t = s.trim().split(/\s+/); while (t.length && (!/[A-Za-z0-9]/.test(t[t.length - 1]) || /[a-z]/.test(t[t.length - 1]))) t.pop(); return t.join(" "); };
/* an address line after the first: drop junk bits at the start (not NO, KG, LOT...) and, on the postcode line, anything after the town/state */
const ABBR = /^(NO|KG|JLN|LT|PT|KM|TK|BT|SG|LOR|TMN|BLK|BK|LRG|PO)\b/i;
function addrLine(l) {
  const t = tidy(l.replace(/^[:;©¢.\s]+/, "")).split(/\s+/);
  while (t.length > 1 && !(/\d/.test(t[0]) || /^[A-Za-z]{3,}$/.test(t[0]) || ABBR.test(t[0]))) t.shift();
  if (/^\d{5}$/.test(t[0])) { let k = t.length; while (k > 1 && !/^[A-Za-z]{3,}$/.test(t[k - 1])) k--; t.length = k; }
  return t.join(" ");
}
const SEP = "[:;©¢.!=~\\-]*";
const afterLabel = (s, label) => s.replace(new RegExp("^.*?" + label + "\\s*" + SEP + "\\s*", "i"), "");
const DIG = { I: 1, l: 1, "|": 1, "]": 1, "!": 1, O: 0, o: 0, S: 5, B: 8, Z: 2 };
function fixReg(v) {
  const t = v.replace(/[^A-Za-z0-9|\]!]/g, "").toUpperCase();
  const m = t.match(/^([A-Z]{1,3})([0-9OIlS|\]!]{1,4})([A-Z]?)$/) || t.match(/^([A-Z]{1,3})(\d{1,4})([A-Z]?)$/);
  if (!m) return t;
  return [m[1], m[2].replace(/[OIlS|\]!]/g, c => DIG[c]), m[3]].filter(Boolean).join(" ");
}
const vinFix = v => v.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/I/g, "1").replace(/[OQ]/g, "0");   /* a VIN never has I, O or Q */
function parseVOC(rows) {
  const lines = rows.map(r => r.t), o = {}, cf = {}, conf = (...ix) => Math.min(...ix.map(i => rows[i].c));
  const find = (re, skip) => { for (let i = 0; i < lines.length; i++) { if (skip && skip.test(lines[i])) continue; const m = lines[i].match(re); if (m) return { i, m, v: (m[m.length - 1] || "").trim() }; } return null; };
  const STOP = /Chasis|Enjin|Buatan|Keupayaan|Bahan\s*Bakar|[A-Z0-9]{10,}\s*\/\s*[A-Z0-9]{4,}/i;
  const set = (f, v, ...ix) => { if (v) { o[f] = v; cf[f] = conf(...ix); } };
  /* registration number */
  let r = find(/Pendaftaran\s*[:;©¢.!\-]*\s*([A-Z]{1,3}\s?[0-9OIlS|\]!]{2,4}\s?[A-Z]?)(?![A-Za-z0-9])/, /Tarikh|Syarat/i);
  if (r) set("reg", fixReg(r.m[1]), r.i);
  /* I/C */
  const icAt = find(/\bID\b[^0-9]*\d{12}/i) || find(/\d{12}/);
  if (icAt) { const d = lines[icAt.i].match(/\d{12}/)[0]; set("ic", d.slice(0, 6) + "-" + d.slice(6), icAt.i); }
  /* name and address */
  const nameAt = find(/(?:Pemunya|Berdaftar)/i, /kenderaan|pengarah/i), addrAt = find(/\bAlamat\b/i);
  if (nameAt) {
    const ix = [nameAt.i], nm = [tidy(afterLabel(lines[nameAt.i], "Berdaftar"))];
    for (let i = nameAt.i + 1; i < lines.length && (!addrAt || i < addrAt.i); i++) {   /* a long name can wrap: take only clean capital-letter lines */
      const t = lines[i].replace(/^[:;©¢.\s]+/, ""); if (/^([A-Z@'.\/-]{2,}\s?)+$/.test(t)) { nm.push(t); ix.push(i); }
    }
    set("name", nm.join(" ").replace(/[^A-Za-z@'.\/ -]/g, "").replace(/\s+/g, " ").trim().toUpperCase(), ...ix);
  }
  if (addrAt) {
    const ix = [addrAt.i], ad = [tidy(afterLabel(lines[addrAt.i], "Alamat"))];
    for (let i = addrAt.i + 1; i < lines.length && i < addrAt.i + 8; i++) { if (STOP.test(lines[i]) || /^MALAYSIA\b/i.test(lines[i])) break; ad.push(addrLine(lines[i])); ix.push(i); }
    set("addr", ad.map(l => l.replace(/\bNO[:;.]\s*(\d)/i, "NO $1").replace(/\s{2,}/g, " ").trim()).filter(l => l.length > 1 && !/^MALAYSIA$/i.test(l)).join("\n").toUpperCase(), ...ix);
  }
  /* chassis / engine */
  const ceAt = lines.findIndex(l => /([A-Za-z0-9]{12,20})\s*\/\s*([A-Za-z0-9-]{4,16})/.test(l.replace(/[:;©¢]/g, " ")));
  if (ceAt >= 0) { const m = lines[ceAt].replace(/[:;©¢]/g, " ").match(/([A-Za-z0-9]{12,20})\s*\/\s*([A-Za-z0-9-]{4,16})/); set("chassis", vinFix(m[1]), ceAt); set("engine", m[2].toUpperCase().replace(/[^A-Z0-9-]/g, ""), ceAt); }
  /* make / model */
  r = find(/Nama\s*Model\s*[:;©¢.]*\s*(.*)$/i);
  if (r && r.v) {
    const t = tidy(r.v).replace(/\s+~\s*$/, ""), m = t.match(/^(.*?)\s*\/\s*(.*)$/);
    let brand = m ? m[1].trim() : "", model = m ? m[2].trim() : t;
    if (brand && model.toUpperCase().startsWith(brand.toUpperCase())) brand = "";
    set("model", (brand + " " + model).replace(/\s+/g, " ").trim().toUpperCase(), r.i);
  }
  /* year of make */
  r = find(/(?:Tahun\s*Dibuat|Jenis\s*Badan)[^0-9]*((?:19|20)\d\d)/i) || find(/(?:MOTOKAR|MOTOSIKAL|MOTOSIKA\w*)\s*\/\s*((?:19|20)\d\d)/i);
  if (r) set("year", r.m[1], r.i);
  o.c = cf; return o;
}
const CHECK = {
  reg: v => /^[A-Z]{1,3} \d{1,4}( [A-Z])?$/.test(v || ""), ic: v => /^\d{6}-\d{6}$/.test(v || ""), name: v => (v || "").length >= 5, addr: v => (v || "").length >= 8,
  chassis: v => /^[A-HJ-NPR-Z0-9]{17}$/.test(v || ""), engine: v => (v || "").length >= 5, model: v => (v || "").length >= 5, year: v => /^(19|20)\d\d$/.test(v || "")
};
const FIELDS = Object.keys(CHECK);   /* reg, ic, name, addr, chassis, engine, model, year */
const good = o => FIELDS.filter(f => CHECK[f](o[f])).length;
/* per field: the reading that looks valid wins; if both do, the one the reader was surer about */
function mergeBest(a, b) {
  const o = {}, ok = (x, f) => CHECK[f](x[f]);
  FIELDS.forEach(f => { o[f] = ok(a, f) && ok(b, f) ? ((b.c[f] || 0) > (a.c[f] || 0) ? b[f] : a[f]) : ok(a, f) ? a[f] : ok(b, f) ? b[f] : (a[f] || b[f] || ""); });
  return o;
}
const LABEL = { reg: "registration no", ic: "I/C", name: "name", addr: "address", chassis: "chassis no", engine: "engine no", model: "model", year: "year" };

/* ---------- read one certificate: plain pass first, then a cleaned-up pass only if something looks wrong ---------- */
async function readCert(cv, name) {
  say("Reading " + name + "… the first time it downloads the reader, please wait.");
  const deg = await orient(cv), up = toLong(rotate(cv, deg), 2000);
  let o = parseVOC(await ocr(up)), scan = false;
  if (good(o) < FIELDS.length || FIELDS.some(f => (o.c[f] || 0) < 70)) {
    say("Reading it a second way to be sure…"); scan = true;
    o = mergeBest(o, parseVOC(await ocr(binarize(up))));
  }
  return { o, up, scan };
}

/* ---------- put the result into the form ---------- */
function showThumb(up) {
  const t = $("ocrThumb"), c = toLong(up, 900); t.src = c.toDataURL("image/jpeg", 0.8); t.hidden = false;
}
function applyVOC(o) {
  const vehEmpty = v => !(v.reg || v.model || v.engine || v.chassis || v.year);
  const k = S.v.slice(0, 3).findIndex(vehEmpty); if (k < 0) return false;
  if (k >= S.n) S.n = k + 1;
  ["reg", "model", "engine", "chassis", "year"].forEach(f => { if (o[f]) S.v[k][f] = o[f]; });
  if (!S.name && o.name) S.name = o.name;
  if (!S.ic && o.ic) S.ic = o.ic;
  if (!S.addr && o.addr) S.addr = o.addr;
  fillForm(); changed(); return true;
}
async function handleFiles(files) {
  const list = [...files]; if (!list.length) return;
  $("uploadBtn").disabled = true; let done = 0, bad = [], rough = false;
  try {
    for (const f of list) {
      say("Opening " + f.name + "…");
      const cvs = /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name) ? await pdfCanvases(f) : [await imageCanvas(f)];
      for (const cv of cvs) {
        const { o, up, scan } = await readCert(cv, f.name);
        if (!(o.reg || o.chassis || o.name)) continue;
        if (!applyVOC(o)) { say("All 3 descriptions are already filled."); return; }
        showThumb(up); done++; if (scan) rough = true; bad.push(...FIELDS.filter(x => !CHECK[x](o[x])).map(x => LABEL[x]));
      }
    }
    say(done ? "Filled from " + done + " certificate" + (done > 1 ? "s" : "") + ". " + (bad.length ? "Not found or unsure: " + [...new Set(bad)].join(", ") + ". " : "") +
      (rough ? "Some of it was hard to read, so check every field against the picture. " : "Check the engine no and chassis no against the picture, they are the easiest to misread. ") + "Then type the Final Purchase Price." : "Could not read a vehicle ownership certificate from that file. Try a clearer, straight photo.");
  } catch (e) { say("Could not read the file: " + (e && e.message || e)); }
  finally { $("uploadBtn").disabled = false; }
}
$("uploadBtn").addEventListener("click", () => $("docFile").click());
$("docFile").addEventListener("change", e => { const f = e.target.files; handleFiles(f).finally(() => { e.target.value = ""; }); });
$("ocrThumb").addEventListener("click", e => e.currentTarget.classList.toggle("big"));
