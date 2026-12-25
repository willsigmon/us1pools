// node scripts/check-accessibility.mjs <local path to axe.min.js> — see the Client Care audit.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { localPage } from "./local-page.mjs";
import { pages } from "./local-site.mjs";

if (!process.argv[2]) throw Error("Pass a local axe-core bundle (axe.min.js) as the first argument");
const bundle = await readFile(process.argv[2], "utf8");
const viewports = [[320, 568], [390, 844], [1440, 900]];
const results = { critical: 0, serious: 0, moderate: 0, minor: 0 };
const incomplete = {};
const failures = [];
const contrast = [];
let version, scans = 0, skips = 0, overflow = 0;
const browser = await chromium.launch();

// axe cannot resolve the photo + gradient. Compare two identical renders, masking
// the glyphs with transparent text to sample the background directly behind them.
async function captionContrast(page) {
  const caption = page.locator(".cover figcaption");
  const capture = () => caption.screenshot({ animations: "disabled" }).then((png) => png.toString("base64"));
  const normal = await capture();
  const mask = await page.addStyleTag({ content: ".cover figcaption { -webkit-text-fill-color: transparent }" });
  const blank = await capture();
  await mask.evaluate((el) => el.remove());
  return caption.evaluate(async (el, pngs) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const pixels = async (png) => {
      const img = new Image();
      img.src = "data:image/png;base64," + png;
      await img.decode();
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, img.width, img.height).data;
    };
    const [normal, blank] = await Promise.all(pngs.map(pixels));
    const linear = (v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
    const light = (data, i = 0) => .2126 * linear(data[i] / 255) + .7152 * linear(data[i+1] / 255) +
      .0722 * linear(data[i+2] / 255);
    ctx.fillStyle = getComputedStyle(el).color;
    ctx.fillRect(0, 0, 1, 1);
    const fg = light(ctx.getImageData(0, 0, 1, 1).data);
    let min = Infinity;
    for (let i = 0; i < normal.length; i += 4) {
      if (normal[i] === blank[i] && normal[i+1] === blank[i+1] && normal[i+2] === blank[i+2]) continue;
      const bg = light(blank, i);
      min = Math.min(min, (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05));
    }
    return min;
  }, [normal, blank]);
}

async function scan(page, label) {
  const data = await page.evaluate(async () => {
    const { violations, incomplete } = await axe.run(document);
    return {
      version: axe.version,
      overflow: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) - innerWidth,
      issues: violations.flatMap((rule) => rule.nodes.map((node) => ({
        id: rule.id, impact: node.impact ?? rule.impact, target: node.target.join(" "),
      }))),
      review: incomplete.map((rule) => rule.id),
    };
  });
  version = data.version;
  scans++;
  if (data.overflow > 0) {
    overflow++;
    failures.push(`${label}: horizontal overflow ${data.overflow}px`);
  }
  for (const issue of data.issues) {
    results[issue.impact]++;
    const detail = `${label}: ${issue.impact} ${issue.id} on ${issue.target}`;
    if (["critical", "serious"].includes(issue.impact)) failures.push(detail);
    else console.warn(detail);
  }
  for (const rule of data.review) incomplete[rule] = (incomplete[rule] ?? 0) + 1;
}

