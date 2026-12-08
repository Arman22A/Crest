import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const port = Number(process.argv[2] || 4361);
const top = /^(?:index\.html|manifest\.webmanifest|styles\.css|(?:messages|i18n|backup-storage|account-protection|appearance-init|script|settings|progress-sync|sw)\.js|crest-star\.svg|apple-touch-icon\.png|icon(?:-[\w-]+)?\.(?:svg|ico|png|jpg|webp))$/;
const media = /^assets\/[\w./-]+\.(?:svg|png|jpg|jpeg|webp|ico|woff2?)$/;
const scripts = /^(?:vendor\/supabase-[\d.]+\.js|supabase\/functions\/_shared\/(?:organizer|progress-validation\.browser)\.js)$/;
const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2" };

createServer(async (req, res) => {
  try {
    if (!["GET", "HEAD"].includes(req.method)) { res.writeHead(405).end(); return; }
    const url = new URL(req.url, "http://127.0.0.1");
    const name = decodeURIComponent(url.pathname.slice(1)) || "index.html";
    const path = resolve(root, name);
    if (!path.startsWith(resolve(root) + sep) || !(top.test(name) || media.test(name) || scripts.test(name))) {
      res.writeHead(404).end(); return;
    }
    let data = await readFile(path);
    if (name === "index.html") {
      data = data.toString("utf8").replace("<head>", '<head><meta name="crest-local-preview" content="isolated">');
    }
    res.writeHead(200, {
      "Content-Type": type[extname(name)] || "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"
    }).end(req.method === "HEAD" ? undefined : data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, "127.0.0.1", function () {
  console.log(`Crest isolated visual preview: http://127.0.0.1:${this.address().port}/`);
});
