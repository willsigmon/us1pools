# US-1 Pools | Client Care technical audit — December 19, 2026

> Follow-up: the [January 2, 2027 review](client-care-seo-review-2027-01-02.md) records what changed after `main` was merged into this branch.

**Scope:** `108e242` (origin/main at start) → `584517d` (tested site and checks), branch `codex/client-care-seo-a11y-20261219`. This is a local audit for a **draft**. Not a production release, an indexing submission, a live payment test, or a claim about rankings or real-user speed.

**Result:** All 25 indexable pages are reachable from the homepage. All 26 HTML files (including the error template), 939 internal link occurrences and 34 fragments passed. All 47 JSON-LD blocks parsed and passed the site checks. Across 102 Chromium scans there was no horizontal overflow or axe violation. The full results, manual review limitations and reproducible commands are below.

## Findings and fixes

| Check | Baseline | After |
| --- | --- | --- |
| Canonical, unique title, unique description, one main H1 | 26/26 each | 26/26; no skipped levels or duplicate IDs |
| Internal links / fragments broken | 0 / 0 | 0 / 0; 38 home links and 7 area links now point to `/` and `/#service-areas` |
| Pages with OG site name / type / URL | 17 / 25 / 25 | 26 / 26 / 26; all OG URLs match canonical |
| Explicit Twitter image; paired OG/Twitter image alt and OG dimensions | 24; 12 | 25; 25. Protected contact page still has `og:image` only for the image |
| Sitemap / short directory / full corpus | 27 / 24 / 22 | 27 / 25 / 25. Sitemap also lists the two text files |
| JSON-LD syntax / typed objects / out-of-domain properties | 51 of 51 parsed / 337 / 9 | 47 of 47 parsed / 308 / 0 |
| Top-level LocalBusiness / Service | 9 / 1 | 2 / 13; one shared business identity, including About’s embedded business |
| Unpriced, in-stock AggregateOffers | 5 | 0; no prices added or changed |
| FAQPage blocks / questions | 5 / 17, including 11 not on the page | 1 / 6, all matched to the visible questions and answers |
| Breadcrumb trails with incomplete intermediate items | 1 of 21 | 0 of 21 |
| Gallery image objects / visible photos | 12 / 36 | 36 / 36, matching captions, URLs and dimensions |
| Image tags with alt + dimensions / lazy images | 121 / 80 | 121 / 83. Count includes intentionally empty alt attributes |
| Initial axe critical or serious violations / overflowing views | 0 / 0 in 78 page views | 0 / 0 in 78 page views plus 24 interactive states |
| Minimum measured home caption contrast at 320 / 390 / 1440 px | 2.38 / 8.30 / 7.01 to 1 | 9.76 / 12.97 / 7.01 to 1 |

### Search and machine-readable content

