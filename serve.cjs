// Pelayan statik untuk pratonton SA Hub. Guna: node serve-hub.cjs [port]
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(process.argv[3] || __dirname), port = +process.argv[2] || 8670;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
  const f = path.resolve(root, "." + p);
  if (!f.startsWith(root)) { res.writeHead(403); return res.end("403"); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end("404"); }
    res.writeHead(200, { "Content-Type": types[path.extname(f).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" }); res.end(d);
  });
}).listen(port, () => console.log("SA Hub preview http://localhost:" + port));
