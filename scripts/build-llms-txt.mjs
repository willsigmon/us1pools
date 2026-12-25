#!/usr/bin/env node
// Build llms-full.txt from every HTML page's body content.
// Strips chrome (header, footer, nav, scripts, styles, JSON-LD).
// Run after content changes: `node scripts/build-llms-txt.mjs`

import { readFile, writeFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const PAGES = [
  { file: "index.html", title: "Home" },
  { file: "about.html", title: "About" },
  { file: "pools.html", title: "Pools and Spas Overview" },
  { file: "above-ground.html", title: "Above-Ground Pools" },
  { file: "in-ground.html", title: "In-Ground Pools" },
  { file: "hot-tubs.html", title: "Hot Tubs and Swim Spas" },
  { file: "chill.html", title: "Chill Therapy Series" },
  { file: "liners.html", title: "Vinyl Liners" },
  { file: "services.html", title: "Services" },
  { file: "gallery.html", title: "Gallery" },
  { file: "videos.html", title: "How-To Videos" },
  { file: "calculator.html", title: "Pool Cost Calculator" },
  { file: "contact.html", title: "Contact" },
  { file: "faq.html", title: "Frequently Asked Questions" },
  { file: "payment.html", title: "Pay Online" },
  { file: "privacy-policy.html", title: "Privacy Policy" },
  { file: "terms.html", title: "Terms of Service" },
  { file: "guides/pool-care.html", title: "Pool Care Guide" },
];

async function findAreaPages() {
  const dir = join(ROOT, "areas");
  const files = await readdir(dir);
  return files
    .filter((f) => f.endsWith(".html"))
    .sort()
    .map((f) => ({
      file: `areas/${f}`,
      title: `Service Area: ${f.replace(".html", "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}`,
    }));
}

function htmlToText(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    // The estimate is computed on selection; the empty result is not a quote.
    .replace(/<div class="calculator-result"[^>]*>[\s\S]*?<\/div>/gi, "")
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
    .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, "")
    .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, "")
    .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, "")
    .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&prime;/g, "′")
    .replace(/&Prime;/g, "″")
    .replace(/&times;/g, "×")
    .replace(/&ldquo;/g, "“")
    .replace(/&rdquo;/g, "”")
    .replace(/&middot;/g, "·")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/^[ \t]+|[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function main() {
  const areaPages = await findAreaPages();
  const allPages = [...PAGES, ...areaPages];
  const directory = await readFile(join(ROOT, "llms.txt"), "utf8");
  const contact = directory.match(/^## Contact\n([\s\S]*?)^## /m)?.[1].trim();
  if (!contact) throw new Error("Missing contact details in llms.txt");

  const sections = [
    "# US-1 Pools — Full Site Content",
    "",
    "> Plain-text corpus of the indexable pages on us1pools.com. Generated for AI crawlers and language models.",
    "",
    "## Contact and Current Hours",
    "",
    contact,
    "",
  ];

  for (const page of allPages) {
    const html = await readFile(join(ROOT, page.file), "utf8");
    const text = htmlToText(html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? "");
    if (!text) throw new Error(`Missing main content in ${page.file}`);
    const source = html.match(/<link\s+rel="canonical"\s+href="(https:\/\/www\.us1pools\.com\/[^"]*)"/i)?.[1];
    if (!source) throw new Error(`Missing canonical URL in ${page.file}`);
    sections.push(`## ${page.title}`, `Source: ${source}`, "", text, "", "---", "");
  }

  const file = join(ROOT, "llms-full.txt");
  const output = sections.join("\n");
  if (process.argv.includes("--check")) {
    if (output !== (await readFile(file, "utf8"))) throw new Error("Stale llms-full.txt; run npm run build:llms");
    console.log(`Verified llms-full.txt (${allPages.length} pages)`);
    return;
  }
  await writeFile(file, output);
  console.log(`Wrote llms-full.txt (${allPages.length} pages)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
