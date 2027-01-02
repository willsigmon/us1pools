// Run from the project root: node scripts/check-seo.mjs [schemaorg-current-https.jsonld]
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { localSite, pages, routes } from "./local-site.mjs";
import { checkSchema, vocabularyCheck } from "./seo-schema.mjs";

const vocabulary = process.argv[2] && JSON.parse(await readFile(process.argv[2], "utf8"))["@graph"];
if (process.argv[2] && (!Array.isArray(vocabulary) || !vocabulary.length)) throw Error("Missing Schema.org @graph");
const validateType = vocabulary && vocabularyCheck(vocabulary);
const site = "https://www.us1pools.com";
// Unlinked on purpose in 9af360b. Kept live until the owner decides whether to retire it.
const pendingOrphans = new Set(["/chill"]);
const problems = [];
const targets = new Map();
const assets = new Map();
const titles = new Set();
const descriptions = new Set();
const ids = new Map();
const outgoing = new Map();
const businessFacts = new Map();
const modified = new Map();
const types = {};
let links = 0, fragments = 0, images = 0, lazy = 0, dynamicCards = 0, blocks = 0, nodes = 0;
const browser = await chromium.launch();
const { server, origin } = await localSite();

function extractPage() {
  const all = (selector) => Array.from(document.querySelectorAll(selector));
  const text = (el) => el?.textContent.trim();
  const meta = {};
  for (const tag of all("head meta[property], head meta[name]")) {
    const field = tag.getAttribute("property") || tag.name;
    (meta[field] ??= []).push(tag.content.trim());
  }
  const headings = all("main :is(h1,h2,h3,h4,h5,h6)");
  return {
    titles: all("head title").map(text), meta,
    canonicals: all('head link[rel="canonical"]').map((el) => el.getAttribute("href")),
    h1: text(document.querySelector("main h1")), levels: headings.map((el) => Number(el.tagName[1])),
    ids: all("[id]").map((el) => el.id), links: all("a[href]").map((el) => el.getAttribute("href")),
    blocks: all('script[type="application/ld+json" i]').map(text),
    classSelectors: all("[class]").flatMap((el) => [...el.classList].map((name) => "." + name)),
    questions: all(".faq-list details").map((el) => ({
      name: text(el.querySelector("summary")), answer: text(el.querySelector("p")),
    })),
    steps: all(".guide-article section:first-child li").map(text),
    captions: all(".gallery-grid .image-caption").map(text),
    services: all("main h3").map(text),
    videos: all("[data-yt-id]").map((el) => el.dataset.ytId),
    images: all("img").map((el) => ({
      src: el.getAttribute("src"), alt: el.getAttribute("alt"), lazy: el.loading === "lazy",
      width: Number(el.getAttribute("width")), height: Number(el.getAttribute("height")),
    })),
    candidates: all("[srcset],[imagesrcset]").flatMap((el) =>
      (el.getAttribute("srcset") || el.getAttribute("imagesrcset")).split(",").map((item) => item.trim().split(/\s+/))),
  };
}

