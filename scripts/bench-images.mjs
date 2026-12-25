// Compare from either the checkout or a static archive as the current directory.
// Payload = bytes of local files requested, not a network or load-time estimate.
import { stat } from "node:fs/promises";
import { chromium } from "playwright";
import { localPage } from "./local-page.mjs";

const samples = [
  ["gallery.html", 390], ["gallery.html", 700], ["areas/durham.html", 390],
  ["guides/pool-care.html", 390], ["index.html", 390],
];
const browser = await chromium.launch();
try {
  console.log("file width dpr initial_requests initial_bytes total_bytes first_source");
  for (const deviceScaleFactor of [1, 2]) {
    for (const [file, width] of samples) {
      const page = await localPage(browser, { deviceScaleFactor });
      await page.setViewportSize({ width, height: 844 });
      const requests = [];
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (request.resourceType() === "image" && url.origin === "https://site.test") requests.push("." + url.pathname);
      });
      const bytes = async () => (await Promise.all(requests.map((file) => stat(file))))
        .reduce((sum, info) => sum + info.size, 0);
      await page.goto("/" + file, { waitUntil: "networkidle" });
      const count = requests.length;
      const initial = await bytes();
      // Include below-the-fold images separately; exclude the empty dialog image.
      await page.locator("img[src]").evaluateAll((images) => Promise.all(images.map((img) => {
        img.loading = "eager";
        return img.decode();
      })));
      const first = await page.locator("main img").first().evaluate((img) => img.currentSrc.split("/").pop());
      console.log(file, width, deviceScaleFactor, count, initial, await bytes(), first);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
