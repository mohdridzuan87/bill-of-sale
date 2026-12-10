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
  const k = Math.min(1, 3600 / Math.max(w, h));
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
const ocr = async cv => (await (await getWorker()).recognize(cv, {}, { text: true, blocks: true })).data.lines.map(l => ({ t: clean(l.text), c: l.confidence, bb: l.bbox, words: (l.words || []).filter(x => x.text.trim()).map(x => ({ t: x.text, c: x.confidence, bb: x.bbox })) })).filter(r => r.t);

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
const SEP = "[:;©¢.!=~\\-\\\\]*";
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
  const nameAt = find(/Pemuny|Ber[a-z]{3,6}ar\b/i, /kenderaan|pengarah/i), addrAt = find(/\bAl[a-z]{2,4}t\b/i);   /* labels may be misread: Alsmet, Pemunys... */
  if (nameAt) {
    const ix = [nameAt.i], nm = [tidy(afterLabel(lines[nameAt.i], "Ber[a-z]{3,6}ar"))];
    for (let i = nameAt.i + 1; addrAt && i < addrAt.i && nm.length < 2; i++) {   /* a long name can wrap: take only clean capital-letter lines */
      const t = lines[i].replace(/^[:;©¢.\s]+/, ""); if (/^([A-Z@'.\/-]{2,}\s?)+$/.test(t)) { nm.push(t); ix.push(i); }
    }
    set("name", nm.join(" ").replace(/[1!]/g, "I").replace(/0/g, "O").replace(/[^A-Za-z@'.\/ -]/g, "").replace(/\s+/g, " ").trim().toUpperCase(), ...ix);
  }
  if (addrAt) {
    const ix = [addrAt.i], ad = [tidy(afterLabel(lines[addrAt.i], "Al[a-z]{2,4}t"))];
    for (let i = addrAt.i + 1; i < lines.length && i < addrAt.i + 8; i++) { if (STOP.test(lines[i]) || /^MALAYSIA\b/i.test(lines[i])) break; ad.push(addrLine(lines[i])); ix.push(i); }
    set("addr", ad.map(l => l.replace(/\bNO[:;.]\s*(\d)/i, "NO $1").replace(/\s{2,}/g, " ").trim()).filter(l => l.length > 1 && !/^MALAYSIA$/i.test(l)).join("\n").toUpperCase(), ...ix);
  }
  /* chassis / engine */
  const ceAt = lines.findIndex(l => /([A-Za-z0-9]{12,20})\s*\/\s*([A-Za-z0-9-]{4,16})/.test(l.replace(/[:;©¢]/g, " ")));
  if (ceAt >= 0) { const m = lines[ceAt].replace(/[:;©¢]/g, " ").match(/([A-Za-z0-9]{12,20})\s*\/\s*([A-Za-z0-9-]{4,16})/); set("chassis", vinFix(m[1]), ceAt); set("engine", m[2].toUpperCase().replace(/[^A-Z0-9-]/g, ""), ceAt); }
  /* make / model */
  r = find(/N[ae]m[ae]\s*Mod[ae][l!1I|]\s*[:;©¢.]*\s*(.*)$/i);
  if (r && r.v) {
    const t = tidy(r.v).replace(/\s+~\s*$/, ""), m = t.match(/^(.*?)\s*\/\s*(.*)$/);
    let brand = m ? m[1].trim() : "", model = m ? m[2].trim() : t;
    if (brand && model.toUpperCase().startsWith(brand.toUpperCase())) brand = "";
    set("model", (brand + " " + model).replace(/\s*[™®©].*$/, "").replace(/\s+/g, " ").trim().toUpperCase().replace(/\b(\d) (\d)\b/g, "$1.$2").replace(/^[^A-Z0-9]+/, "").replace(/[^A-Z0-9)]+$/, "").replace(/\b(\w+) \1\b/g, "$1"), r.i);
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

/* ---------- scan: find the certificate in the picture, straighten it, zoom to the text, then read ---------- */
const BODY = /Pendaftaran|Alamat|Chasis|Enjin|Model|Bahan|Status\s*Asal|Kelas|Jenis|Syarat|Pemunya|Berdaftar|No\.?\s*ID/i;
const median = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
/* tilt of the text lines in degrees (positive = going down to the right), from the word positions of every long line */
function skewDeg(rows) {
  const a = [];
  rows.forEach(r => {
    if (r.words.length < 5) return;
    const p = r.words.map(w => [(w.bb.x0 + w.bb.x1) / 2, (w.bb.y0 + w.bb.y1) / 2]), n = p.length, mx = p.reduce((t, q) => t + q[0], 0) / n, my = p.reduce((t, q) => t + q[1], 0) / n;
    let sxx = 0, sxy = 0; p.forEach(q => { sxx += (q[0] - mx) ** 2; sxy += (q[0] - mx) * (q[1] - my); });
    if (sxx > 0) a.push(Math.atan(sxy / sxx) * 180 / Math.PI);
  });
  return a.length >= 3 ? median(a) : 0;
}
/* stretch the contrast so faint or washed-out text becomes dark on white */
function enhance(cv) {
  const g = cv.getContext("2d"), im = g.getImageData(0, 0, cv.width, cv.height), d = im.data, hist = new Uint32Array(256), n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) { const y = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0; d[i] = y; hist[y]++; }
  let lo = 0, hi = 255, c = 0; while (lo < 254 && (c += hist[lo]) < n * 0.02) lo++; c = 0; while (hi > lo + 1 && (c += hist[hi]) < n * 0.25) hi--;
  const out = document.createElement("canvas"); out.width = cv.width; out.height = cv.height;
  const o = out.getContext("2d"), oi = o.createImageData(cv.width, cv.height), od = oi.data, span = Math.max(40, hi - lo);
  for (let i = 0; i < d.length; i += 4) { const v = Math.max(0, Math.min(255, (d[i] - lo) * 255 / span)); od[i] = od[i + 1] = od[i + 2] = v; od[i + 3] = 255; }
  o.putImageData(oi, 0, 0); return out;
}
/* crop to the block of labels and values, straighten it and scale it so the letters are the size the reader likes best */
function zoomTo(hi, up, rows1, deg) {
  const key = rows1.filter(r => BODY.test(r.t) && r.words.length >= 2);
  if (key.length < 3) return { cv: up, zoomed: false };
  const s = hi.width / up.width, a = -deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), cx = up.width / 2, cy = up.height / 2;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  key.forEach(r => r.words.forEach(w => [[w.bb.x0, w.bb.y0], [w.bb.x1, w.bb.y0], [w.bb.x0, w.bb.y1], [w.bb.x1, w.bb.y1]].forEach(([x, y]) => {
    const X = cx + (x - cx) * cs - (y - cy) * sn, Y = cy + (x - cx) * sn + (y - cy) * cs; x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y);
  })));
  const px = Math.max(16, (x1 - x0) * 0.04), py = Math.max(16, (y1 - y0) * 0.05);
  x0 = Math.max(0, x0 - px); y0 = Math.max(0, y0 - py); x1 = Math.min(up.width, x1 + px); y1 = Math.min(up.height, y1 + py);
  const tn = Math.abs(Math.tan(deg * Math.PI / 180)), wordH = median(key.flatMap(r => r.words.map(w => Math.max(6, (w.bb.y1 - w.bb.y0) - (w.bb.x1 - w.bb.x0) * tn)))) * s, k = Math.max(0.5, Math.min(3, 28 / Math.max(6, wordH))), long = Math.max(x1 - x0, y1 - y0) * s;
  const kk = Math.min(k, 3600 / long), c = document.createElement("canvas"); c.width = Math.round((x1 - x0) * s * kk); c.height = Math.round((y1 - y0) * s * kk);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high";
  g.scale(kk, kk); g.translate(-x0 * s, -y0 * s); g.translate(cx * s, cy * s); g.rotate(a); g.translate(-cx * s, -cy * s); g.drawImage(hi, 0, 0);
  return { cv: c, zoomed: true };
}
/* chassis and engine are the easiest to misread: read that line again, zoomed in, letters and digits only, and let the readings vote */
const CE = /([A-Za-z0-9]{12,20})\s*\/\s*([A-Za-z0-9-]{4,16})/;
async function ceReads(cv, rows) {
  const out = [], r = rows.find(x => CE.test(x.t.replace(/[:;©¢]/g, " "))); if (!r) return out;
  const ws = r.words, i0 = ws.findIndex(w => w.t.replace(/[^A-Za-z0-9]/g, "").length >= 10); if (i0 < 0) return out;
  const x0 = Math.max(0, ws[i0].bb.x0 - 24), x1 = Math.min(cv.width, ws[ws.length - 1].bb.x1 + 24), y0 = Math.max(0, r.bb.y0 - 14), y1 = Math.min(cv.height, r.bb.y1 + 14), w = await getWorker();
  await w.setParameters({ tessedit_pageseg_mode: "7", tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/-" });
  try {
    for (const h of [85, 100, 120]) {
      const k = h / (y1 - y0), c = document.createElement("canvas"); c.width = Math.round((x1 - x0) * k); c.height = Math.round((y1 - y0) * k);
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(cv, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height);
      const rr = (await w.recognize(c)).data, m = rr.text.replace(/\s+/g, " ").match(CE);
      if (m) out.push({ chassis: vinFix(m[1]), engine: m[2].toUpperCase().replace(/[^A-Z0-9-]/g, ""), c: rr.confidence });
    }
  } finally { await w.setParameters({ tessedit_pageseg_mode: "6", tessedit_char_whitelist: "" }); }
  return out;
}
const vote = (vals, ok) => {
  const m = new Map(); vals.filter(v => v && v.s && ok(v.s)).forEach(v => { const e = m.get(v.s) || { n: 0, c: 0 }; e.n += v.w || 1; e.c = Math.max(e.c, v.c || 0); m.set(v.s, e); });
  const top = [...m.entries()].sort((a, b) => b[1].n - a[1].n || b[1].c - a[1].c)[0]; return top && top[0];
};

/* find the sheet of paper in a photo (the biggest bright area), straighten it and crop it: the "scanner" step */
function findPaper(cv) {
  const L = 480, k = L / Math.max(cv.width, cv.height), w = Math.max(8, Math.round(cv.width * k)), h = Math.max(8, Math.round(cv.height * k)), N = w * h;
  const sm = document.createElement("canvas"); sm.width = w; sm.height = h; const sg = sm.getContext("2d"); sg.filter = "blur(2px)"; sg.drawImage(cv, 0, 0, w, h);
  const d = sg.getImageData(0, 0, w, h).data, gr = new Uint8Array(N), hist = new Uint32Array(256);
  for (let i = 0; i < N; i++) { const v = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) | 0; gr[i] = v; hist[v]++; }
  let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sB = 0, wB = 0, best = -1, T = 128;
  for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = N - wB; if (!wF) break; sB += t * hist[t]; const v = wB * wF * (sB / wB - (sum - sB) / wF) ** 2; if (v > best) { best = v; T = t; } }
  const lab = new Int32Array(N), stack = new Int32Array(N); let bestId = 0, bestN = 0, id = 0;
  for (let s0 = 0; s0 < N; s0++) {
    if (lab[s0] || gr[s0] <= T) continue;
    id++; let sp = 0, n = 0; stack[sp++] = s0; lab[s0] = id;
    while (sp) { const p = stack[--sp], x = p % w, y = (p / w) | 0; n++;
      if (x > 0 && !lab[p - 1] && gr[p - 1] > T) { lab[p - 1] = id; stack[sp++] = p - 1; }
      if (x < w - 1 && !lab[p + 1] && gr[p + 1] > T) { lab[p + 1] = id; stack[sp++] = p + 1; }
      if (y > 0 && !lab[p - w] && gr[p - w] > T) { lab[p - w] = id; stack[sp++] = p - w; }
      if (y < h - 1 && !lab[p + w] && gr[p + w] > T) { lab[p + w] = id; stack[sp++] = p + w; } }
    if (n > bestN) { bestN = n; bestId = id; }
  }
  if (bestN < N * 0.04 || bestN > N * 0.9) return null;           /* no clear sheet (or the picture is already just the sheet) */
  let mx = 0, my = 0; for (let p = 0; p < N; p++) if (lab[p] === bestId) { mx += p % w; my += (p / w) | 0; } mx /= bestN; my /= bestN;
  let sxx = 0, syy = 0, sxy = 0; for (let p = 0; p < N; p++) if (lab[p] === bestId) { const x = (p % w) - mx, y = ((p / w) | 0) - my; sxx += x * x; syy += y * y; sxy += x * y; }
  let th = 0.5 * Math.atan2(2 * sxy, sxx - syy); if (th > Math.PI / 4) th -= Math.PI / 2; else if (th < -Math.PI / 4) th += Math.PI / 2;
  const c = Math.cos(th), s = Math.sin(th), us = [], vs = [];
  for (let p = 0; p < N; p++) if (lab[p] === bestId) { const x = (p % w) - mx, y = ((p / w) | 0) - my; us.push(x * c + y * s); vs.push(-x * s + y * c); }
  us.sort((a, b) => a - b); vs.sort((a, b) => a - b);
  const q = (a, f) => a[Math.min(a.length - 1, Math.max(0, Math.round(f * (a.length - 1))))], u0 = q(us, 0.004), u1 = q(us, 0.996), v0 = q(vs, 0.004), v1 = q(vs, 0.996);
  const pad = 0.012 * Math.max(u1 - u0, v1 - v0), uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, cxr = (mx + uc * c - vc * s) / k, cyr = (my + uc * s + vc * c) / k;
  const W = (u1 - u0 + 2 * pad) / k, H = (v1 - v0 + 2 * pad) / k, f = Math.min(1, 3600 / Math.max(W, H));
  if (Math.max(W, H) < 400) return null;
  const out = document.createElement("canvas"); out.width = Math.round(W * f); out.height = Math.round(H * f);
  const g = out.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, out.width, out.height); g.imageSmoothingQuality = "high";
  g.translate(out.width / 2, out.height / 2); g.scale(f, f); g.rotate(-th); g.translate(-cxr, -cyr); g.drawImage(cv, 0, 0);
  return out;
}

/* ---------- read one certificate ---------- */
async function readCert(cv, name) {
  say("Step 1 of 4: finding the certificate in " + name + "… the first time it downloads the reader, please wait.");
  const base = findPaper(cv) || cv, deg = await orient(base), hi = rotate(base, deg);
  const sc = r => score(r.map(x => x.t).join("\n"));
  let up = toLong(hi, 2000), rows1 = await ocr(up);
  if (sc(rows1) < 3) { const u2 = toLong(hi, 1600), r2 = await ocr(binarize(u2)); if (sc(r2) >= 3) { up = u2; rows1 = r2; } }   /* dark or uneven light: flatten it and look again */
  if (sc(rows1) < 3) { up = toLong(hi, 3200); rows1 = await ocr(up); }   /* small text: look again at a bigger size */
  if (sc(rows1) < 3) return { o: parseVOC(rows1), up, scan: true };
  say("Step 2 of 4: straightening and zooming in…");
  const sk = skewDeg(rows1), tilt = Math.abs(sk) > 0.4 && Math.abs(sk) < 25 ? sk : 0, z = zoomTo(hi, up, rows1, tilt), view = enhance(z.cv);
  say("Step 3 of 4: reading the text…");
  const rows2 = await ocr(view), P2 = parseVOC(rows2); let o = P2, scan = false, rowsB = null, PB = {};
  if (good(o) < FIELDS.length || FIELDS.some(f => (o.c[f] || 0) < 70)) {
    scan = true; const bin = binarize(z.cv); rowsB = await ocr(bin); PB = parseVOC(rowsB); o = mergeBest(o, PB);
  }
  say("Step 4 of 4: double-checking chassis and engine…");
  const reads = await ceReads(view, rows2);
  /* the whole-page reading is trusted most for the chassis; the zoomed-line readings decide the engine */
  const ch = vote([{ s: P2.chassis, c: (P2.c || {}).chassis, w: 3 }, { s: PB.chassis, c: (PB.c || {}).chassis, w: 1 }, ...reads.map(r => ({ s: r.chassis, c: r.c }))], CHECK.chassis);
  if (ch) o.chassis = ch;
  const en = vote([{ s: P2.engine, c: (P2.c || {}).engine }, { s: PB.engine, c: (PB.c || {}).engine }, ...reads.map(r => ({ s: r.engine, c: r.c }))], CHECK.engine); if (en) o.engine = en;
  return { o, up: view, scan };
}

/* ---------- put the result into the form ---------- */
function showThumb(up) {
  const t = $("ocrThumb"), c = toLong(up, 900); t.src = c.toDataURL("image/jpeg", 0.8); t.hidden = false;
}
/* ---------- text copied from the photo with the phone's own reader (iPhone Live Text, Google Lens): exact, no guessing ---------- */
const LABEL_ONLY = /^(No\.?\s*Pendaftaran|No\.?\s*ID|Nama\s*Pemunya(\s*Berdaftar)?|Alamat|No\.?\s*Chasis\s*\/\s*No\.?\s*Enjin|Buatan\s*\/\s*Nama\s*Model|Jenis\s*Badan\s*\/\s*Tahun\s*Dibuat)\s*[:;]?$/i;
function parseText(text) {
  const raw = text.split(/\r?\n/).map(clean).filter(Boolean), lines = [];
  for (let i = 0; i < raw.length; i++) {   /* some phones put a label and its value on two lines: join them */
    let j = i + 1; while (raw[j] && /^[:;]$/.test(raw[j])) j++;   /* a lone ":" line is only a separator */
    if (LABEL_ONLY.test(raw[i]) && raw[j]) { lines.push(raw[i].replace(/[:;]$/, "").trim() + " : " + raw[j]); i = j; } else lines.push(raw[i]);
  }
  const L = lines.map(l => l.replace(/(\d{6})-(\d{2})-(\d{4})/, "$1$2$3")), o = parseVOC(L.map(t => ({ t, c: 100 })));
  if (!CHECK.chassis(o.chassis)) {   /* layout we did not expect: look for a 17-character chassis number anywhere */
    const m = L.join(" ").match(/\b([A-HJ-NPR-Z0-9]{17})\b(?:\s*\/\s*([A-Z0-9-]{4,16}))?/);
    if (m) { o.chassis = m[1]; if (m[2] && !CHECK.engine(o.engine)) o.engine = m[2]; }
  }
  return o;
}
function applyText(txt) {
  const o = parseText(txt);
  if (!(o.reg || o.chassis || o.name)) { say("Could not find certificate details in that text. On the photo: long-press the text, choose Select All, Copy, then paste again."); return false; }
  if (!applyVOC(o, true)) { say("All 3 descriptions are already filled."); return false; }
  const bad = FIELDS.filter(x => !CHECK[x](o[x])).map(x => LABEL[x]);
  say("Filled from the copied text. " + (bad.length ? "Not found or unsure: " + bad.join(", ") + ". " : "") + "Then type the Final Purchase Price.");
  return true;
}
function applyVOC(o, exact) {
  const vehEmpty = v => !(v.reg || v.model || v.engine || v.chassis || v.year);
  const k = S.v.slice(0, 3).findIndex(vehEmpty); if (k < 0) return false;
  if (k >= S.n) S.n = k + 1;
  ["reg", "model", "engine", "chassis", "year"].forEach(f => { if (o[f]) S.v[k][f] = o[f]; });
  if (!S.name && o.name) S.name = o.name;
  if (!S.ic && o.ic) S.ic = o.ic;
  if (!S.addr && o.addr) S.addr = o.addr;
  fillForm(); changed();
  /* engine and chassis are the easiest to misread: tint them until the person has looked at them */
  if (!exact) document.querySelectorAll('[data-k="' + k + '"][data-f="engine"],[data-k="' + k + '"][data-f="chassis"]').forEach(i => i.classList.add("verify"));
  return true;
}
document.addEventListener("input", e => { if (e.target.classList) e.target.classList.remove("verify"); });
async function handleFiles(files) {
  const list = [...files]; if (!list.length) return;
  $("uploadBtn").disabled = $("camBtn").disabled = true; let done = 0, bad = [], rough = false;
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
      (rough ? "Some of it was hard to read, so check every field against the picture. " : "Check the yellow engine no and chassis no against the picture, they are the easiest to misread. ") + "Then type the Final Purchase Price." : "Could not read a vehicle ownership certificate from that file. Try a clearer, straight photo.");
  } catch (e) { say("Could not read the file: " + (e && e.message || e)); }
  finally { $("uploadBtn").disabled = $("camBtn").disabled = false; }
}
$("uploadBtn").addEventListener("click", () => $("docFile").click());
$("camBtn").addEventListener("click", () => $("camFile").click());
$("camFile").addEventListener("change", e => { const f = e.target.files; handleFiles(f).finally(() => { e.target.value = ""; }); });
$("docFile").addEventListener("change", e => { const f = e.target.files; handleFiles(f).finally(() => { e.target.value = ""; }); });
$("ocrThumb").addEventListener("click", e => e.currentTarget.classList.toggle("big"));
$("pasteBtn").addEventListener("click", async () => {
  let txt = ""; try { txt = await navigator.clipboard.readText(); } catch (e) { /* not allowed: use the box below */ }
  if (txt && txt.trim().length > 30) { if (applyText(txt)) { $("pasteBox").hidden = true; return; } }
  else say("Long-press in the box below and choose Paste.");
  const b = $("pasteBox"); b.hidden = false; b.value = ""; b.focus();
});
$("pasteBox").addEventListener("input", e => { const v = e.target.value; if (v.trim().length > 30 && applyText(v)) { e.target.value = ""; e.target.hidden = true; } });
/* pasting "chassis / engine" into either field fills both */
document.addEventListener("paste", e => {
  const el = e.target; if (!el || !el.dataset || (el.dataset.f !== "chassis" && el.dataset.f !== "engine")) return;
  const m = ((e.clipboardData && e.clipboardData.getData("text")) || "").replace(/[:;©¢]/g, " ").match(CE); if (!m) return;
  e.preventDefault(); const v = S.v[+el.dataset.k]; v.chassis = vinFix(m[1]); v.engine = m[2].toUpperCase().replace(/[^A-Z0-9-]/g, ""); fillForm(); changed();
});
