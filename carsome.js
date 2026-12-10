/* Carsome template: the buyer is Carsome, so the sheet is a 2-page "Bill Of Purchase" + "Car Received Note" laid out like Carsome's own PDF.
   Every position is in PDF points (A4 = 595.28 x 841.89), baselines taken from the original PDF. Same form data as the Panglima bill of sale. */
"use strict";
const HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,
  667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,
  556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
function hw(t, size) { let w = 0; for (const ch of String(t)) { const c = ch.charCodeAt(0); w += c >= 32 && c <= 126 ? HELV[c - 32] : (c === 0x2019 ? 222 : 556); } return w * size / 1000; }
function hwrap(text, max, size) {
  const out = [];
  String(text).split(/\r?\n/).forEach(par => {
    let cur = "";
    par.split(/\s+/).filter(Boolean).forEach(w => { const t = cur ? cur + " " + w : w; if (cur && hw(t, size) > max) { out.push(cur); cur = w; } else cur = t; });
    if (cur || !par) out.push(cur);
  });
  return out.length ? out : [""];
}
const csmDefaults = () => ({ mobile: "", trans: "Auto", cc: "", ref: "", bop: "", cr: "", fee: "", other: "", pay: "", top: "", issuer: "", iic: "", ind: [1, 1, 1, 1, 0, 0] });
const csmMoney = (s, empty) => {
  s = String(s || "").trim(); if (!s) return empty;
  const n = parseFloat(s.replace(/[^0-9.]/g, ""));
  return isFinite(n) ? "MYR " + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : s;
};
const CSM_IND = ["1. Car Key (Main)", "2. Car Key (Spare)", "3. Original Car Registration Card", "4. Copy of Seller’s ID", "5. JPJ K3", "6. E-Auto Slip"];

