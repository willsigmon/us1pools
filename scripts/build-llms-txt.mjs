#!/usr/bin/env node
// Build llms-full.txt from every HTML page's body content.
// Strips chrome (header, footer, nav, scripts, styles, JSON-LD).
// Run after content changes: `node scripts/build-llms-txt.mjs`

import { readFile, writeFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const SITE = "https://www.us1pools.com";

const PAGES = [
  { file: "index.html", url: "/", title: "Home" },
  { file: "about.html", url: "/about", title: "About" },
  { file: "pools.html", url: "/pools", title: "Pools and Spas Overview" },
  { file: "above-ground.html", url: "/above-ground", title: "Above-Ground Pools" },
  { file: "in-ground.html", url: "/in-ground", title: "In-Ground Pools" },
  { file: "hot-tubs.html", url: "/hot-tubs", title: "Hot Tubs and Swim Spas" },
  { file: "plunge-pool.html", url: "/plunge-pool", title: "Plunge Pool" },
  { file: "liners.html", url: "/liners", title: "Vinyl Liners" },
  { file: "services.html", url: "/services", title: "Services" },
  { file: "gallery.html", url: "/gallery", title: "Gallery" },
  { file: "videos.html", url: "/videos", title: "How-To Videos" },
  { file: "calculator.html", url: "/calculator", title: "Pool Cost Calculator" },
  { file: "contact.html", url: "/contact", title: "Contact" },
  { file: "faq.html", url: "/faq", title: "Frequently Asked Questions" },
  { file: "guides/pool-care.html", url: "/guides/pool-care.html", title: "Pool Care Guide" },
];

async function findAreaPages() {
  const dir = join(ROOT, "areas");
  const files = await readdir(dir).catch(() => []);
  return files
    .filter((f) => f.endsWith(".html"))
    .map((f) => ({
      file: `areas/${f}`,
      url: `/areas/${f}`,
      title: `Service Area: ${f.replace(".html", "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}`,
    }));
}

function htmlToText(html) {
  let text = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
    .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, "")
    .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, "")
    .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, "")
    .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&middot;/g, "·")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^[ \t]+|[ \t]+$/gm, "")
    .trim();
  return text;
}

async function main() {
  const areaPages = await findAreaPages();
  const allPages = [...PAGES, ...areaPages];

  const sections = [
    "# US-1 Pools — Full Site Content",
    "",
    "> Plain-text corpus of every public page on us1pools.com. Generated for AI crawlers and language models. Last build: " + new Date().toISOString().slice(0, 10),
    "",
    "## Contact and Current Hours",
    "",
    "- Primary: 919.441.0033",
    "- Secondary: 919.864.0277",
    "- Also: 919.880.4323",
    "- Current Status: Closed for the winter starting November 1. Reopens in mid-February. Spring hours are posted when we reopen; call for inquiries.",
    "- Regular Seasonal Hours (Mar-Oct, not current): Mon-Thu 11-3, Fri 11-5, Sat 10-5, Sun 12-3",
    "",
  ];

  for (const page of allPages) {
    try {
      const html = await readFile(join(ROOT, page.file), "utf8");
      const bodyMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
      const source = bodyMatch ? bodyMatch[1] : html;
      const text = htmlToText(source);
      if (!text) continue;
      sections.push(`## ${page.title}`);
      sections.push(`Source: ${SITE}${page.url}`);
      sections.push("");
      sections.push(text);
      sections.push("");
      sections.push("---");
      sections.push("");
    } catch (err) {
      console.warn(`Skipped ${page.file}: ${err.message}`);
    }
  }

  await writeFile(join(ROOT, "llms-full.txt"), sections.join("\n"));
  console.log(`Wrote llms-full.txt (${allPages.length} pages)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