async function checkControls(page, file, label, width) {
  const press = (key) => page.keyboard.press(key);
  if (file === "/index.html") {
    const ratio = await captionContrast(page);
    contrast.push(`${width}px=${ratio.toFixed(2)}:1`);
    if (!Number.isFinite(ratio) || ratio < 4.5) failures.push(label + ": low or unmeasurable caption contrast");
    const chat = page.locator(".chat-toggle");
    assert(await chat.evaluate((button) => {
      const a = button.getBoundingClientRect();
      return [...document.querySelectorAll(".hero .btn")].every((btn) => {
        const b = btn.getBoundingClientRect();
        return b.top >= a.bottom || b.bottom <= a.top || b.left >= a.right || b.right <= a.left;
      });
    }), label + ": chat covers a hero action");
    await chat.press("Enter");
    await scan(page, label + " chat");
    assert(await chat.evaluate((button) => {
      const rect = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    }), label + ": chat close control obscured");
    await press("Escape");
    if (width <= 1024) await page.locator(".nav-toggle").press("Space");
    const dropdown = page.locator(".dropdown-toggle");
    await dropdown.press("Enter");
    await press("Tab");
    assert(await page.locator(".dropdown-menu a").first().evaluate((el) => el === document.activeElement));
    await scan(page, label + " navigation");
    const external = page.locator('.dropdown-menu [target="_blank"]').first();
    // Simulate returning from a new tab without opening it or contacting a supplier.
    await external.evaluate((link) => link.addEventListener("click", (event) => event.preventDefault(), { once: true }));
    await external.press("Enter");
    assert(await external.evaluate((link) => link === document.activeElement && link.checkVisibility()));
    await press("Escape");
    assert(await dropdown.evaluate((el) => el === document.activeElement));
    if (width <= 1024) await press("Escape");
  } else if (file === "/gallery.html") {
    await page.locator(".gallery-grid img").first().press("Enter");
    await page.locator("dialog[open] img").evaluate((img) => img.decode());
    for (const name of ["Close photo viewer", "Previous photo", "Next photo"]) {
      assert(await page.getByRole("button", { name, exact: true }).isVisible());
    }
    await scan(page, label + " lightbox");
    await press("Escape");
  } else if (file === "/faq.html") {
    await page.locator("summary").first().press("Enter");
    await page.locator("details[open]").waitFor();
    await scan(page, label + " answer");
  } else if (file === "/calculator.html") {
    for (const step of ["2", "3", "4", "result"]) {
      await page.locator(".calculator-step.active .calculator-option").first().press("Enter");
      await page.locator(`.calculator-step.active[data-step="${step}"]`).waitFor();
      await scan(page, label + " step " + step);
    }
  }
}

async function checkDeferredLayout(page) {
  const positions = () => page.evaluate(async () => {
    await document.fonts.ready;
    return [
      document.querySelector("main").getBoundingClientRect().top,
      document.querySelector(".utility-links").getBoundingClientRect().left,
    ];
  });
  for (const width of [320, 768, 1025]) {
    await page.setViewportSize({ width, height: 844 });
    let before;
    await page.route("https://site.test/script.js", async (route) => {
      await page.locator("main").waitFor();
      before = await positions();
      await route.fallback();
    }, { times: 1 });
    await page.goto("/");
    assert.deepEqual(await positions(), before, `Launcher shifted the page at ${width}px`);
  }
}

async function checkResize(page) {
  const resize = (width) => page.setViewportSize({ width, height: 768 });
  const focused = (selector) => page.waitForFunction((css) => {
    const active = document.activeElement;
    if (!active.matches(css)) return false;
    const rect = active.getBoundingClientRect();
    return active.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  }, selector);
  await page.goto("/");
  await page.evaluate(() => scrollTo(0, 2100));
  await page.locator(".chat-toggle").click();
  await resize(390);
  await focused("#chatInput");
  await page.keyboard.press("Escape");
  await focused(".chat-toggle");
  await page.locator(".nav-toggle").press("Enter");
  await page.locator(".dropdown-toggle").press("Enter");
  await page.keyboard.press("Tab");
  await resize(1440);
  await focused(".dropdown-toggle");
  await page.locator(".nav-primary > a").first().focus();
  await resize(390);
  await focused(".nav-toggle");
}

try {
  for (const [width, height] of viewports) {
    const page = await localPage(browser, { deviceScaleFactor: 1 });
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    page.on("pageerror", (err) => failures.push(`${page.url()}: ${err.message}`));
    for (const file of pages.keys()) {
      const label = `${file} @ ${width}`;
      await page.goto(file);
      await page.evaluate(() => document.fonts.ready);
      await page.addScriptTag({ content: bundle });
      await scan(page, label);
      await page.keyboard.press("Tab");
      assert(await page.locator(".skip-link").evaluate((el) => el === document.activeElement), label + ": first Tab");
      await page.keyboard.press("Enter");
      assert(await page.locator("main").evaluate((el) => el === document.activeElement), label + ": skip target");
      skips++;
      await checkControls(page, file, label, width);
    }
    if (width === 1440) {
      await checkResize(page);
      await checkDeferredLayout(page);
    }
    await page.close();
  }
  console.log(`Chromium ${browser.version()}, axe-core ${version}, viewports ${viewports.map((v) => v.join("x")).join(", ")}.`);
  console.log(`${pages.size} pages, ${skips} keyboard skip checks, ${scans} scans including interactive states, ${overflow} with overflow.`);
  console.log("Resize focus and deferred launcher layout OK. Minimum hero caption contrast:", contrast.join(", "));
  console.log("Violation nodes:", JSON.stringify(results));
  console.log("Incomplete rule occurrences (manual review):", JSON.stringify(incomplete));
  if (failures.length) {
    for (const message of failures) console.error(message);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
