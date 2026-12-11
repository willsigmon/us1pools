import { readFile, readdir } from "node:fs/promises";

const origin = "https://www.us1pools.com";
const localHosts = new Set(["www.us1pools.com", "us1pools.com"]);
const { redirects = [], rewrites = [] } = JSON.parse(await readFile("vercel.json", "utf8"));
const routes = new Map([...rewrites, ...redirects].map(({ source, destination }) => [source, destination]));
// These two scripts are served by Vercel, not the static tree. No wildcard exemptions.
const platformScripts = new Set(["/_vercel/insights/script.js", "/_vercel/speed-insights/script.js"]);
const files = new Set();
const anchors = new Map();
const references = [];
const failures = [];
let checked = 0;
let hosted = 0;

// Use exact file names so case mismatches fail even on a case-insensitive Mac.
async function collect(directory = "") {
  for (const entry of await readdir(directory || ".", { withFileTypes: true })) {
    if (entry.name.startsWith(".") || ["node_modules", "legacy"].includes(entry.name)) continue;
    const file = directory + entry.name;
    if (entry.isDirectory()) await collect(file + "/");
    if (entry.isFile()) files.add("/" + file);
  }
}

function inspect(file, html) {
  const ids = new Set();
  anchors.set(file, ids);
  // Ignore comments and script/style bodies, keeping their opening tags for src checks.
  const markup = html.replace(/<!--[\s\S]*?-->/g, "")
    .replace(/(<(script|style)\b[^>]*>)[\s\S]*?<\/\2\s*>/gi, "$1");
  const head = markup.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
  if (!head?.[0].match(/<title\b[^>]*>([^<]*)<\/title>/i)?.[1].trim()) failures.push(file + ": missing title");

  let description = false;
  let canonical = false;
  const tags = /<([a-z][\w:-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  for (const tag of markup.matchAll(tags)) {
    const name = tag[1].toLowerCase();
    const attrs = {};
    const attributes = /\s+([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]*)))?/g;
    for (const [, key, double, single, bare] of tag[2].matchAll(attributes)) {
      attrs[key.toLowerCase()] = (double ?? single ?? bare ?? "").replace(/&amp;/gi, "&");
    }
    if (attrs.id) ids.add(attrs.id);
    if (name === "a" && attrs.name) ids.add(attrs.name);
    if (head && tag.index >= head.index && tag.index < head.index + head[0].length) {
      if (name === "meta" && attrs.name?.toLowerCase() === "description" && attrs.content?.trim()) description = true;
      if (name === "link" && attrs.rel?.toLowerCase().split(/\s+/).includes("canonical") && attrs.href?.trim()) canonical = true;
    }
    for (const key of ["href", "src"]) {
      if (key in attrs) references.push({ file, attribute: name + " " + key, value: attrs[key] });
    }
    for (const key of ["srcset", "imagesrcset"]) {
      // Consume the URL first (data URLs can contain commas), then its optional descriptor.
      for (const [, url] of attrs[key]?.matchAll(/(?:^|,)\s*(\S+?)(?:\s+[^,]*|(?=,\s|$))/g) ?? []) {
        references.push({ file, attribute: key, value: url });
      }
    }
  }
  if (!description) failures.push(file + ": missing meta description");
  if (!canonical) failures.push(file + ": missing canonical");
}

function check({ file, attribute, value }) {
  const fail = message => failures.push(file + ": " + attribute + " " + message);
  if (!value.trim()) return fail("is empty");
  const url = new URL(value, origin + file);
  if (!localHosts.has(url.hostname) || !["http:", "https:"].includes(url.protocol)) return;
  let path = decodeURIComponent(url.pathname);
  if (attribute === "script src" && platformScripts.has(path)) {
    hosted++;
    return;
  }

  // vercel.json uses literal paths. Check the real destination, not just the alias.
  const seen = new Set();
  while (routes.has(path)) {
    if (seen.has(path)) return fail("route cycle at " + path);
    seen.add(path);
    path = routes.get(path);
  }
  if (path.endsWith("/")) path += "index.html";
  if (!files.has(path)) return fail("missing target " + path);
  const fragment = decodeURIComponent(url.hash.slice(1));
  if (fragment && fragment !== "top" && anchors.has(path) && !anchors.get(path).has(fragment)) {
    return fail("missing anchor " + path + "#" + fragment);
  }
  checked++;
}

await collect();
for (const path of files) {
  if (/\.html$/i.test(path)) inspect(path, await readFile("." + path, "utf8"));
}
if (!anchors.size) failures.push("No HTML pages found.");
for (const source of routes.keys()) references.push({ file: "/vercel.json", attribute: source, value: source });
for (const reference of references) {
  try {
    check(reference);
  } catch (error) {
    if (!(error instanceof URIError) && error.code !== "ERR_INVALID_URL") throw error;
    failures.push(reference.file + ": invalid URL or encoding in " + reference.attribute);
  }
}

if (failures.length) {
  for (const failure of failures) console.error(failure);
  process.exitCode = 1;
} else {
  console.log(`Validated metadata on ${anchors.size} pages and ${checked} local references including ${routes.size} routes.`);
  console.log(`Vercel-hosted script references (not local files): ${hosted}.`);
}
