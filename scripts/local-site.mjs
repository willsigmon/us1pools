// Loopback-only static preview with the site's literal Vercel routes. No API handlers.
import { readdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { once } from "node:events";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { redirects, rewrites } = JSON.parse(await readFile("vercel.json", "utf8"));
const aliases = new Map(rewrites.map(({ source, destination }) => [source, destination]));
const moved = new Map(redirects.map(({ source, destination }) => [source, destination]));
if ([...moved.values()].some((path) => !/^\/(?:[\w-]+\/)*[\w-]*$/.test(path))) {
  throw new Error("Only literal, local redirects are supported in this preview");
}
export const pages = new Map();
for (const dir of ["", "areas/", "guides/"]) {
  for (const file of (await readdir(dir || ".")).sort()) {
    if (!file.endsWith(".html")) continue;
    const path = "/" + dir + file;
    const clean = path.slice(0, -5);
    pages.set(path, path === "/index.html" ? "/" : aliases.get(clean) === path ? clean : path);
  }
}
export const routes = [...aliases.keys(), ...moved.keys()];
const types = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".xml": "application/xml",
  ".txt": "text/plain", ".avif": "image/avif", ".webp": "image/webp", ".jpg": "image/jpeg",
  ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".mp4": "video/mp4",
};
const publicFiles = new Set(["/sitemap.xml", "/robots.txt", "/llms.txt", "/llms-full.txt", "/styles.css"]);
const asset = /^\/(?:assets|share)\/[\w/-]+\.(?:avif|webp|jpg|png|svg|woff2|mp4)$/;

export async function localSite(port = 0) {
  const server = createServer(async (req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") return res.writeHead(405).end();
    const [path] = req.url.split("?");
    if (moved.has(path)) return res.writeHead(308, { Location: moved.get(path) }).end();
    const file = path === "/" ? "/index.html" : aliases.get(path) ?? path;
    const allowed = pages.has(file) || publicFiles.has(file) || asset.test(file) || /^\/[\w-]+\.js$/.test(file);
    try {
      const body = await readFile(allowed ? "." + file : "404.html");
      res.writeHead(allowed ? 200 : 404, { "Content-Type": allowed ? types[extname(file)] : "text/html" }).end(body);
    } catch (error) {
      res.writeHead(error.code === "ENOENT" ? 404 : 500).end();
    }
  });
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  return { server, origin: "http://127.0.0.1:" + server.address().port };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { origin } = await localSite(5173);
  console.log(`Static site: ${origin} (no API routes)`);
}
