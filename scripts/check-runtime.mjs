import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { chromium } from "playwright";
import { analytics, localPage } from "./local-page.mjs";

// Keep analytics pending until the controls have worked.
async function checkPage(browser, path, check, deviceScaleFactor = 2) {
  const pending = [];
  const page = await localPage(browser, { deviceScaleFactor, onAnalytics: (route) => pending.push(route) });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));

  await page.goto(path, { waitUntil: "domcontentloaded" });
  const menu = page.locator(".nav-toggle");
  await menu.click();
  assert.equal(await menu.getAttribute("aria-expanded"), "true");
  await page.keyboard.press("Escape");
  assert.equal(await menu.getAttribute("aria-expanded"), "false");
  assert(await menu.evaluate((el) => el === document.activeElement));
  await page.locator(".chat-toggle").click();
  assert(await page.locator("#chatInput").isVisible());
  await page.keyboard.press("Escape");
  assert(await page.locator(".chat-toggle").evaluate((el) => el === document.activeElement));
  const result = await check?.(page, deviceScaleFactor);

  assert.equal(pending.length, analytics.size);
  assert.deepEqual(new Set(pending.map((route) => route.request().url())), analytics);
  await Promise.all(pending.map((route) => route.fulfill({ contentType: "text/javascript", body: "" })));
  await page.waitForLoadState("load");
  assert.deepEqual(errors, []);
  await page.close();
  return result;
}

async function checkCalculator(page) {
  const step = page.locator(".calculator-step.active");
  const current = () => step.getAttribute("data-step");
  const first = step.locator(".calculator-option").first();
  const initialRange = (await first.locator("strong").textContent()).replace("Typical range: ", "");
  await first.dblclick();
  assert.equal(await current(), "2");
  assert(await first.evaluate((el) => el === document.activeElement));

  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter"); // auto-repeat on the newly focused option
  await page.keyboard.up("Enter");
  assert.equal(await current(), "3");
  await step.locator("[data-calculator-back]").click();
  assert.equal(await current(), "2");
  await step.locator('[data-value="medium"]').click();
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");

  assert.equal(await current(), "result");
  assert(await page.locator("#calculatorResult").evaluate((el) => el === document.activeElement));
  const estimate = await page.locator("#calculatorResult").textContent();
  assert.equal(estimate, initialRange);
  // A second click in the same spot must not follow a newly revealed link.
  const followed = await page.locator("#calculatorQuoteLink").evaluate((link) =>
    link.dispatchEvent(new MouseEvent("click", { detail: 2, bubbles: true, cancelable: true }))
  );
  assert.equal(followed, false);
  const quote = new URL(await page.locator("#calculatorQuoteLink").getAttribute("href"), page.url());
  assert.equal(quote.pathname, "/contact.html");
  assert(quote.searchParams.get("note").includes(estimate));
  await step.locator("[data-calculator-reset]").click();
  assert.equal(await current(), "1");
  assert.equal(await page.locator(".calculator-option.selected").count(), 0);
  return quote;
}

async function decodedSource(img) {
  await img.decode();
  return img.currentSrc;
}

async function checkPicture(page, photo, dpr, format) {
  await photo.scrollIntoViewIfNeeded();
  const preview = await photo.evaluate(decodedSource);
  const webp = await photo.evaluate((img) => img.src);
  const avif = webp.replace(/\.webp$/, ".avif");
  const full = format === "avif" ? avif : webp;
  assert.equal(preview, dpr === 2 ? full : full.replace("-1280.", "-640."));
  const downloads = [];
  const record = (request) => {
    if ([avif, webp].includes(request.url())) downloads.push(request.url());
  };
  page.on("request", record);
  await photo.click();
  const viewer = page.locator("dialog[open] .lightbox-image");
  assert.equal(await viewer.evaluate(decodedSource), full);
  assert.deepEqual(downloads, dpr === 2 ? [] : [full]);
  page.off("request", record);
  await page.keyboard.press("Escape");
}

async function checkGallery(page, dpr) {
  // Both WebP-only and AVIF+WebP photos exist. Neither format must depend on gallery order.
  const avif = 'source[type="image/avif"]';
  await checkPicture(page, page.locator(`.gallery-grid picture:not(:has(${avif})) img`).first(), dpr, "webp");
  await checkPicture(page, page.locator(`.gallery-grid picture:has(${avif}) img`).first(), dpr, "avif");

  await page.locator('[data-filter="hybrid"]').click();
  const matches = page.locator('.gallery-grid [data-category~="hybrid"] img');
  await matches.first().focus();
  await page.keyboard.press("Enter");
  const viewer = page.locator("dialog[open] .lightbox-image");
  await page.keyboard.press("ArrowLeft"); // wrap within the filter to a standalone img
  const last = matches.last();
  assert.equal(await viewer.getAttribute("alt"), await last.getAttribute("alt"));
  assert.equal(await viewer.evaluate(decodedSource), await last.evaluate((img) => img.src));
  await page.locator(".lightbox-next").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  assert.equal(await viewer.getAttribute("alt"), await matches.nth(1).getAttribute("alt"));
  await page.keyboard.press("Escape");
  assert(await matches.first().evaluate((el) => el === document.activeElement));

  // A click that arrives without moving focus must still return focus to that photo.
  await matches.nth(1).evaluate((img) => img.click());
  await viewer.waitFor();
  await page.keyboard.press("Escape");
  await page.locator("dialog[open]").waitFor({ state: "detached" });
  assert(await matches.nth(1).evaluate((el) => el === document.activeElement));
}