- **Local identity:** Seven area pages described apparent branches at the Franklinton address; six had a different coordinate pair from the home and contact pages. Each now describes a [Service](https://schema.org/Service) in its actual city, with the existing `/#business` provider. See [Durham](../../areas/durham.html#L250) and [services](../../services.html#L256). The home and services lists use the seven named cities, not the entire state. About’s founders now match [the existing introduction](../../about.html#L103).
- **Offers:** The five sales pages describe quote-based categories, not specific items with verified inventory. The old AggregateOffers asserted stock but supplied no [lowPrice](https://developers.google.com/search/docs/appearance/structured-data/product-snippet). Replaced only the metadata with service descriptions; retained photos and the named provider. [Example](../../above-ground.html#L270). Aligned the service catalog to all nine headings and included Chill Therapy in the five-entry pools list.
- **On-page evidence:** Retained the [real FAQ](../../faq.html#L213). Removed only metadata-only FAQ blocks on above-ground, in-ground, hot-tubs and the guide, following [structured data visibility guidance](https://developers.google.com/search/docs/appearance/structured-data/sd-policies). [The guide](../../guides/pool-care.html#L266) now mirrors all six checklist items instead of five different instructions; removed the intermediate “Guides” crumb that had [no destination](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb). Matched [gallery schema](../../gallery.html#L434) to the current gallery. No customer-facing body text removed.
- **Schema semantics:** Kept page-level [speakable](https://schema.org/speakable) and [dateModified](https://schema.org/dateModified) on suitable page/creative-work nodes rather than on a business, service or product. Validated the selectors, property domains and nested object types using the [Schema.org vocabulary](https://schema.org/docs/developers.html). This validates the site's shapes and references, not every possible literal, the truth of owner-supplied facts or Google feature eligibility.
- **Cards, links and discovery:** Completed missing card data on 13 pages, including the videos image and error-page type/URL. Verified local static card dimensions by decoding. Checked 13 dynamic card URL parameters without invoking the OG API. The error template is `noindex,follow` and absent from discovery files. [Canonical home links](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) now use the root. Other working file-backed links retain README-style static preview support; the nested area and guide URLs really do use `.html`. Top-level clean URLs are literal rewrites, not a site-wide clean-URL rule.
- **Sitemap:** [robots.txt](../../robots.txt) already points to the correct sitemap and allows general crawling. Replaced uniform November 25 [lastmod](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) dates with significant changes: December 11 for contact/payment/privacy/FAQ (`54c70d1`), December 17 for calculator/terms (`cf00f4b`), and December 19 for the other 21 entries. Did not treat a root-link-only edit as a new article date. The validator checks URL sets, calendar dates and agreement with JSON-LD modification dates.
- **Text discovery:** Added payment to [llms.txt](../../llms.txt) and payment, privacy and terms to [llms-full.txt](../../llms-full.txt); corrected the FAQ summary and avoided claiming a single drive radius. [The generator](../../scripts/build-llms-txt.mjs#L79) now reads actual canonicals, sorts area pages, fails on missing inputs, reuses current hours and supports `--check`. Removed 49 residual HTML entities, redundant whitespace and the calculator's empty `$0 - $0` UI placeholder from extracted text. All nonzero dollar figures were preserved. The corpus increased from 52,290 to 61,109 bytes because it includes three more pages.

### Accessibility, behavior and assets

1. At 390 × 844, the floating assistant covered **42 × 32 px** of the estimate action. [The launcher](../../script.js#L274) now occupies the existing utility row at narrow widths, with no button intersection. The desktop launcher remains fixed. The conversation log can be keyboard-scrolled. During a simulated pending reply the quick-action button used to disappear, dropping focus to the body and preventing Escape. The focused input now stays read-only during the request, then becomes editable. No live chat requests.
2. On the Hybrid filter, moving to another photo could show an unrelated category. Next moved focus to Close, so a second Enter dismissed the viewer. [The lightbox](../../gallery.js#L86) now cycles the filtered set, announces the caption, retains focus on the selected control and lets the native dialog restore the opener. Standalone photos open at full size. The assistant's explicit photo indices still refer to the whole collection. Navigation also keeps new-tab or phone links visible instead of hiding the focused item.
3. The three-line mobile caption extended past its shadow. [Extended only the backing gradient](../../styles.css#L885); typography, colors and copy were retained. Axe could not resolve the photo, so the test compares identical screenshots with and without painted glyphs, using foreground and underlying pixel luminance against the [4.5:1 normal-text threshold](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Reviewed mobile and desktop screenshots after image decode. Additional sampling across ten widths from 320 to 1440 put the lowest large H1 sample at 3.39:1 (3:1 threshold).
4. The original runtime test assumed the first gallery photo always had an AVIF source; the newer first photo only has WebP. [Test both actual source types](../../scripts/check-runtime.mjs#L76) at 1×/2× and reject duplicate full-size downloads, rather than skipping the assertion. The first gallery photo remains eager. Three later images became lazy, 48 responsive declarations now follow the grid, and two portrait thumbnails correctly advertise 480w despite their `-640` filenames. Seven area pages and the guide reuse existing AVIF sources with WebP fallbacks. The eight repeated contextual photos remain decorative; the badges are reserved for PR #31.

**Measured initial image payload** (844px high; new local browser context per sample, including logo):

| Page and width | 1× bytes before → after | 2× bytes before → after |
| --- | ---: | ---: |
| Gallery 390px | 878,944 → 687,890 (−21.7%) | 3,254,547 → 2,515,694 (−22.7%) |
| Gallery 700px | 4,804,148 → 1,266,526 (−73.6%) | 4,804,148 → 1,266,526 (−73.6%) |
| Durham 390px | 95,188 → 58,926 (−38.1%) | 346,902 → 194,617 (−43.9%) |
| Pool care 390px | 94,140 → 58,591 (−37.8%) | 325,160 → 184,867 (−43.1%) |
| Home 390px | 290,536 → 290,536 | 786,236 → 786,236 |

[The benchmark](../../scripts/bench-images.mjs) sums requested file sizes at network idle, then forces every source image to decode. At 390px, gallery requests dropped from 14 to 11 initially, not when viewing every image. At 700px a 299px slot now selects 640 instead of 1280 at both densities. These are file bytes, not transfer timings or field Core Web Vitals. No new image binaries, fonts, runtime libraries or project dependencies.

## Same-thread self-audit

Ranked by impact after first implementation. These were reproduced against the working diff, not inferred from the initial axe score.

| Rank | Evidence | Correction and regression check |
| --- | --- | --- |
| 1 | [script.js:452](../../script.js#L452): a delayed synthetic gallery response after Escape still opened a modal (`1 !== 0`); closing a requested photo could return focus to `BODY`. | Check that chat is still open and the photo exists. Focus the launcher before the modal opens. [Pending-reply test](../../scripts/check-runtime.mjs#L121) now sees 0 dialogs after dismissal, 1 on an active request, then focus on the launcher. |
| 2 | [script.js:275](../../script.js#L275) and [script.js:73](../../script.js#L73): after scrolling 2,100px and resizing 1440 → 390, the active input was at y=−1586; navigation lost focus in both breakpoint directions. | Refocus the relocated control and reveal its row. Restore focus when the browser hides a navigation control, including blur before the media change event. [Hit tests](../../scripts/check-accessibility.mjs#L160) put the input at y=514 in a 768px-tall viewport; desktop dropdown/mobile toggle landed at y=64/65. |
| 3 | [styles.css:728](../../styles.css#L728): holding the deferred script moved the 320px page down 19px and the 768px payment link left 64px. The largest isolated layout-shift observation was 0.0726. | Reserve only the launcher slot until attached. Zero launch-induced shift in the follow-up sweep of 13 widths (320–1440). [Regression check](../../scripts/check-accessibility.mjs#L139) holds the actual script at 320, 768 and 1025. |

**Also fixed a test blind spot:** the first crawler kept only the last dimensions per repeated URL. A disposable copy with `404.html:53` changed from `480` to `479` falsely produced `SEO errors: 0.` Now [every declaration](../../scripts/check-seo.mjs#L61) is checked against [one decode per file](../../scripts/check-seo.mjs#L228). The same negative fixture exits 1 with `/404.html: /assets/images/logo.webp does not match decoded 480x198`. The checkout passes. Remaining limitations and owner decisions follow.

## PR boundaries and owner decisions

Checked open PRs and compared their changed paths with `git diff --name-only 108e242` before publication. File overlap is not a claim of a clean merge; several PRs were already conflicting against main.

| PR | Overlap and handling |
| --- | --- |
| [#31](https://github.com/willsigmon/us1pools/pull/31) | About and index overlap only outside its protected work. The self-scored [4.5 / 59 aggregate and reviews](../../index.html#L894) remain, already covered by #31. Both badge files’ alt attributes at [index:137/141](../../index.html#L137) and [about:135](../../about.html#L135) are unchanged. Reconcile #31 separately. |
| [#28](https://github.com/willsigmon/us1pools/pull/28) | 24 HTML paths; no script tags, monitoring, dependency, README, API or configuration edits. |
| [#27](https://github.com/willsigmon/us1pools/pull/27) | 24 HTML paths, script.js, styles.css and both text indexes. Targeted edits only; no redesign, CSP, DNS or release changes. Reconcile overlapping files before any future merge. |
| [#25](https://github.com/willsigmon/us1pools/pull/25) | Zero paths. [Contact](../../contact.html#L14) has an OG image but no explicit Twitter image, OG dimensions or card alt text. Leave that follow-up to the form branch. |
| [#24](https://github.com/willsigmon/us1pools/pull/24) | Zero paths. No manifest or lockfile changes. |

**Owner questions, not changed here:**

- Which service-time claim should be published? Home says [within 30 minutes](../../index.html#L625) and [25 for Durham](../../index.html#L652); [Durham says about 40](../../areas/durham.html#L138). Confirm before changing visible copy.
- What is the exact reopening date and spring schedule? The [closure](../../index.html#L844) starts November 1 without an end date, the copy says mid-February, and [the script](../../script.js#L118) switches in March. No invented dates.
- Can the owner confirm actual video upload dates? All seven [video records](../../videos.html#L318) use January 1, 2023. IDs were matched to the page, not verified against YouTube. No fabricated dates or durations.
- As in [HANDOFF](../../HANDOFF.md#L15), live Stripe verification, current estimate approval and additional customer material are separate. No production forms, payments, analytics, deployments, API exercises, search submissions, or DNS changes. The existing IndexNow workflow is scheduled/manual, not a push trigger.

**Manual review limits:** Axe flagged incomplete checks, not violations. Three frame checks belong to the blocked external map on contact; its contents were not tested. Three label checks involved symbol-only viewer controls; role/name checks find Close photo viewer, Previous photo and Next photo. Nine contrast checks involve photo/overlay states on home. The pixel sampling above supplements them; the chat header text on its dark background measured 13.46:1. These are Chromium and keyboard checks, not a screen-reader certification, device test, or live social-preview validation.

## Reproduction and exact results

Use the repo's locked Playwright (1.65.0) with its Chromium headless shell installed. The optional vocabulary and axe bundle below are local test inputs, not site dependencies. The run used the npm cache; omit `--offline` only if fetching the locked packages or the pinned axe archive is needed. The vocabulary download is a read of public definitions, not a submission of site data.

~~~sh
mkdir -p .playwright-mcp/base-site
npm ci --offline --ignore-scripts --no-fund --no-audit
npm pack --offline axe-core@4.14.1 --pack-destination .playwright-mcp --ignore-scripts --silent
tar -xzf .playwright-mcp/axe-core-4.14.1.tgz -C .playwright-mcp --strip-components 1 package/axe.min.js
curl -q -fsSL --max-time 25 https://schema.org/version/latest/schemaorg-current-https.jsonld -o .playwright-mcp/schema-vocabulary.jsonld
git archive 108e242 -- '*.html' assets share script.js calculator.js contact-form.js gallery.js webmcp-agent.js styles.css robots.txt sitemap.xml llms.txt llms-full.txt vercel.json | tar -x -C .playwright-mcp/base-site
~~~

Vocabulary SHA-256: `0a4b8c4c910fc831ec8695196510973390906a5ee34dc6b862dfec4d21a12f74`. The “latest” file can change. Without the file, `node scripts/check-seo.mjs` runs the site checks only.

[The HTTP crawl](../../scripts/check-seo.mjs) starts a [loopback static server](../../scripts/local-site.mjs) and uses a JS-disabled document for discovery. It tests every canonical and file URL, 21 literal rewrites and eight redirects (final HTTP 200), plus an unknown nested URL (404). Runtime and axe runs use intercepted local files, not production; calculator handoff checks prefilled fields without submitting. No external suppliers, map, YouTube, chat or analytics requests were sent. The 102 axe runs cover 78 initial views, plus chat, menu, viewer, expanded FAQ, three additional calculator steps and results at each width.

### Final gates — all exited 0

~~~text
$ node --version
v26.15.1
$ npm --version
11.21.3
$ npm run check

> us1pools-site@1.0.0 check
> npm run check:syntax && npm run check:json && npm run check:links


> us1pools-site@1.0.0 check:syntax
> node scripts/check-syntax.mjs

Syntax-checked 21 JavaScript file(s).

> us1pools-site@1.0.0 check:json
> node scripts/check-json.mjs

Validated 5 JSON file(s).

> us1pools-site@1.0.0 check:links
> node scripts/check-links.mjs

Validated metadata on 26 pages and 1500 local references including 29 routes.
Vercel-hosted script references (not local files): 52.
$ npm run check:runtime

> us1pools-site@1.0.0 check:runtime
> node scripts/check-runtime.mjs

Verified controls on 26 pages, including calculator, quote handoff and gallery, without analytics.
$ node scripts/build-llms-txt.mjs --check
Verified llms-full.txt (25 pages)
$ node scripts/check-seo.mjs .playwright-mcp/schema-vocabulary.jsonld
HTTP crawl: 26 pages, 29 configured routes, 939 internal links, 34 fragments; unknown route 404.
Reachability: 25/25 indexable pages linked from home (directly or transitively).
Metadata: 26 distinct titles, 26 descriptions, 13 dynamic OG URLs checked without API calls.
JSON-LD: 47 blocks, 308 typed nodes; AboutPage=1, BreadcrumbList=21, Service=13, WebApplication=1, LocalBusiness=2, FAQPage=1, ImageGallery=1, WebSite=1, WebPage=3, CollectionPage=2, HowTo=1.
Schema.org: checked types, domains and nested object ranges against 3256 definitions.
Discovery: 27 sitemap entries, 25 directory links, 25 corpus sources.
Images: 121 img tags (83 lazy), 116 distinct local files decoded.
SEO errors: 0.
$ node scripts/check-accessibility.mjs .playwright-mcp/axe.min.js
Chromium 158.0.8127.18, axe-core 4.14.1, viewports 320x568, 390x844, 1440x900.
26 pages, 78 keyboard skip checks, 102 scans including interactive states, 0 with overflow.
Resize focus and deferred launcher layout OK. Minimum hero caption contrast: 320px=9.76:1, 390px=12.97:1, 1440px=7.01:1
Violation nodes: {"critical":0,"serious":0,"moderate":0,"minor":0}
Incomplete rule occurrences (manual review): {"frame-tested":3,"label-content-name-mismatch":3,"color-contrast":9}
$ git diff --check 108e242
~~~

Additional independent checks (one-off DOM/file comparisons against `108e242` and a plain loopback Python static server):

~~~text
No changed protected paths. Homepage aggregateRating/review suffix and all 3 badge tags byte-identical.
26 HTML documents: unchanged normalized body text, 121 image alt values and 133 non-JSON-LD script tags.
939 internal link destinations unchanged, including 34 fragments; 45 home URLs normalized.
Plain static server, no rewrites: 26 HTML files and / returned 200; 939 local links, 34 fragments, 0 broken.
Area and guide photos: AVIF decoded; image boxes and next-content gaps unchanged at 320, 390, 700, 800, 801 and 1440px.
~~~

<details>
<summary>Baseline output and failure evidence</summary>

The original npm checks ran before edits. The runtime assertion below is excerpted at the failure; the stack is omitted. The final crawler was then replayed against the unmodified static archive. Its 142 diagnostics include companion and repeated assertions (for example, a missing dimension and the resulting mismatch); they are **not** 142 distinct defects.

~~~text
$ npm run check

> us1pools-site@1.0.0 check
> npm run check:syntax && npm run check:json && npm run check:links


> us1pools-site@1.0.0 check:syntax
> node scripts/check-syntax.mjs

Syntax-checked 16 JavaScript file(s).

> us1pools-site@1.0.0 check:json
> node scripts/check-json.mjs

Validated 5 JSON file(s).

> us1pools-site@1.0.0 check:links
> node scripts/check-links.mjs

Validated metadata on 26 pages and 1484 local references including 29 routes.
Vercel-hosted script references (not local files): 52.
$ npm run check:runtime

> us1pools-site@1.0.0 check:runtime
> node scripts/check-runtime.mjs

node:internal/modules/run_main:111
    triggerUncaughtException(
    ^

AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
+ actual - expected

+ 'https://site.test/assets/images/jobs/landscaped-in-ground-project-640.webp'
- 'https://site.test/assets/images/jobs/landscaped-in-ground-project-640.avif'
~~~

~~~text
$ (cd .playwright-mcp/base-site && node ../../scripts/check-seo.mjs ../schema-vocabulary.jsonld) 2>&1 | head -n 8
HTTP crawl: 26 pages, 29 configured routes, 939 internal links, 34 fragments; unknown route 404.
Reachability: 25/25 indexable pages linked from home (directly or transitively).
Metadata: 26 distinct titles, 26 descriptions, 13 dynamic OG URLs checked without API calls.
JSON-LD: 51 blocks, 337 typed nodes; AboutPage=1, BreadcrumbList=21, Product=5, FAQPage=5, WebApplication=1, LocalBusiness=9, ImageGallery=1, WebSite=1, WebPage=3, CollectionPage=2, Service=1, HowTo=1.
Schema.org: checked types, domains and nested object ranges against 3256 definitions.
Discovery: 27 sitemap entries, 24 directory links, 22 corpus sources.
Images: 121 img tags (80 lazy), 116 distinct local files decoded.
SEO errors: 142.
~~~

Full baseline crawler exited 1. The first run of the additional delayed-gallery assertion also failed with `AssertionError [ERR_ASSERTION]: a dismissed chat must not open a delayed photo`, then passed after the focus fix.

</details>

<details>
<summary>Exact image benchmark output</summary>

~~~text
$ (cd .playwright-mcp/base-site && node ../../scripts/bench-images.mjs)
file width dpr initial_requests initial_bytes total_bytes first_source
gallery.html 390 1 14 878944 2106423 landscaped-in-ground-project-640.webp
gallery.html 700 1 23 4804148 7828840 landscaped-in-ground-project-1280.webp
areas/durham.html 390 1 2 95188 95188 in-ground-tanning-ledge-640.webp
guides/pool-care.html 390 1 2 94140 94140 blue-liner-in-ground-640.webp
index.html 390 1 9 290536 612314 landscaped-in-ground-project-640.webp
gallery.html 390 2 14 3254547 7828840 landscaped-in-ground-project-1280.webp
gallery.html 700 2 23 4804148 7828840 landscaped-in-ground-project-1280.webp
areas/durham.html 390 2 2 346902 346902 in-ground-tanning-ledge-1280.webp
guides/pool-care.html 390 2 2 325160 325160 blue-liner-in-ground-1280.webp
index.html 390 2 9 786236 1989069 landscaped-in-ground-project-1280.webp
$ node scripts/bench-images.mjs
file width dpr initial_requests initial_bytes total_bytes first_source
gallery.html 390 1 11 687890 2106423 landscaped-in-ground-project-640.webp
gallery.html 700 1 23 1266526 2106423 landscaped-in-ground-project-640.webp
areas/durham.html 390 1 2 58926 58926 in-ground-tanning-ledge-640.avif
guides/pool-care.html 390 1 2 58591 58591 blue-liner-in-ground-640.avif
index.html 390 1 9 290536 612314 landscaped-in-ground-project-640.webp
gallery.html 390 2 11 2515694 7828840 landscaped-in-ground-project-1280.webp
gallery.html 700 2 23 1266526 2334501 landscaped-in-ground-project-640.webp
areas/durham.html 390 2 2 194617 194617 in-ground-tanning-ledge-1280.avif
guides/pool-care.html 390 2 2 184867 184867 blue-liner-in-ground-1280.avif
index.html 390 2 9 786236 1989069 landscaped-in-ground-project-1280.webp
~~~

</details>

<details>
<summary>Open PR snapshot before push</summary>

~~~text
$ gh pr list -R willsigmon/us1pools --state open
31	Client Care preview: remove self-scored review schema, add alt text to 2 images	fix/schema-rating-alt-2026-12-14	OPEN	2026-12-14T14:42:13Z
28	chore(monitoring): add Sentry error monitoring (us1-pools)	chore/sentry-monitoring	OPEN	2026-12-02T18:12:18Z
27	[DNS Hold — Shayne] fix(security,craft): unblock YouTube CSP, purge 6 emojis/XSS & WebGL2 caustic wash	feat/portfolio-elevation-2026-11-29	DRAFT	2026-11-29T22:26:22Z
25	Form spam defense: Turnstile + rate limit (Client Care Option A)	feat/turnstile	OPEN	2026-11-07T18:28:20Z
24	build(deps): bump satori and @vercel/og	dependabot/npm_and_yarn/multi-2ba7aa4e55	OPEN	2026-11-03T16:36:22Z
~~~

Path intersection using `gh pr list -R willsigmon/us1pools --state open --json number,headRefName,mergeable,files` and the local diff:

~~~text
#31 CONFLICTING 2/2 paths overlap: 2 HTML; additional: none
#28 CONFLICTING 24/33 paths overlap: 24 HTML; additional: none
#27 CONFLICTING 28/39 paths overlap: 24 HTML; additional: llms-full.txt, llms.txt, script.js, styles.css
#25 CONFLICTING 0/7 paths overlap: 0 HTML; additional: none
#24 MERGEABLE 0/2 paths overlap: 0 HTML; additional: none
~~~

</details>
