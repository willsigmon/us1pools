import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import { localPage } from "./local-page.mjs";

const runs = 11;
const choices = ["in-ground-vinyl", "medium", "premium", "summer"];

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return (sorted[mid] + sorted[sorted.length - 1 - mid]) / 2;
}

async function measure(browser, revision) {
  const page = await localPage(browser);
  // Change only the calculator script, with identical markup, fonts and browser.
  if (revision) {
    assert.match(revision, /^[0-9a-f]{7,40}$/i, "Pass a local baseline commit hash");
    const body = execFileSync("git", ["show", revision + ":calculator.js"]);
    await page.route("/calculator.js", (route) => route.fulfill({ contentType: "text/javascript", body }));
  }
  await page.goto("/calculator.html");
  await page.evaluate(async () => {
    await document.fonts.ready;
    const calculator = document.querySelector("#poolCalculator");
    window.stepTimes = [];
    calculator.addEventListener("click", (event) => {
      if (!event.target.closest(".calculator-option")) return;
      const start = performance.now();
      calculator.addEventListener("focusin", ({ target }) => {
        requestAnimationFrame(() => {
          if (target === document.activeElement && target.closest(".calculator-step.active") && target.offsetHeight) {
            window.stepTimes.push(performance.now() - start);
          }
        });
      }, { once: true });
    }, { capture: true });
  });

  let count = 0;
  for (let run = 0; run < runs; run++) {
    if (run) {
      await page.locator("[data-calculator-reset]").click();
      await page.locator('[data-step="1"] .calculator-option:focus').waitFor();
    }
    for (const choice of choices) {
      await page.locator(`[data-value="${choice}"]`).click();
      await page.waitForFunction((n) => window.stepTimes.length === n, ++count);
    }
  }
  const times = await page.evaluate(() => window.stepTimes);
  const quote = await page.locator("#calculatorQuoteLink").getAttribute("href");
  await page.close();
  const ms = median(times);
  console.log(`${revision || "Working tree"}: ${ms.toFixed(1)} ms median click to next focused frame (${times.length} steps)`);
  return { ms, quote };
}

const browser = await chromium.launch();
try {
  const baseline = process.argv[2] && await measure(browser, process.argv[2]);
  const current = await measure(browser);
  if (baseline) {
    assert.equal(current.quote, baseline.quote, "Quote changed");
    console.log(`${(baseline.ms / current.ms).toFixed(1)}× faster for this interaction; quote unchanged.`);
  }
} finally {
  await browser.close();
}
