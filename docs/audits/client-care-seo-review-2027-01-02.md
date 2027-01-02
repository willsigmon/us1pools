# US-1 Pools | Review of the Client Care SEO and accessibility changes, January 2, 2027

This note covers the review of PR #34 at `36c3f4a`, after `main` was merged into it on December 25. The [December 19 audit](client-care-seo-2026-12-19.md) describes the earlier commit `584517d`, so some of its counts and results are out of date.

## What changed since the December 19 audit

- The gallery and its structured data now hold 40 photos (the audit says 36).
- The fifth entry in the pools list is Plunge Pool (the audit says Chill Therapy).
- Commit `9af360b` removed every internal link to `/chill`. 24 of 25 indexable pages are reachable from home, and `node scripts/check-seo.mjs` exited 1 at `36c3f4a`.
- Several sitemap dates moved to December 24.

## Fixes

1. **Cropped gallery photos were undersized.** Every gallery photo used the width of its grid slot for `sizes`. With `object-fit: cover`, the featured photo above 50rem is drawn about 2.3 to 2.6 times wider than its slot (916px in a 398px slot at 1440px), and three panoramic photos are drawn about 1.5 to 1.6 times wider. Those four photos now declare the drawn width. `npm run check:runtime` checks every gallery photo at 560, 800, 900 and 1440px.
2. **Lightbox focus return depended on the click moving focus.** A click that arrives without moving focus, such as one sent by assistive technology, returned focus to the previously focused element. The photo now takes focus before the viewer opens. The assistant's path still returns focus to its launcher.
3. **Social card alt text.** Nine pages used newly written descriptions for photos that already had alt text on the site. They now reuse that existing text.
4. **Contact page.** The form PR (#25) only edits the form area, so the contact page now has the same card fields and canonical home links as every other page. The crawler's exemption for it is gone.
5. **SEO check.** `/chill` is reported as a warning while the owner decides. Any other unreachable page still fails, and the exception itself fails once `/chill` is linked again or removed.

## Cost

Local file bytes for the gallery: unchanged at 390px and at 700px/1x. At 700px/2x the full set grows from 2,446,431 to 2,769,251 bytes. On a 1x desktop the featured photo grows from 41,248 to 146,604 bytes.

## Open decisions

- Retire `/chill` (redirect and remove it from the sitemap and both text indexes) or link to it again. Chill Therapy is also still named in the home and contact metadata, the home structured data, footers, the contact form options and the assistant.
- PR #34 removed four metadata-only FAQ blocks. Three of their answers contained price ranges for above-ground pools, in-ground pools and hot tubs.
- The owner questions in the December 19 audit remain open: Durham travel time, reopening date and spring hours, and video upload dates.
