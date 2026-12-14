const origin = "https://site.test";
const staticPath = /^\/(?:assets\/|(?:areas\/|guides\/)?[\w-]+\.(?:html|css|js)$)/;
export const analytics = new Set([
  origin + "/_vercel/insights/script.js",
  origin + "/_vercel/speed-insights/script.js",
  "https://plausible.io/js/script.js",
]);

// No server, live analytics, API calls or remote assets in browser checks.
export async function localPage(browser, { deviceScaleFactor = 2, onAnalytics } = {}) {
  const page = await browser.newPage({
    baseURL: origin,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor,
    locale: "en-US",
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(5000);
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() !== "GET") return route.abort();
    if (analytics.has(url.href)) return onAnalytics ? onAnalytics(route) : route.abort();
    if (url.origin !== origin || !staticPath.test(url.pathname)) return route.abort();
    return route.fulfill({ path: url.pathname.slice(1) });
  });
  return page;
}