// object-fit: cover draws some photos wider than their slot. The chosen file must cover that width.
async function checkCroppedSources(browser, width) {
  const page = await localPage(browser, { deviceScaleFactor: 1 });
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/gallery.html");
  const undersized = await page.locator(".gallery-grid img").evaluateAll((images) => Promise.all(images.map(async (img) => {
    img.loading = "eager";
    await img.decode();
    const box = img.getBoundingClientRect();
    const ratio = img.getAttribute("width") / img.getAttribute("height");
    const needed = Math.max(box.width, box.height * ratio);
    const srcset = img.closest("picture")?.querySelector("source").srcset ?? img.srcset;
    const candidates = srcset.split(",").map((item) => {
      const [src, size] = item.trim().split(/\s+/);
      return { src: new URL(src, document.baseURI).href, width: Number.parseInt(size, 10) };
    });
    const chosen = candidates.find((c) => c.src === img.currentSrc).width;
    const largest = Math.max(...candidates.map((c) => c.width));
    return chosen < Math.min(needed, largest) * 0.95 ? `${img.currentSrc} (${chosen} < ${Math.round(needed)})` : null;
  })));
  assert.deepEqual(undersized.filter(Boolean), [], `undersized gallery photos at ${width}px`);
  await page.close();
}

async function checkPendingChat(page) {
  // Hold a synthetic reply entirely in Playwright; never send the request.
  await page.clock.install();
  let releaseReply;
  const pending = new Promise((resolve) => { releaseReply = resolve; });
  await page.route("**/api/chat", async (route) => {
    await pending;
    await route.fulfill({ json: { reply: "Synthetic reply [GALLERY:0]" } });
  });
  await page.locator(".chat-toggle").click();
  const request = page.waitForRequest("**/api/chat");
  await page.locator(".chat-quick-btn").first().press("Enter");
  await request;
  assert(await page.locator("#chatInput").evaluate((el) => el === document.activeElement && el.readOnly));
  await page.keyboard.press("Escape");
  assert(await page.locator("#chatPanel").isHidden());
  releaseReply();
  await page.getByText("Synthetic reply").waitFor({ state: "attached" });
  await page.clock.fastForward(500);
  assert.equal(await page.locator("dialog[open]").count(), 0, "a dismissed chat must not open a delayed photo");
  assert(await page.locator(".chat-toggle").evaluate((el) => el === document.activeElement));

  // When still engaged, Escape from the photo must return to the visible launcher.
  await page.keyboard.press("Enter");
  await page.locator("#chatInput").fill("Test photo");
  await page.keyboard.press("Enter");
  await page.getByText("Synthetic reply").nth(1).waitFor({ state: "attached" });
  await page.clock.fastForward(500);
  await page.locator("dialog[open]").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("dialog[open]").waitFor({ state: "detached" });
  assert(await page.locator(".chat-toggle").evaluate((el) => el === document.activeElement));
}

const browser = await chromium.launch();
try {
  const quote = await checkPage(browser, "/calculator.html", checkCalculator);
  await checkPage(browser, quote.href, async (page) => {
    for (const [field, param] of [["project", "project"], ["details", "note"]]) {
      assert.equal(await page.locator(`[name="${field}"]`).inputValue(), quote.searchParams.get(param));
    }
  });
  for (const dpr of [1, 2]) await checkPage(browser, "/gallery.html", checkGallery, dpr);
  for (const width of [560, 800, 900, 1440]) await checkCroppedSources(browser, width);
  await checkPage(browser, "/gallery.html", checkPendingChat);

  const checked = new Set(["calculator.html", "contact.html", "gallery.html"]);
  for (const dir of ["", "areas/", "guides/"]) {
    for (const file of await readdir(dir || ".")) {
      if (!file.endsWith(".html") || checked.has(dir + file)) continue;
      await checkPage(browser, "/" + dir + file);
      checked.add(dir + file);
    }
  }
  console.log(`Verified controls on ${checked.size} pages, including calculator, quote handoff and gallery, without analytics.`);
} finally {
  await browser.close();
}