function inspect(path, page) {
  const report = (message) => problems.push(`${path}: ${message}`);
  const canonical = site + path;
  // Decode each file once, but check every declaration, including repeated logos.
  const expectImage = (src, width, height) => {
    const url = new URL(src, canonical);
    if (url.origin !== site) return;
    if (!assets.has(url.pathname)) assets.set(url.pathname, []);
    assets.get(url.pathname).push({ path, width, height });
  };
  const link = (value) => {
    const url = URL.canParse(value) && new URL(value);
    if (!url || url.origin !== site) return report("expected absolute site URL");
    const { pathname, hash } = url;
    if (!targets.has(pathname)) targets.set(pathname, new Set());
    if (hash) targets.get(pathname).add(decodeURIComponent(hash.slice(1)));
  };
  const field = (key) => {
    const values = page.meta[key];
    if (values?.length !== 1 || !values[0]) report(`missing or duplicate ${key}`);
    return values?.[0];
  };
  if (page.canonicals.length !== 1 || page.canonicals[0] !== canonical) report("incorrect canonical");
  const title = page.titles[0];
  if (page.titles.length !== 1 || !title || titles.has(title)) report("missing or duplicate title");
  titles.add(title);
  const description = field("description");
  if (descriptions.has(description)) report("duplicate description");
  descriptions.add(description);
  page.noindex = /\bnoindex\b/i.test(page.meta.robots?.[0]);
  if (page.noindex !== (path === "/404.html")) report("unexpected robots policy");
  page.canonical = canonical;
  if (page.levels.filter((level) => level === 1).length !== 1 || !page.h1 ||
      page.levels.some((level, i) => level > (page.levels[i - 1] ?? 0) + 1)) report("invalid heading outline");
  if (new Set(page.ids).size !== page.ids.length) report("duplicate id");
  ids.set(path, new Set(page.ids));
  for (const key of ["og:title", "og:description", "twitter:title", "twitter:description"]) field(key);
  if (!["website", "article"].includes(field("og:type"))) report("invalid OG type");
  if (field("og:site_name") !== "US-1 Pools") report("wrong OG site");
  if (field("twitter:card") !== "summary_large_image") report("wrong card type");
  if (field("og:url") !== canonical) report("OG URL differs from canonical");
  const social = field("og:image");
  if (field("twitter:image") !== social) report("card images disagree");
  field("og:image:alt");
  field("twitter:image:alt");
  if (social?.startsWith(site + "/api/og?")) {
    const params = new URL(social).searchParams;
    if (!params.get("title") || !params.get("subtitle")) report("incomplete dynamic card");
    if (field("og:image:width") !== "1200" || field("og:image:height") !== "630") {
      report("unexpected dynamic card dimensions");
    }
    dynamicCards++;
  } else {
    link(social);
    if (social) expectImage(social, Number(field("og:image:width")), Number(field("og:image:height")));
  }
  if (page.meta["og:video"]) link(field("og:video"));

  const destinations = new Set();
  outgoing.set(path, destinations);
  for (const href of page.links) {
    const url = new URL(href, canonical);
    if (!["www.us1pools.com", "us1pools.com"].includes(url.hostname)) continue;
    destinations.add(pages.get(url.pathname) ?? url.pathname);
    links++;
    if (url.hash) fragments++;
    link(url.href);
  }
  for (const img of page.images) {
    if (!img.src) {
      report("missing image URL");
      continue;
    }
    img.url = new URL(img.src, canonical).href;
    images++;
    if (img.lazy) lazy++;
    if (img.alt === null || !(img.width > 0 && img.height > 0)) report("missing alt or dimensions");
    expectImage(img.url, img.width, img.height);
  }
  for (const [src, descriptor] of page.candidates) {
    const url = new URL(src, canonical);
    if (url.origin !== site || !/^\d+w$/.test(descriptor)) report("invalid image candidate");
    expectImage(src, Number.parseInt(descriptor, 10));
  }
  blocks += page.blocks.length;
  const schema = checkSchema(page, report, link, validateType, businessFacts);
  modified.set(canonical, schema.dates);
  nodes += schema.nodes;
  for (const type of schema.types) types[type] = (types[type] ?? 0) + 1;
}

async function get(path) {
  const response = await fetch(origin + path);
  if (response.status !== 200) problems.push(`${path}: HTTP ${response.status}`);
  return response;
}

