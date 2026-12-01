# Reelvane vs amctheatres.com: page comparison, 2026-11-30 evening

**Captures.** AMC pages were taken 2026-11-30 between about 6:59 and 7:17 PM PT. They are the `real-*.jpg` files in [../../reference/2026-11-30-evening/](../../reference/2026-11-30-evening/). Each was opened in a headful Chrome 158 with a fresh profile and no sign-in. There was no UA spoofing and no stealth tooling, and no Cloudflare or Queue-it challenge appeared.

**Reelvane side.** The Reelvane captures came from the PALE Web Host on port 4320, running the `5c3762f` build that was live during capture (7:01–7:14 PM PT). The viewport was 1920×1080.

**Pair files.** Each `pair-rv-<page>-{top,down}.jpg` shows AMC on the left and Reelvane on the right. Pairs were downscaled to 1600 px wide.

## Pixel diff (top viewport)

The diff is the full-viewport pixel mismatch at threshold 25. It is inflated by:

- carousel timing
- cookie banners
- live versus generated data
- the brand substitution AMC → REELVANE, which is **intentional**. The proposal keeps AMC names and logos out of the chrome.

Read it as a coarse signal, not a fidelity score.

| Page | AMC URL | Reelvane route | Diff % |
| --- | --- | --- | --- |
| Home | `/` | `#/` | 71.67 |
| Movies | `/movies` | `#/movies` | 31.34 |
| Movie (Disney's Hexed) | `/movies/disney-s-hexed-72478` | `#/movies/disney-s-hexed-72478` | 69.53 |
| Theatres | `/movie-theatres` | `#/movie-theatres` | 18.74 |
| Theatre (landing vs board; unfair pairing) | `/movie-theatres/chicago/amc-river-east-21` | `#/movie-theatres/chicago/river-east-21/showtimes` | 83.21 |
| Showtimes board (fairer pairing; Reelvane shows tomorrow) | `/movie-theatres/chicago/amc-river-east-21/showtimes` | same route, Try Tomorrow | 22.96 |
| Food & drink | `/food-and-drink` | `#/food-and-drink` | 63.34 |
| Stubs | `/amcstubs` | `#/amcstubs` | 75.70 |
| Seat map | `/showtimes/149112585/seats` | tomorrow 1:45 PM Dolby seat step | 35.61 |

## Differences, ranked by how noticeable they are

**Intentional brand substitution.** Every Reelvane page says REELVANE where AMC says AMC Theatres: the logo, titles ("Movies at REELVANE"), the gift-card banner and the cookie copy. This accounts for a large share of the changed pixels and is by design.

1. **Seat map.** The rooms don't match. AMC's River East 21 house is a small recliner room: 3D seat icons, about 5 rows, wheelchair spaces in row C, and a SCREEN glow. Reelvane draws a large generated grid with rows A–K and left/center/right sections.
2. **Checkout step order.** AMC goes Seats → Tickets → Food & Drink → Purchase → Confirmation. Reelvane goes Tickets → Seats → Food & Drink → Stubs → Payment → Confirmation.
3. **Showtime date.** The AMC board had a 10:10 PM showing tonight. Reelvane had no times left today. Its "tomorrow" is 2027-01-01, because the App clock is fixed at 2026-12-31 20:00 PT; this is a fixture choice, not live data. The Reelvane tomorrow board also omits the prices under the time pills.
4. **Home.** The hero is a different carousel slide (AMC: "Calm the Holiday Chaos with Snacks"; Reelvane: "Magical Offers Await"). The poster rail order differs, and the cookie banner text differs.
5. **Movie detail.** Reelvane overlays a white "Disney's Hexed" title on the official HEXED wordmark, so the title appears twice. The runtime reads 1 HR 50 MIN on AMC's hero bar and 1 HR 49 MIN on Reelvane; the AMC board itself says 1 HR 49 MIN. AMC leads with an ICEE promo below the bar, while Reelvane goes to Synopsis and Cast and still shows the text "Full details on AMC".
6. **Stubs.** AMC shows the official purple "PERKS & POSSIBILITIES FOR EVERYONE" lockup. Reelvane uses a busy carousel with thinner overlaid type. The tab set is the same, but the default tab content differs.
7. **Food & drink.** The hero photography and the Explore Menus layout differ. Reelvane's Dine-In card still shows a real AMC exterior sign, which is a branding residue.
8. **Theatre landing.** AMC has a marketing landing page at `/amc-river-east-21`. Reelvane has no equivalent and goes straight to the showtimes overlay. This is a missing page.
9. **Movies.** The poster grid and the first five titles match closely. Reelvane adds "Sort Featured", "Showing 1–20 of 71", Trailer links and "unconfirmed" rating marks.
10. **Theatres.** The page type and the Markets/States index match. Reelvane's search field is smaller, and its market order leads with LA, NY and Chicago plus "Show all 158 markets" instead of AMC's alphabetical list.

Source: `NOTES.md` of the 2026-11-30 comparison run (AMC section, Reelvane rows only).

## After this pass

Same evening reference files. Reelvane was recaptured at 1920×1080. The stored reference JPEGs are 1600×900, so both sides were scaled to 1920×1080 (same 16:9 frame) and compared with pixelmatch `threshold: 0.1`. Cookie notice was not on the Reelvane captures. The brand substitution still dominates the number.

| Page | Before | After |
| --- | --- | --- |
| Home | 71.67 | 72.92 |
| Movies | 31.34 | 28.89 |
| Movie (Disney's Hexed) | 69.53 | 64.65 |
| Theatres | 18.74 | 19.08 |
| Theatre landing | 83.21 (landing photo vs the showtimes board) | 73.59 (landing vs `real-showtimes-top.jpg`) |
| Showtimes board | 22.96 | 22.67 |
| Food & drink | 63.34 | 56.34 |
| Stubs | 75.70 | 62.89 |
| Seat map | 35.61 | 21.29 |

Home is not lower. The evening photo shows the snacks slide. This build opens on the first slide in the evening MHTML, "A Life in Pieces". Tomorrow on the board is 2027-01-01 because the App clock is 2026-12-31 20:00 PT. That is the next Los Angeles day, not a skipped day.

## MHTML pairs

Both sides are unmodified `Page.captureSnapshot` output (`format: 'mhtml'`). The AMC files are in [../../reference/2026-11-30-evening/](../../reference/2026-11-30-evening/). The Reelvane files are in [../../implementation/](../../implementation/), captured at 1920×1080 by `evidence/scripts/reelvane-mhtml-capture.mjs`. Each Reelvane `.mhtml` sits next to the `.jpg` of that same page state.

| Page | Reference | Implementation | Reelvane route |
| --- | --- | --- | --- |
| Home | `amc-home.mhtml` | `rv-home.mhtml` | `#/` |
| Movies | `amc-movies.mhtml` | `rv-movies.mhtml` | `#/movies` |
| Movie detail | `amc-movie-detail.mhtml` | `rv-movie-detail.mhtml` | `#/movies/disney-s-hexed-72478` |
| Theatres | `amc-theatres.mhtml` | `rv-theatres.mhtml` | `#/movie-theatres` |
| Theatre landing | `amc-theatre-landing.mhtml` | `rv-theatre-landing.mhtml` | `#/movie-theatres/chicago/river-east-21` |
| Showtimes index | `amc-showtimes-index.mhtml` | `rv-showtimes-index.mhtml` | `#/movies/disney-s-hexed-72478/showtimes` |
| Showtimes board | `amc-showtimes-board.mhtml` | `rv-showtimes-board.mhtml` | `#/movie-theatres/chicago/river-east-21/showtimes` on Tomorrow |
| Seats | `amc-seats.mhtml` | `rv-seats.mhtml` | Tomorrow 1:45 PM Dolby seats, nothing selected |
| Food | `amc-food.mhtml` | `rv-food.mhtml` | `#/food-and-drink` |
| Stubs | `amc-stubs.mhtml` | `rv-stubs.mhtml` | `#/amcstubs` |

## 5% target, latest capture

Method is unchanged: both JPEGs are scaled to 1920×1080 with `fit: fill`, then `pixelmatch` `threshold: 0.1`. The reference files are the 1600×900 evening JPEGs. Reelvane was captured at 1920×1080 with the cookie bar left up. The home carousel opens on "Join the Magical Journey with a Gift", which is the slide in `amc-home.jpg` and the active slide in `amc-home.mhtml`. Heatmaps are in [heatmaps/](heatmaps/). Red in those images is a mismatched pixel. They are difference pictures, not pasted reference screenshots.

No page is at or below 5% on either number.

Latest pass, still none at or below 5%. The mask is only the header logo and the promo-bar wordmark. Title lines are not masked.

| Page | Previous full | Full viewport | Logo/wordmark masked |
| --- | ---: | ---: | ---: |
| Home | 44.77 | 40.50 | 40.23 |
| Movies | 29.99 | 30.76 | 30.50 |
| Movie detail | 39.56 | 40.83 | 40.56 |
| Theatres | 10.56 | 11.38 | 11.11 |
| Theatre landing | 71.31 | 64.44 | 64.17 |
| Showtimes index | 21.55 | 22.43 | 21.95 |
| Showtimes board | 23.03 | 23.11 | 22.76 |
| Seats | 24.00 | 24.04 | 23.96 |
| Food | 46.58 | 45.00 | 44.74 |
| Stubs | 53.57 | 53.67 | 53.40 |

### Masked rectangles

Coordinates are pixels in the 1920×1080 comparison frame. The same two rectangles are applied on every page, on both sides. Nothing else is masked.

| Name | x | y | width | height |
| --- | ---: | ---: | ---: | ---: |
| Header logo | 16 | 48 | 160 | 72 |
| Promo-bar wordmark | 780 | 6 | 260 | 36 |

### Why 5% is not reached

The evening MHTML names Gordita and points at `/fonts/Gordita *.woff2`. Those files are not embedded and are not in this package. The page now falls back to Helvetica / Arial / Nimbus Sans, with the headline tracking from the MHTML (`-0.03em` on the heavy titles, `-0.01em` on the body). That is closer to Gordita than Outfit, and it is still a different face. At threshold 0.1 the glyph edges alone keep a text page above 5%. The theatre directory is the counterexample: the columns match the evening names, and the page is still 11.38% full and 11.11% masked.

The other gaps are content, not the logo:

- Home, movie detail, food, and stubs use catalogue photographs. They are not the same raster as the evening JPEG after `object-fit` and after the reference is scaled from 1600×900 back to 1920×1080. The heatmaps show those photo regions solid red.
- The theatre landing hero is the evening content photograph with the red blade and window wordmarks painted out as flat facade blocks, not a blur of the letters. The crop, the blocks, and the text overlay still disagree with the evening framing, so the heatmap stays red across the hero. The page moved from 71.31% to 67.07%.
- The food hero no longer shows the tub wordmark. The priority-lane sign is cropped out of the concessions card. The bundle card is a generated snack drawing with no lettering. Those replacements are why the food number did not fall with the layout work.
- The seat map is the generated recliner drawing. Showtimes and prices are the generated tariff, not the prices printed on the evening board.
- The cookie bar is our own notice. The evening page uses the Osano paragraph, so the bottom strip does not match.
- Movies, the showtimes board, and seats moved up by about a point. The header is shorter and the cookie bar is in the frame. That is a real regression against the earlier full-viewport number, not a measurement change.