function sceneCarsome(s) {
  const c = Object.assign(csmDefaults(), s.c || {}), v = s.v[0] || {}, date = String(s.date || "").replace(/-/g, "/");
  const INK = "212529", BLUE = "007bff", BAR1 = "f5f5f5", BAR2 = "e7e5e5";
  const addr = hwrap(s.addr || "", 262, 8.5).slice(0, 5), dy = 12.7 * (Math.max(addr.length, 2) - 2);
  const mk = P => ({
    t: (x, y, t, o = {}) => {
      if (t === "" || t == null) return;
      const fs = o.fs || 8.5; P.push({ k: "text", x, y, t, fs, b: !!o.b, i: !!o.i, c: o.c || INK });
      if (o.u) P.push({ k: "rect", x, y: y + 0.5, w: hw(t, fs), h: 0.5, c: o.c || INK });
    },
    r: (x, y, w, h, col) => P.push({ k: "rect", x, y, w, h, c: col || "000000" }),
  });
  /* ---------------- page 1: Bill Of Purchase ---------------- */
  const P1 = [], a = mk(P1), T = a.t;
  P1.push({ k: "img", src: "img/carsome-logo.png", x: 42, y: 24, w: 148, h: 25.5 });
  T(417.4, 43.0, "Bill Of Purchase", { fs: 17.5, b: 1 });
  T(42.4, 58.9, "Carsome Sdn Bhd (201401025864)");
  a.r(42.4, 79.5, 510.2, 1.1); a.r(42.4, 123.0, 510.2, 1.1);
  const L1 = 42.4, C1 = 144.1, V1 = 154.8, L2 = 305.5, C2 = 407.1, V2 = 417.9;
  const pair = (y, l, val, l2, val2, o = {}) => {
    T(L1, y, l, { fs: o.lfs }); T(o.cx || C1, y, ":", { b: 1 }); T(o.vx || V1, y, val);
    if (l2) { T(L2, y, l2); T(C2, y, ":", { b: 1 }); T(V2, y, val2); }
  };
  pair(98.1, "Ref No.", c.ref, "Date", date); pair(110.8, "BOP No.", c.bop);
  T(L1, 141.6, "Owner's Details", { b: 1 });
  pair(162.8, "Name as ID", s.name, null, null, { cx: 143.4, vx: 154.1 });
  pair(175.5, "ID No.", s.ic, null, null, { cx: 143.4, vx: 154.1 });
  T(L1, 188.3, "Address"); T(143.4, 188.3, ":", { b: 1 }); addr.forEach((l, i) => T(154.1, 188.3 + 12.7 * i, l));
  const m = 213.7 + dy;
  pair(m, "Mobile No.", c.mobile, null, null, { cx: 143.4, vx: 154.1 });
  T(L1, 239.2 + dy, "Vehicle Information", { b: 1 });
  const vy = 259.8 + dy;
  T(L1, vy, "Brand/Model/Variant/Colour", { fs: 8 }); T(C1, vy + 0.6, ":", { b: 1 }); T(V1, vy + 0.6, v.model);
  pair(273.1 + dy, "Vehicle Registration No.", v.reg, "Engine Capacity", c.cc);
  pair(285.8 + dy, "Transmission", c.trans, "Engine No.", v.engine);
  pair(298.6 + dy, "Year of Manufacture", v.year, "Chassis No.", v.chassis);
  T(L1, 332.5 + dy, "Payment Details", { b: 1 });
  const py = 353.7 + dy;
  T(L1, py, "Purchase Price"); T(C1, py, ":", { b: 1 }); T(V1, py, csmMoney(v.price, ""));
  T(L2, py, "Payment Amount"); T(C2, py, ":", { b: 1 }); T(V2, py - 1.5, csmMoney(c.pay, "-"), { fs: 8 });
  T(L1, py + 12.7, "Handling Fee + SST 8%"); T(C1, py + 12.7, ":", { b: 1 }); T(V1, py + 12.7, csmMoney(c.fee, "MYR 0.00"));
  T(L2, py + 12.7, "Top Up Amount"); T(C2, py + 12.7, ":", { b: 1 }); T(V2, py + 11.2, csmMoney(c.top, "-"), { fs: 8 });
  T(L1, py + 25.5, "Other Fee");
  if (String(c.other).trim()) { T(C1, py + 25.5, ":", { b: 1 }); T(V1, py + 25.5, csmMoney(c.other, "")); }
  const I = { i: 1 };
  T(42.4, 457.7, "* This Bill of Purchase is subject to Carsome's Terms and Conditions of Purchase as published and updated from time to time on", I);
  T(42.4, 470.4, "https://cdn.carsome.my/terms_and_conditions_of_purchase.pdf", { i: 1, c: BLUE, u: 1 });
  T(42.4, 495.8, "I, the undersigned and the Seller as detailed above, hereby:", I);
  T(42.4, 508.6, "(a) confirms and accepts Carsome's Terms and Condition of Purchase and the details of this Bill of Purchase;", I);
  T(42.4, 521.3, "(b) that I have read and hereby consent to Carsome’s Privacy Policy at", I);
  T(310.1, 521.3, "https://www.carsome.my/privacy_policy;", { i: 1, c: BLUE, u: 1 });
  T(462.5, 521.3, "and", I);
  T(42.4, 534.0, "(c) consents to be photographed (includes video and/or still photography), in digital or any other format, and hereby consents to the use", I);
  T(42.4, 546.7, "or the disclosure of the photograph(s) by Carsome for the dissemination to Carsome’s customers and members of the public for", I);
  T(42.4, 559.5, "educational, marketing, public relations or news media purposes. My consent shall remain valid unless revoked by me in writing to", I);
  T(42.4, 572.2, "info@carsome.my.", { i: 1, u: 1 });
  T(42.4, 635.8, "_".repeat(40));
  T(42.4, 648.6, "Name"); T(144.1, 648.6, ":", { b: 1 }); T(153.0, 647.2, s.name, { fs: 8, c: "000000" });
  T(305.5, 648.6, "Date"); T(407.1, 648.6, ":", { b: 1 }); T(415.0, 648.2, date, { fs: 8, c: "000000" });
  a.r(42.4, 690.5, 510.2, 12.7, BAR1); T(238.6, 699.5, "For Carsome Office Use Only", { b: 1 });
  T(42.4, 718.6, "Issued By"); T(42.4, 756.7, "_".repeat(40));
  T(42.4, 769.5, "Name"); T(144.1, 769.5, ":", { b: 1 }); T(154.8, 769.5, c.issuer);
  T(305.5, 769.5, "Date"); T(407.1, 769.5, ":", { b: 1 }); T(417.9, 769.5, date);
  T(42.4, 782.2, "I/C No."); T(144.1, 782.2, ":", { b: 1 }); T(154.8, 782.2, c.iic || "-");
  a.r(42.4, 794.4, 510.2, 1.1);
  T(42.4, 811.9, "CARSOME SDN BHD | Level 9, KYM Tower, Jalan PJU 7/6, Mutiara Damansara, 47800, Petaling Jaya, Selangor, Malaysia.", { fs: 7.4 });
  [[42.4, "T: 1-800-82-3388"], [130.1, "F: +603-74980066"], [217.8, "E: info@carsome.my"], [305.4, "W: carsome.my"]].forEach(([x, t]) => T(x, 823.0, t, { fs: 7.4 }));

  /* ---------------- page 2: Car Received Note ---------------- */
  const P2 = [], b = mk(P2), U = b.t, F = 7.8;
  P2.push({ k: "img", src: "img/carsome-logo.png", x: 28.8, y: 29, w: 122, h: 21 });
  U(433.7, 49.2, "Car Received Note", { fs: 15, b: 1 });
  U(28.8, 63.0, "Carsome Sdn Bhd (201401025864)", { fs: 7.2 });
  b.r(29.1, 72.3, 536.8, 0.6); U(28.8, 90.6, "Date: " + date, { fs: F }); b.r(29.1, 102.9, 536.8, 0.6);
  U(28.8, 118.2, "Seller's Detail", { fs: F, b: 1 });
  const kv = (y, l, val) => { U(28.8, y, l, { fs: F }); U(135.5, y, ": " + val, { fs: F }); };
  kv(135.6, "Seller Name", s.name || ""); kv(147.0, "ID No.", s.ic || ""); kv(158.3, "Ref No.", c.ref || ""); kv(169.7, "CR No.", c.cr || "");
  U(28.8, 190.7, "Vehicle Description", { fs: F, b: 1 });
  kv(208.1, "Vehicle Registration No.", v.reg || "");
  kv(219.5, "Vehicle", [v.year, v.model, c.cc, c.trans].filter(Boolean).join(" "));
  b.r(28.8, 228.5, 537.4, 23.4, BAR2); U(260.9, 242.9, "Delivery Agreement", { fs: F, b: 1 });
  ["I/We hereby deliver the above-mentioned Vehicle as per the condition stated in the VCCL of this Vehicle. I/We hereby state that the said Vehicle was not",
   "used in contravention in any laws for the time being in force or in any manner by reason of which the said Vehicle will be liable to seizure, confiscation or",
   "forfeiture or otherwise in any way contrary to law or to any road accidents and force majeure incidents during the period the said vehicle in our possession.",
   "I/We undertake that I/We will hold myself liable for any offence that may be so committed when the said Vehicle was in my custody prior to the delivery and",
   "also undertake to pay any penalty/incidental charges by governmental regulators and any damage arising from such seizure, confiscation or forfeiture or to",
   "any road accidents and force majeure incidents. I/We agree that the ownership of said Vehicle is transferred from myself to Carsome upon the delivery of",
   "the said vehicle under the above conditions. I/We shall and accepted it is our obligation to ensure that all personal belongings are removed from the Vehicle",
   "prior to surrender and delivery of Vehicle to Carsome, and Carsome shall not be liable for any loss of belongings after the Vehicle has been surrendered to",
   "Carsome. I/We agree Carsome shall reserve the right for legal recourse against us for breaching any of the above agreement."].forEach((l, i) => U(28.8, 266.3 + 11.4 * i, l, { fs: F }));
  U(28.8, 389.3, "I/We hereby confirm delivering the above-mentioned Vehicle in good", { fs: F });
  U(28.8, 400.7, "running condition and without any legal encumbrance.", { fs: F });
  b.r(29.1, 446.0, 203.3, 0.6);
  kv(461.2, "Seller Name", s.name || ""); kv(478.6, "I/C No.", s.ic || ""); kv(496.0, "Date", date);
  b.r(29.1, 505.3, 536.8, 0.6);
  U(28.8, 520.6, "Documentation:", { fs: F, b: 1 }); U(28.8, 538.0, "Individual", { fs: F, b: 1 }); U(329.6, 532.0, "Corporate", { fs: F, b: 1 });
  CSM_IND.forEach((l, i) => U(29.4, 556.6 + 12.6 * i, l, { fs: F }));
  ["1. Car Key (Main)", "2. Car Key (Spare)", "3. Original Car Registration Card", "4. Copy of Director IC", "5. Director Circular Resolution", "6. JPJ K3", "7. Company Authorize Letter", "8. Form 9", "9. Form 49"]
    .forEach((l, i) => U(330.2, 550.6 + 12.6 * i, l, { fs: F }));
  const box = (x, y, rows) => { b.r(x, y, 1.2, rows * 12.6 + 1.2); b.r(x + 50.4, y, 1.2, rows * 12.6 + 1.2); for (let k = 0; k <= rows; k++) b.r(x, y + 12.6 * k, 51.6, 1.2); };
  box(180.5, 547.0, 6); box(481.6, 541.0, 9);
  CSM_IND.forEach((_, i) => { if (c.ind[i]) P2.push({ k: "tick", x: 201, y: 548 + 12.6 * i, w: 11 }); });
  U(28.8, 664.0, "Remarks", { fs: F });
  b.r(28.8, 673.0, 537.4, 23.4, BAR2); U(243.3, 687.4, "For Carsome Office Use Only", { fs: F, b: 1 });
  U(28.8, 710.8, "I/We hereby confirm receiving the above-mentioned", { fs: F }); U(28.8, 722.2, "documents.", { fs: F });
  b.r(29.1, 767.4, 203.3, 0.6);
  const kv2 = (y, l, val) => { U(28.8, y, l, { fs: F }); U(125.9, y, ": " + val, { fs: F }); };
  kv2(782.7, "Recipient Name", c.issuer || ""); kv2(800.1, "I/C No.", c.iic || "-"); kv2(817.5, "Date", date);
  return [P1, P2];
}