try {
  const page = await browser.newPage({ javaScriptEnabled: false, serviceWorkers: "block" });
  await page.route("**/*", (route) => {
    const request = route.request();
    const allowed = request.method() === "GET" && new URL(request.url()).origin === origin &&
      ["document", "image"].includes(request.resourceType());
    return allowed ? route.continue() : route.abort();
  });
  for (const path of pages.values()) {
    const response = await page.goto(origin + path);
    if (response.status() !== 200) problems.push(`${path}: HTTP ${response.status()}`);
    inspect(path, await page.evaluate(extractPage));
  }

  const indexable = [...pages.values()].filter((path) => path !== "/404.html");
  const urls = indexable.map((path) => site + path);
  const reachable = new Set(["/"]);
  for (const path of reachable) {
    for (const next of outgoing.get(path) ?? []) reachable.add(next);
  }
  const orphans = indexable.filter((path) => !reachable.has(path));
  for (const path of orphans) {
    if (pendingOrphans.has(path)) console.warn(`Warning: ${path} is unreachable from home, pending an owner decision.`);
    else problems.push(`${path}: unreachable from home`);
  }
  for (const path of pendingOrphans) {
    if (!orphans.includes(path)) problems.push(`${path}: remove the stale pendingOrphans entry`);
  }
  const checkSet = (source, found, expected) => {
    if (found.length !== expected.length || new Set(found).size !== found.length ||
        expected.some((url) => !found.includes(url))) problems.push(`${source}: coverage differs from canonical set`);
  };
  const xml = await (await get("/sitemap.xml")).text();
  const entries = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror")) throw Error("Invalid sitemap XML");
    return [...doc.querySelectorAll("urlset > url")].map((el) => ({
      url: el.querySelector("loc")?.textContent.trim(), date: el.querySelector("lastmod")?.textContent.trim(),
    }));
  }, xml);
  checkSet("sitemap", entries.map((entry) => entry.url), [...urls, site + "/llms.txt", site + "/llms-full.txt"]);
  for (const { url, date } of entries) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date) problems.push(`${url}: invalid lastmod`);
    for (const value of modified.get(url) ?? []) {
      if (date !== value) problems.push(`${url}: lastmod differs from dateModified`);
    }
  }
  const robots = await (await get("/robots.txt")).text();
  if (!robots.split(/\r?\n/).includes("Sitemap: " + site + "/sitemap.xml")) problems.push("robots: wrong sitemap URL");
  const short = await (await get("/llms.txt")).text();
  const full = await (await get("/llms-full.txt")).text();
  const directory = [...short.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map((match) => match[1]);
  const corpus = [...full.matchAll(/^Source: (\S+)/gm)].map((match) => match[1]);
  checkSet("llms.txt", directory, urls);
  checkSet("llms-full.txt", corpus, urls);

  // Fetch every distinct destination, including aliases; resolve fragments on the actual document.
  for (const path of new Set([...targets.keys(), ...routes, ...pages.keys()])) {
    const response = await get(path);
    const destination = new URL(response.url).pathname;
    const targetIds = ids.get(pages.get(destination) ?? destination);
    for (const hash of targets.get(path) ?? []) {
      if (!targetIds?.has(hash)) problems.push(`${path}: missing #${hash}`);
    }
    await response.arrayBuffer();
  }
  const missing = await fetch(origin + "/missing/audit-test");
  if (missing.status !== 404) problems.push("unknown route did not return 404");

  for (const [src, declarations] of assets) {
    const [width, height] = await page.evaluate(async (path) => {
      const img = new Image();
      img.src = path;
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }, src);
    for (const expected of declarations) {
      if (width !== expected.width || (expected.height !== undefined && height !== expected.height)) {
        problems.push(`${expected.path}: ${src} does not match decoded ${width}x${height}`);
      }
    }
  }
  console.log(`HTTP crawl: ${pages.size} pages, ${routes.length} configured routes, ${links} internal links, ${fragments} fragments; unknown route ${missing.status}.`);
  console.log(`Reachability: ${urls.length - orphans.length}/${urls.length} indexable pages linked from home (directly or transitively).`);
  console.log(`Metadata: ${titles.size} distinct titles, ${descriptions.size} descriptions, ${dynamicCards} dynamic OG URLs checked without API calls.`);
  console.log(`JSON-LD: ${blocks} blocks, ${nodes} typed nodes; ${Object.entries(types).map(([t, n]) => t + "=" + n).join(", ")}.`);
  if (vocabulary) console.log(`Schema.org: checked types, domains and nested object ranges against ${vocabulary.length} definitions.`);
  console.log(`Discovery: ${entries.length} sitemap entries, ${directory.length} directory links, ${corpus.length} corpus sources.`);
  console.log(`Images: ${images} img tags (${lazy} lazy), ${assets.size} distinct local files decoded.`);
  console.log(`SEO errors: ${problems.length}.`);
  if (problems.length) {
    for (const issue of problems) console.error(issue);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  server.close();
}
