import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isAllowedOrigin, isBodyWithinLimit, verifyTurnstile } from "../api/_utils.js";
import contactHandler from "../api/contact.js";
import chatHandler from "../api/chat.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function mockRes() {
  const headers = {};
  return {
    statusCode: 0,
    payload: null,
    headers,
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    status(code) { this.statusCode = code; return this; },
    json(data) { this.payload = data; return this; },
  };
}

test("isAllowedOrigin rejects missing or cross-origin in production and allows production host", () => {
  assert.equal(isAllowedOrigin({ headers: { origin: "https://www.us1pools.com" } }, { VERCEL_ENV: "production" }), true);
  assert.equal(isAllowedOrigin({ headers: { origin: "https://evil.example" } }, { VERCEL_ENV: "production" }), false);
  assert.equal(isAllowedOrigin({ headers: {} }, { VERCEL_ENV: "production" }), false);
  assert.equal(isAllowedOrigin({ headers: {} }, {}), true);
});

test("verifyTurnstile skips when secret unset and verifies when configured", async () => {
  const skipped = await verifyTurnstile("", { env: {} });
  assert.equal(skipped.ok, true);
  assert.equal(skipped.skipped, true);

  const missing = await verifyTurnstile("", { env: { TURNSTILE_SECRET_KEY: "sec" } });
  assert.equal(missing.ok, false);

  const ok = await verifyTurnstile("tok_ok", {
    env: { TURNSTILE_SECRET_KEY: "sec" },
    fetchImpl: async () => ({ ok: true, json: async () => ({ success: true }) }),
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.skipped, false);
});

test("contact and chat handlers reject bad origin (403) and oversized payloads (413)", async () => {
  const res1 = mockRes();
  await contactHandler({ method: "POST", headers: { origin: "https://evil.example", host: "www.us1pools.com" }, body: {} }, res1);
  assert.equal(res1.statusCode, 403);

  const res2 = mockRes();
  await chatHandler({ method: "POST", headers: { origin: "https://evil.example", host: "www.us1pools.com" }, body: { message: "hi" } }, res2);
  assert.equal(res2.statusCode, 403);

  assert.equal(isBodyWithinLimit({ headers: {}, body: { message: "x".repeat(20000) } }), false);
});

test("vercel.json enables cleanUrls and CSP permits YouTube embeds and Turnstile", () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
  assert.equal(cfg.cleanUrls, true);
  const csp = cfg.headers[0].headers.find((h) => h.key === "Content-Security-Policy").value;
  assert.match(csp, /frame-src[^;]*https:\/\/www\.youtube-nocookie\.com/);
  assert.match(csp, /frame-src[^;]*https:\/\/www\.youtube\.com/);
  assert.match(csp, /frame-src[^;]*https:\/\/challenges\.cloudflare\.com/);
  assert.match(csp, /script-src[^;]*https:\/\/challenges\.cloudflare\.com/);
});

test("zero true color emojis, zero LightStream mentions, zero fake Maps ID, and zero transition: all", () => {
  const emojiRe = /\p{Emoji_Presentation}/u;
  const skipDirs = new Set([".git", "node_modules", "docs"]);
  function walk(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      if (skipDirs.has(e.name)) return [];
      const full = path.join(dir, e.name);
      return e.isDirectory() ? walk(full) : [full];
    });
  }
  for (const file of walk(root).filter((f) => /\.(html|css|js|ts|txt)$/.test(f) && !f.endsWith("api.test.mjs"))) {
    const rel = path.relative(root, file);
    const content = fs.readFileSync(file, "utf8");
    assert.equal(content.match(emojiRe), null, `${rel} contains emoji`);
    assert.doesNotMatch(content, /lightstream/i, `${rel} mentions retired LightStream`);
    assert.doesNotMatch(content, /0x1234567890abcdef/i, `${rel} contains fake Maps Place ID`);
    assert.doesNotMatch(content, /Built for search \+ sharing/i, `${rel} contains dev OG copy`);
    if (rel === "styles.css") {
      assert.doesNotMatch(content, /transition:\s*all/i, "styles.css contains transition: all");
    }
    if (rel === "script.js") {
      assert.doesNotMatch(content, /card\.innerHTML\s*=/, "script.js contains card.innerHTML XSS sink");
      assert.doesNotMatch(content, /feTurbulence/, "script.js contains feTurbulence GPU filter");
    }
  }
});
