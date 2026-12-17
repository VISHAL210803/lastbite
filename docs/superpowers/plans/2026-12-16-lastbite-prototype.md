# LastBite Prototype Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a static one-page LastBite website and a six-screen browser app prototype with JSON seed data, `localStorage` persistence, a simulated payment and a locally generated collection QR.

**Architecture:** Two static entry points (`index.html` and `app/index.html`) share CSS tokens and fonts. The app is a small state-driven single page: `store.js` owns seed loading, validation, persistence and orders; `screens.js` renders escaped HTML strings; `app.js` handles navigation, events, focus and QR drawing. No framework, bundler or backend is used.

**Tech Stack:** HTML5, CSS, vanilla JavaScript ES modules, JSON, `localStorage`, vendored QRCode browser bundle (`qrcode`), Node static server, Node test runner, Playwright, `@axe-core/playwright`, self-hosted Fontsource fonts (Anton, Poppins).

**Spec:** `docs/superpowers/specs/2026-12-16-lastbite-prototype-design.md` and `docs/LASTBITE_BUILD_PACK.md`. Read both before starting. The build pack is the source of truth for website copy, section order, sample data, references, branding and screen content.

## Global Constraints

- No frontend framework, bundler, transpiler or production build step. The site and app must run from static files served by `npm run dev`.
- Runtime must not need `npm install`; tests and asset preparation are the only reasons to install dev dependencies. `node_modules/` is never required to run the app.
- Local server binds `127.0.0.1:4173` (override with `PORT`); it serves only GET and HEAD and never serves files outside the real project root, including through symlinks, junctions, encoded traversal, backslashes or null bytes.
- Website: one page, exactly these sections in this order: hero, Business idea, The problem, Our solution, Who is it for?, Unique selling proposition, How it works, Key resources required, Research and references, About this project. Section IDs: `home`, `business-idea`, `problem`, `solution`, `who-for`, `usp`, `how-it-works`, `resources`, `references`, `about`.
- Copy every supplied website sentence, heading, quote, list item, step, resource, reference and about line from build pack §3 and §9 verbatim. Do not rewrite, shorten or add marketing claims. Only the ten supplied sections appear in `<main>`.
- Exactly one element on the website has the text `Open the app prototype`; it is a link styled as a button pointing to `app/index.html`, placed in the hero.
- Website footer contains visible text `Prototype`. App always shows a visible `Prototype` badge.
- Brand tokens: forest green `#1B4D2B`, burnt orange `#C8501B`, cream `#FBF1DA`, white `#FFFFFF` for contrast surfaces. Headings use Anton, uppercase. Body uses Poppins. Cards use rounded corners, a forest-green border and a hard orange offset shadow. Temporary identity is a typographic `LastBite` wordmark only. No mascot, invented logo, photographs or stock imagery.
- Seed data must match build pack §5 exactly: 8 businesses in listed order, 11 listings in listed order. Convert displayed times to 24-hour `HH:MM` and distances to integer metres (`1.2 km` → `1200`).
- App shows only these views: C1 Splash, C2 Browse, C3 Item details, C4 Pay, C5 Collection QR, B1 List surplus food. No extra screens. C1 advances automatically after 1200 ms. Location label on C2 is exactly `Near MSU Shah Alam`.
- B1 has exactly these fields: Business dropdown (8 sample businesses plus empty placeholder), Item name, Original price (RM), Selling price (RM), Expiry time, and a `Publish` button. No other form fields.
- Price validation: both prices are required, greater than zero, at most two decimal places, and at most RM 9999.99. Original price must be greater than or equal to selling price. Equal prices are allowed. Item name is required and at most 120 characters. Business must be one of the 8 seed businesses. Expiry time is a required `HH:MM` value.
- Payment is simulated with no delay, no payment method and no fees. C4 total equals the single item's discounted price.
- Push a newly published listing to the top of C2. Published items and orders persist under `localStorage` key `lastbite:v1`; seed data is never copied into storage. Seed data is immutable: `createStore` deep-copies and freezes its private seed arrays and records at creation, never sorts or mutates them in place, and every getter returns fresh copies or views, so mutating a returned object cannot change store or seed state.
- Do not compare collect-before/expiry times with the current clock and do not reject past times. Do not add search, filters, quantities, order history, QR scanning or URL routing.
- Every dynamic value rendered into HTML must be escaped; B1 text is data, never markup.
- All controls are keyboard reachable with visible focus. Form fields have labels; invalid fields expose errors via `aria-describedby` and `aria-invalid`. After each app navigation, move focus to the new screen heading and reset screen scroll to the top.
- Automated accessibility target: zero axe violations for tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` on the website and on every app screen listed in Task 6, including C1 Splash (held open with a paused clock) and the seed-load error view, and text/background pairs that meet WCAG AA for their usage.
- Commit after every task using the message given in the task, and only through this gate: make the last code or documentation change, then re-run the task's relevant unit and/or E2E tests and confirm they all pass; run `git diff --check`; stage only the explicit files named in the task (never whole directories); run `git diff --cached --check` and inspect `git status --short` and `git diff --cached --stat`; confirm no secrets, `node_modules/`, Playwright reports or test results are staged. If a test fails, fix it and re-run before committing; never commit on a failing suite. Do not use `git add -f` or `--no-verify`.
- Never commit secrets. `.gitignore` excludes `.env` and `.env.*` but allows `.env.example`, which may contain placeholder names only.

## Review Focus

These are the likely failure modes not stated directly as screen copy. Each has a test in the task that owns the code.

1. **Markup in item names:** a B1 item named `<img src=x onerror="window.__xss=1">` must appear literally on C2 and never execute or create an image element — Task 5.
2. **Bad persistence state:** missing, malformed, wrong-shape or stale `localStorage`, a `localStorage` property access that throws, or a storage object without usable `getItem`/`setItem`, must reset safely or degrade to a no-op in-memory storage without blocking startup, publishing or ordering — Task 3.
3. **Seed data unavailable:** if either JSON file fails to load (HTTP error or blocked request), `/app/` must show a readable alert instead of a blank/broken view — Task 4.
4. **Price edge values:** `0`, blanks, negative numbers, more than two decimals, values above RM 9999.99, and selling price above original price must be rejected; valid equal prices and decimal values must convert to exact integer sen — Tasks 3 and 5.
5. **QR generation failure:** if `vendor/qrcode.min.js` is blocked or missing, if `toCanvas` throws synchronously, reports an error through its callback, returns a rejected promise, or the canvas is missing, C5 must still render with the readable fallback `QR code could not be generated.`, remove or replace the canvas, and emit no uncaught error — Task 4.
6. **Seed immutability:** mutating objects returned by `getBusinesses()`, `getListings()` or `getListing()`, publishing, or ordering must never change the original seed fixtures or later seed reads — Task 3.

## File Map

```text
.gitignore
package.json                         scripts + devDependencies only
package-lock.json
playwright.config.js
README.md
scripts/serve.mjs                    zero-dependency static server
index.html                           website
app/index.html                       app shell
css/fonts.css                        @font-face rules
css/tokens.css                       tokens, reset, base typography
css/site.css                         website layout
css/app.css                          app frame and screens
js/site.js                           mobile nav
js/app/format.js                     price/time/distance helpers
js/app/store.js                      seed load, validation, persistence, orders
js/app/screens.js                    escaped HTML render functions
js/app/app.js                        app controller, events, focus, QR
data/businesses.json                 8 supplied businesses
data/listings.json                   11 supplied listings
fonts/anton-latin-400-normal.woff2
fonts/poppins-latin-{400,500,600,700}-normal.woff2
fonts/LICENSE-Anton.txt
fonts/LICENSE-Poppins.txt
vendor/qrcode.min.js                 copied from qrcode/build/qrcode.min.js
vendor/LICENSE-qrcode.txt
tests/unit/seed-data.test.js
tests/unit/serve.test.js
tests/unit/format.test.js
tests/unit/store.test.js
tests/e2e/site.spec.js
tests/e2e/app-customer.spec.js
tests/e2e/app-business.spec.js
tests/e2e/journey.spec.js
tests/e2e/accessibility.spec.js
docs/LASTBITE_BUILD_PACK.md          existing, do not edit
docs/superpowers/specs/2026-12-16-lastbite-prototype-design.md
docs/superpowers/plans/2026-12-16-lastbite-prototype.md
```

No `img/` directory is created until real assets are supplied. Do not edit `docs/LASTBITE_BUILD_PACK.md`.

## Shared Interfaces

These names and shapes are fixed. Later tasks must use them exactly.

**Seed records**

```js
Business = { id: number, name: string, type: string, distanceM: number, closesAt: string }
Listing  = { id: string, businessId: number, itemName: string,
             originalPriceSen: number, priceSen: number, collectBefore: string }
ListingView = Listing & { businessName: string, businessType: string,
                          distanceM: number, closesAt: string }
Order = { orderCode: string, listingId: string, itemName: string, businessName: string,
          totalSen: number, collectBefore: string, createdAt: string }
ListingFormValues = { businessId: string, itemName: string, originalPrice: string,
                      price: string, collectBefore: string }
ListingErrors = Partial<Record<keyof ListingFormValues, string>>
```

**`js/app/format.js`**

```js
export const MAX_PRICE_SEN = 999999;
export function parsePriceToSen(value: string): number | null;
export function formatMoney(sen: number): string;     // "RM 12.00"
export function formatTime(hhmm: string): string;     // "20:00" → "8:00 PM"
export function formatDistance(distanceM: number): string; // 350 → "350 m", 1200 → "1.2 km"
```

**`js/app/store.js`**

```js
export const STORAGE_KEY = 'lastbite:v1';
export async function loadSeedData(fetchImpl = globalThis.fetch):
  Promise<{ businesses: Business[], listings: Listing[] }>;
export function createStore(options: {
  businesses: Business[],
  seedListings: Listing[],
  storage?: Storage,                 // optional; resolved safely, no-op memory fallback
  now?: () => Date,                  // default () => new Date()
  createId?: () => string,           // default "custom-" + crypto.randomUUID()
  createOrderCode?: () => string     // default "LB-" + 6 chars from ABCDEFGHJKLMNPQRSTUVWXYZ23456789
}): {
  getBusinesses(): Business[];
  getListings(): ListingView[];      // custom newest-first, then seed
  getListing(listingId: string): ListingView | undefined;
  publishListing(values: ListingFormValues):
    { ok: true, listing: ListingView } | { ok: false, errors: ListingErrors };
  createOrder(listingId: string):
    { ok: true, order: Order } | { ok: false, error: string };
  getOrder(orderCode: string): Order | undefined;
};
```

Storage is resolved through an internal safe helper, not a default parameter: reading `globalThis.localStorage` and checking `getItem`/`setItem` happen inside `try/catch`; when access throws or the object lacks usable methods, the store uses a no-op in-memory adapter for the session.

Validation messages (exact):

| Field | Condition | Message |
| --- | --- | --- |
| `businessId` | not one of the 8 business IDs | `Choose a business.` |
| `itemName` | empty after trim | `Enter an item name.` |
| `itemName` | more than 120 characters after trim | `Item name must be 120 characters or fewer.` |
| `originalPrice` | empty after trim | `Enter an original price.` |
| `originalPrice` | not a valid price, zero, or above RM 9999.99 | `Enter an original price from RM 0.01 to RM 9999.99.` |
| `price` | empty after trim | `Enter a selling price.` |
| `price` | not a valid price, zero, or above RM 9999.99 | `Enter a selling price from RM 0.01 to RM 9999.99.` |
| `price` | both prices valid and selling price > original price | `Selling price cannot be more than the original price.` |
| `collectBefore` | empty | `Choose an expiry time.` |
| `collectBefore` | not `HH:MM` in 00:00–23:59 | `Enter a valid expiry time.` |

`createOrder` returns `{ ok: false, error: 'This listing is no longer available.' }` for an unknown listing ID. Order-code generation retries up to 10 times when a generated code already exists; after that it returns `{ ok: false, error: 'Could not create a unique order code. Please try again.' }`.

**`js/app/screens.js`**

```js
export function escapeHtml(value: unknown): string;
export function renderSplash(): string;
export function renderBrowse(listings: ListingView[]): string;
export function renderItem(listing: ListingView): string;
export function renderPay(listing: ListingView, error = ''): string;
export function renderQr(order: Order): string;
export function renderBusinessForm(
  businesses: Business[], values: Partial<ListingFormValues> = {}, errors: ListingErrors = {}
): string;
export function renderLoadError(message: string): string;
```

**App DOM and action contract**

- `app/index.html` contains the persistent phone frame `#app`, a visible `.prototype-badge` with text `Prototype`, `#role-switch` (initially `hidden`) with two `type="button"` buttons `Customer` (`data-action="show-browse"`) and `Business` (`data-action="show-business"`), and `#screen-root` inside which screens render.
- Every screen root heading is `<h1 class="screen-title" tabindex="-1">`.
- Actions handled by `app.js` event delegation: `show-browse`, `show-business`, `open-item` (with `data-id`), `place-order`, `back-to-item`, `pay-now`. C3 has a back control `data-action="show-browse"`; C4 has a back control `data-action="back-to-item"`.
- C2 wraps cards in `#listing-list`; each card is `<button type="button" data-action="open-item" data-id="...">` containing text spans only, in this order: item name, business name, distance, original price, discounted price, `Collect before <time>`.
- C4 total element has `data-testid="order-total"`. C5 order code element has `data-testid="order-code"`; QR canvas has `id="qr-canvas"`, `width="200"`, `height="200"`, `role="img"` and `aria-label="Collection QR code for order <code>"`.
- B1 form has `id="listing-form"`, `novalidate`, and controls named and labelled exactly: `businessId` → `Business`, `itemName` → `Item name`, `originalPrice` → `Original price (RM)`, `price` → `Selling price (RM)`, `collectBefore` → `Expiry time`. Submit button text is `Publish`. Invalid controls get `aria-invalid="true"` and `aria-describedby="error-<name>"`; their error paragraph has `id="error-<name>"` and class `field-error`.

**Playwright setup**

- `playwright.config.js`: `testDir: './tests/e2e'`, `reporter: 'list'`, `use: { baseURL: 'http://127.0.0.1:4173', trace: 'retain-on-failure' }`, `webServer: { command: 'npm run dev', url: 'http://127.0.0.1:4173/data/businesses.json', reuseExistingServer: !process.env.CI, timeout: 30000 }`.
- Tests set viewport explicitly with `page.setViewportSize(...)`. App tests use `390 × 844` unless testing the desktop frame.

---

### Task 1: Project foundation, seed data, and local server

**Files:**
- Create: `.gitignore`, `package.json`, `scripts/serve.mjs`, `data/businesses.json`, `data/listings.json`, `tests/unit/seed-data.test.js`, `tests/unit/serve.test.js`, initial `README.md`
- Installed: `package-lock.json` and `node_modules/` (ignored)

**Interfaces:**
- Consumes: nothing.
- Produces: `scripts/serve.mjs` exports `createStaticServer(rootDir: string): http.Server`; when run directly it listens on `127.0.0.1` at `Number(process.env.PORT) || 4173`. Seed JSON formats from Shared Interfaces. npm scripts `dev`, `test:unit`, `test:e2e`, `test`.

- [ ] **Step 1: Initialise the repository and tooling**

Run `git init -b main`. Create `.gitignore` containing `node_modules/`, `playwright-report/`, `test-results/`, `blob-report/`, `.env`, `.env.*`, `!.env.example`, `.DS_Store`, `Thumbs.db`. Only `.env.example` may be tracked, and it must contain placeholder names only, never real values.

Create `package.json` with `"name": "lastbite-prototype"`, `"private": true`, `"version": "1.0.0"`, `"type": "module"`, and scripts:

```json
{
  "dev": "node scripts/serve.mjs",
  "test:unit": "node --test tests/unit",
  "test:e2e": "playwright test",
  "test": "npm run test:unit && npm run test:e2e"
}
```

Run `npm install --save-dev @playwright/test @axe-core/playwright qrcode @fontsource/anton @fontsource/poppins` and `npx playwright install chromium`.

- [ ] **Step 2: Write failing unit tests for seed data and the local server**

`tests/unit/seed-data.test.js` reads the JSON files with `node:fs` and asserts:

- `businesses` has length 8 and equals, in order: Roti Rimba Bakery / Bakery / 350 / `20:00`; Kedai Kopi Senja / Cafe / 600 / `21:00`; Warung Mak Teh / Restaurant / 450 / `21:30`; Pondok Pastri / Bakery / 900 / `19:00`; Sudut Siswa Cafe / Cafe / 200 / `18:00`; Dapur Nusa / Restaurant / 750 / `20:30`; Bistro Bayu / Restaurant / 1200 / `22:00`; Kuih Kita / Bakery / 500 / `18:30`. Object keys are exactly the five `Business` keys in Shared Interfaces.
- `listings` has length 11, IDs `l1`–`l11`, and every row equals build pack §5 with prices in sen. Spot-check examples: `l1` Assorted bread box / business 1 / 1200 / 500 / `20:00`; `l3` Chicken pesto sandwich / 2 / 1300 / 600 / `21:00`; `l7` Pastry box / 4 / 1400 / 600 / `19:00`; `l10` Aglio olio pasta / 7 / 1600 / 700 / `22:00`; `l11` Assorted kuih / 8 / 600 / 250 / `18:30`.
- Every listing's `businessId` exists in businesses; every `priceSen` is a positive integer less than its `originalPriceSen`; every time matches `/^([01]\d|2[0-3]):[0-5]\d$/`.

`tests/unit/serve.test.js` creates a temporary site directory with `index.html`, `app/index.html`, `data/sample.json`, an outside directory containing `secret.txt`, and a link inside the root pointing at that outside directory. It calls `createStaticServer(tempDir)`, listens on port `0`, and asserts:

- `GET /` → 200, `text/html`, body is root `index.html`.
- `GET /app/` → 200, `text/html`, body is `app/index.html`.
- `GET /data/sample.json` → 200, `application/json`.
- `GET /missing.txt` → 404.
- `POST /` → 405.
- Encoded traversal `GET /..%2f..%2fsecret.txt`, `GET /%2e%2e/%2e%2e/secret.txt`, `GET /..%5c..%5csecret.txt`, and `GET /%00` → 400 or 404: never 200 and never with secret content in the body.
- `GET /<link-name>/secret.txt`, where the link inside the root points outside it → 404 with no secret content in the body. Create the link with `fs.symlink(target, link, 'junction')` on Windows and `fs.symlink(target, link)` elsewhere; if the environment refuses to create links, skip this case with an explicit reason rather than silently passing.
- `GET /assets/app.js` when that file is absent → 404. Clean up the temp directory, links and server in `after`.

- [ ] **Step 3: Run the tests and confirm they fail for the expected reasons**

Run: `npm run test:unit`  
Expected: failure because `data/businesses.json`, `data/listings.json`, and `scripts/serve.mjs` do not exist (module/file-not-found or assertion failures, not syntax errors in the tests).

- [ ] **Step 4: Create seed JSON and implement the static server**

Create `data/businesses.json` and `data/listings.json` exactly as asserted in Step 2.

Implement `scripts/serve.mjs` with Node built-ins only (`node:http`, `node:fs`, `node:path`, `node:url`):

- Export `createStaticServer(rootDir)`; run only when executed directly (compare `import.meta.url` with `pathToFileURL(process.argv[1]).href`).
- Resolve the real root once with `fs.realpath(rootDir)`. Decode the request pathname with `decodeURIComponent` inside `try/catch`; reject malformed encodings and any decoded path containing `\0` with 400. Reject backslash separators after decoding.
- Resolve the request under the real root, then resolve the candidate's real path. Respond 404 unless the candidate exists, is a regular file, and its real path stays inside the real root. Compare containment with `path.relative(realRoot, realTarget)` and require the result to be neither `..` nor starting with `..` plus a path separator, and not absolute; do not use a string `startsWith` check on the full path. The simplest safe policy is to reject symlinks and junctions entirely by checking `lstat`; if links are allowed, the real-path containment check must still reject any target outside the root.
- If the resolved path is a directory (including `/`, `/app/` and `/app`), resolve and serve its `index.html` under the same containment and symlink checks.
- Serve only GET and HEAD (405 with `Allow: GET, HEAD` otherwise). Read files with streams or `readFile`; return plain-text 404 for missing files and 500 for read errors.
- MIME map: `.html` `text/html; charset=utf-8`, `.css` `text/css; charset=utf-8`, `.js`/`.mjs` `text/javascript; charset=utf-8`, `.json` `application/json; charset=utf-8`, `.woff2` `font/woff2`, `.svg` `image/svg+xml`, `.png` `image/png`, `.jpg`/`.jpeg` `image/jpeg`, `.webp` `image/webp`, `.ico` `image/x-icon`, `.txt` `text/plain; charset=utf-8`; default `application/octet-stream`.
- Add `Cache-Control: no-store`. Log `LastBite prototype running at http://127.0.0.1:<port>` on listen and a clear message on `EADDRINUSE`.

Run `npm run test:unit`. Expected: all tests pass.

- [ ] **Step 5: Write the initial README and commit**

Create `README.md` with the project title, one-line description (“Student prototype for PEC 600”), requirements (Node 20+, used here with Node 24), `npm install` for tests/assets, `npm run dev`, `http://127.0.0.1:4173`, and a note that website/app sections are completed in later tasks (replace this note in Task 6).

Run `npm run test:unit` again and confirm all tests pass. Then run the commit gate:

```bash
git diff --check
git status --short
git add .gitignore package.json package-lock.json README.md scripts/serve.mjs data/businesses.json data/listings.json tests/unit/seed-data.test.js tests/unit/serve.test.js docs/LASTBITE_BUILD_PACK.md docs/superpowers/specs/2026-12-16-lastbite-prototype-design.md docs/superpowers/plans/2026-12-16-lastbite-prototype.md
git diff --cached --check
git diff --cached --stat
git commit -m "chore: set up static server and seed data"
```

Confirm `git status --short` and `git diff --cached --stat` list only those explicit files, with no `.env`, `node_modules/`, reports or test results. Do not use `git add -f` or `--no-verify`.

---

### Task 2: Website and brand foundation

**Files:**
- Create: `index.html`, `css/fonts.css`, `css/tokens.css`, `css/site.css`, `js/site.js`, `playwright.config.js`, `tests/e2e/site.spec.js`, `fonts/*`
- Modify: `README.md` only if a command changed (optional)

**Interfaces:**
- Consumes: seed/server/tooling from Task 1; build pack §2, §3, §9.
- Produces: website at `/`; section IDs and order from Global Constraints; nav links (in order) `Home` → `#home`, `Business idea` → `#business-idea`, `The problem` → `#problem`, `Our solution` → `#solution`, `Who is it for?` → `#who-for`, `Unique selling proposition` → `#usp`, `How it works` → `#how-it-works`, `Key resources required` → `#resources`, `Research and references` → `#references`, `About this project` → `#about`; CTA `a[href="app/index.html"]` text `Open the app prototype`; shared tokens and fonts used by Task 4.

- [ ] **Step 1: Prepare local fonts and shared tokens**

Copy from installed packages into `fonts/`: `@fontsource/anton/files/anton-latin-400-normal.woff2`; `@fontsource/poppins/files/poppins-latin-400-normal.woff2`, `poppins-latin-500-normal.woff2`, `poppins-latin-600-normal.woff2`, `poppins-latin-700-normal.woff2`. Copy each package's `LICENSE` to `fonts/LICENSE-Anton.txt` and `fonts/LICENSE-Poppins.txt`. If an exact file name differs, use the corresponding latin normal WOFF2 file from that package's `files/` directory and record the actual name in `css/fonts.css`.

Create `css/fonts.css` with one `@font-face` per file: `font-family` `"Anton"` or `"Poppins"`, `font-style: normal`, `font-weight` 400 (Anton) or 400/500/600/700 (Poppins), `font-display: swap`, `src: url("../fonts/<file>") format("woff2")`.

Create `css/tokens.css` with:

```css
:root {
  --color-forest: #1B4D2B;
  --color-orange: #C8501B;
  --color-cream: #FBF1DA;
  --color-white: #FFFFFF;
  --font-display: "Anton", "Arial Narrow", sans-serif;
  --font-body: "Poppins", system-ui, sans-serif;
  --radius-card: 20px;
  --radius-pill: 999px;
  --shadow-card: 6px 6px 0 var(--color-orange);
  --content-max: 1200px;
  --header-height: 72px;
}
```

Add the minimal shared reset (`box-sizing: border-box` on all elements, zero body margin, `img { max-width: 100%; display: block; }`, buttons/inputs inherit font, body uses `--font-body`, `--color-forest`, `--color-cream`). Put `scroll-behavior` and scroll offsets in `site.css`, not tokens.

- [ ] **Step 2: Write the failing website browser tests**

Create `playwright.config.js` exactly as described in Shared Interfaces. Create `tests/e2e/site.spec.js` with these tests:

1. `shows the ten sections in the supplied order with exact copy` (1440 × 900):
   - `page.goto('/')`; assert `main > section` IDs equal the ten IDs in Global Constraints.
   - For each section, assert its heading and every supplied string from build pack §3 appears verbatim. Cover at least: hero headline lines normalized to `Good food shouldn't go to waste. Good food finds a new home.`; hero words `Surplus food`, `Real people`, `Bigger impact`; tagline `Good Food. Less Waste.`; the exact Business idea, problem and solution paragraphs and their pull quotes; all three audience titles and descriptions plus `Supports local businesses, reduces food waste.`; all four USP items; all five step titles and descriptions; all four resource items; the three references verbatim from §9; and the complete About paragraph, `Group 6`, `PEC 600 Entrepreneurial Skills`, and `Thanks for following our idea!`. Normalize whitespace when comparing long strings.
2. `has one app call to action pointing at the prototype` (1440 × 900): remove any other text check; assert links with name `Open the app prototype` have count 1, are visible, and have `href` `app/index.html`.
3. `provides working anchor links and a Prototype footer label` (1440 × 900): assert every nav link's `href` is the matching `#id`, each target exists, and the footer contains visible text `Prototype`. Click `How it works`; assert the URL hash becomes `#how-it-works`, `window.scrollY` is greater than `0`, and the section actually scrolls into view below the sticky header. Because smooth scrolling is enabled, use `expect.poll` to read `document.querySelector('#how-it-works').getBoundingClientRect().top` and assert it settles between `60` and `140` px (below the 72 px header and near the `scroll-margin-top` offset).
4. `collapses and closes the mobile menu` (390 × 844): the toggle button with accessible name `Menu` is visible with `aria-expanded="false"` and `aria-controls="primary-nav"`; the nav is not visible; click opens it (`aria-expanded="true"`, nav visible); click link `Our solution` hides it again and sets hash `#solution`; reopen, press `Escape`, and assert closed with focus returned to the toggle.
5. `has no horizontal overflow and shows the call to action at 390 and 1440` (loop both viewports): assert `document.documentElement.scrollWidth <= window.innerWidth` and the CTA is visible.

- [ ] **Step 3: Run the website tests and confirm they fail**

Run: `npx playwright test tests/e2e/site.spec.js`  
Expected: tests fail because `/` returns 404 (no `index.html` yet); the web server itself starts because it is health-checked at `/data/businesses.json`.

- [ ] **Step 4: Implement the website markup, styles and mobile navigation**

Create `index.html` using semantic landmarks: skip link to `#main`, `<header>` with typographic `LastBite` wordmark, a `Menu` toggle button (`type="button"`, `aria-controls="primary-nav"`, `aria-expanded="false"`) and `<nav id="primary-nav" aria-label="Primary">` with the ten links, `<main id="main">`, and `<footer>`. Link fonts, tokens, `site.css`, and `site.js` (defer or module at end of body).

Build the ten sections in order:

- **Hero (`#home`):** forest-green panel, large Anton headline in two block lines (`Good food shouldn't go to waste.` / `Good food finds a new home.`), wordmark and `Good Food. Less Waste.` tagline, three-word strip (`Surplus food`, `Real people`, `Bigger impact`), and the single `Open the app prototype` CTA. Do not add extra hero buttons.
- **Business idea, The problem, Our solution:** use supplied paragraphs verbatim; set the two pull quotes as prominent styled callouts.
- **Who is it for?:** three audience cards with supplied titles and descriptions; footer line below.
- **Unique selling proposition:** four cards/items using the supplied phrasing verbatim.
- **How it works:** ordered list of five numbered steps using supplied titles and descriptions.
- **Key resources required:** four cards using supplied resource names/descriptions.
- **Research and references:** ordered list of the three supplied references verbatim; preserve punctuation and apostrophe in `D'Cruz`.
- **About this project:** supplied paragraph and `Thanks for following our idea!`.
- **Footer:** wordmark/tagline optional, and a visible `Prototype` label. No additional business claims.

`css/site.css`: editorial poster-like layout using only the palette and type. Requirements: sticky header; container max-width `var(--content-max)`; generous vertical section spacing; alternate cream/forest panels with contrast-safe text; Anton uppercase headings (`text-transform: uppercase`, tight line-height); rounded cards with `2px solid var(--color-forest)`, `var(--radius-card)` and `box-shadow: var(--shadow-card)` on cream surfaces; orange accents for numbers, borders or highlights. Buttons/links styled as buttons use a forest background with cream text and an orange offset shadow (or another pairing that passes AA). The mobile nav is hidden below 1080 px and becomes a visible stacked panel when `.is-open` is present; above 1080 px nav is a horizontal row and the toggle is hidden. At 390 px everything stacks in one column with no overflow. Add `scroll-margin-top: calc(var(--header-height) + 16px)` to sections. Use restrained hover/press transitions and disable them under `@media (prefers-reduced-motion: reduce)` along with `scroll-behavior: auto`.

`js/site.js`: select toggle and nav; on click toggle `.is-open` on nav and `aria-expanded` on the toggle; clicking a nav link closes the menu; `Escape` closes and focuses the toggle. No other behavior.

- [ ] **Step 5: Run tests, visually check, and commit**

Run: `npx playwright test tests/e2e/site.spec.js` — all pass.  
Run `npm run test:unit` — still passes.  
Start `npm run dev` and inspect `/` at 1440 × 900 and 390 × 844: no clipped headings, no overlapping cards, CTA visible, all section text readable. Adjust `site.css` only. After any visual fix, re-run `npx playwright test tests/e2e/site.spec.js` and `npm run test:unit` and confirm they still pass before committing.

```bash
git diff --check
git status --short
git add index.html css/fonts.css css/tokens.css css/site.css js/site.js playwright.config.js tests/e2e/site.spec.js fonts/anton-latin-400-normal.woff2 fonts/poppins-latin-400-normal.woff2 fonts/poppins-latin-500-normal.woff2 fonts/poppins-latin-600-normal.woff2 fonts/poppins-latin-700-normal.woff2 fonts/LICENSE-Anton.txt fonts/LICENSE-Poppins.txt
git diff --cached --check
git diff --cached --stat
git commit -m "feat: build LastBite landing page"
```

Confirm only the intended website files and font assets are staged. If a font package uses different latin normal file names, substitute the actual copied file names recorded in `css/fonts.css`. Do not use `git add -f` or `--no-verify`.

---

### Task 3: App data logic, formatting and persistence tests

**Files:**
- Create: `js/app/format.js`, `js/app/store.js`, `tests/unit/format.test.js`, `tests/unit/store.test.js`
- Modify: none

**Interfaces:**
- Consumes: seed JSON shapes from Task 1.
- Produces: exactly the exports, signatures and validation messages in Shared Interfaces for `format.js` and `store.js`. No DOM or `window` access in either module. `globalThis.crypto` may be read inside a function with a fallback; `globalThis.localStorage` is read only through the safe `resolveStorage()` helper described below, never in a default parameter or at module top level.

- [ ] **Step 1: Write failing unit tests for formatting**

`tests/unit/format.test.js`:

```js
parsePriceToSen('5') === 500
parsePriceToSen('5.5') === 550
parsePriceToSen('5.50') === 550
parsePriceToSen('0.01') === 1
parsePriceToSen('9999.99') === 999999
parsePriceToSen(' 12.00 ') === 1200
parsePriceToSen('12.345') === null
parsePriceToSen('10000') === null
parsePriceToSen('-1') === null
parsePriceToSen('abc') === null
parsePriceToSen('') === null
parsePriceToSen('5.') === null

formatMoney(1200) === 'RM 12.00'
formatMoney(500) === 'RM 5.00'
formatMoney(1) === 'RM 0.01'

formatTime('20:00') === '8:00 PM'
formatTime('18:30') === '6:30 PM'
formatTime('00:05') === '12:05 AM'
formatTime('12:00') === '12:00 PM'

formatDistance(350) === '350 m'
formatDistance(900) === '900 m'
formatDistance(1200) === '1.2 km'
```

- [ ] **Step 2: Write failing unit tests for the store**

`tests/unit/store.test.js` uses an in-memory storage stub implementing `getItem`, `setItem`, and real fixtures loaded from `data/businesses.json` and `data/listings.json`. It injects `now: () => new Date('2026-12-16T08:00:00.000Z')` and deterministic `createId`/`createOrderCode` where the assertion depends on them. Assert:

- **Reads:** `getBusinesses()` has 8 entries in order. `getListings()` has 11 entries; index 0 has `id: 'l1'`, `itemName: 'Assorted bread box'`, `businessName: 'Roti Rimba Bakery'`, `businessType: 'Bakery'`, `distanceM: 350`, `priceSen: 500`. `getListing('l1')` returns that view; `getListing('missing')` is `undefined`.
- **Validation:** one test per row of the validation-message table in Shared Interfaces, calling `publishListing` with otherwise valid input and asserting `ok: false` and the exact key/message. Also assert equal prices are accepted, 120-character names are accepted, 121-character names fail, and `businessId: '999'` fails with `Choose a business.`.
- **Publish success:** valid input `{ businessId: '2', itemName: '  Fresh croissant box  ', originalPrice: '10.00', price: '6.00', collectBefore: '19:30' }` with `createId: () => 'custom-test-1'` returns `ok: true`; stored item name is trimmed; `originalPriceSen` 1000, `priceSen` 600; new listing view has business name `Kedai Kopi Senja` and distance 600. `getListings()` has 12 entries with the new item at index 0 and the original seed order after it. Saving writes `{ customListings: [newListing], orders: [] }` under `lastbite:v1` and contains no seed businesses or seed listings. A second store created with the same storage has 12 listings, the new item first and no duplicate seed IDs.
- **Hydration resilience (Review Focus 2):** `storage.getItem` returns `null`, `'not json'`, `'[]'`, `'{"customListings":[],"orders":[]}'` (valid), a payload with a malformed custom listing or order, and payloads where a stored custom listing references business ID `999`. Missing/malformed/wrong-shape state falls back to 11 seed listings and no orders; a stale-business listing is omitted from views while valid stored data is kept. When `getItem`, `setItem`, or `removeItem` throws, `createStore`, `publishListing`, and `createOrder` do not throw; the published item/order still works in memory for that store instance.
- **Storage access safety (Review Focus 2):** a storage object whose `getItem`/`setItem` are missing or not functions, and a case where reading the `globalThis.localStorage` property itself throws (define a throwing getter for the test and restore it afterwards), both leave `createStore`, `publishListing`, and `createOrder` working in memory for that session with no throw.
- **Seed immutability (Review Focus 6):** deep-snapshot both fixtures before `createStore`; publish a listing and create an order; mutate objects returned by `getBusinesses()`, `getListings()`, and `getListing('l1')` (rename, change prices, push/splice arrays). Assert the fixtures and a fresh store created from the same fixtures still return the original 8 businesses and 11 seed listings in order, and that saved `lastbite:v1` still contains no seed records.
- **Publish input safety:** item name `<img src=x onerror="window.__xss=1">` is stored unchanged as text (no escaping/trimming inside the store beyond trimming outer whitespace).
- **Orders:** `createOrder('l1')` with deterministic code `LB-ABC234` returns `{ orderCode: 'LB-ABC234', listingId: 'l1', itemName: 'Assorted bread box', businessName: 'Roti Rimba Bakery', totalSen: 500, collectBefore: '20:00', createdAt: '2026-12-16T08:00:00.000Z' }`, appends it to saved `orders`, and `getOrder('LB-ABC234')` returns it. A fresh store with the same storage returns that order. `createOrder('missing')` returns `ok: false` with `This listing is no longer available.`. If the injected code generator returns an existing code first and then `LB-NEW234`, the stored code is `LB-NEW234`. With the default generator, 20 created orders for `l1` all match `/^LB-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/` and are unique.
- **Seed loading:** `loadSeedData(fakeFetch)` returns the parsed arrays when both responses are `ok`; it rejects when either response has `ok: false`.

- [ ] **Step 3: Run the unit tests and confirm they fail**

Run: `npm run test:unit`  
Expected: failures for missing `js/app/format.js` and `js/app/store.js`; seed and server tests still pass.

- [ ] **Step 4: Implement `format.js` and `store.js`**

`format.js`: use the regex `/^\d+(\.\d{1,2})?$/` after trimming for `parsePriceToSen`; compute `Math.round(Number(text) * 100)` and return `null` when the result is outside `0..999999`. `formatMoney` uses `(sen / 100).toFixed(2)` prefixed with `RM `. `formatTime` splits `HH:MM`, converts hours with `h % 12 || 12` and returns `h:MM AM|PM`. `formatDistance` returns `<n> m` below 1000, otherwise `(metres / 1000).toFixed(1) + ' km'`.

`store.js`:

- `loadSeedData`: fetch `new URL('../../data/businesses.json', import.meta.url)` and `new URL('../../data/listings.json', import.meta.url)` in parallel; throw `Error('Could not load <url>')` when `response.ok` is false; parse JSON and return `{ businesses, listings }`.
- Storage: resolve storage through an internal `resolveStorage()` helper that wraps reading `globalThis.localStorage` and checking `getItem`/`setItem` in `try/catch`. When access throws, returns a falsy value, or lacks usable methods, use a no-op in-memory adapter (`getItem` returns `null`, `setItem`/`removeItem` do nothing) so the store still works for the session. Never read `globalThis.localStorage` in a default parameter or at module top level.
- Seed isolation: deep-copy `businesses` and `seedListings` into private arrays at creation, freeze the private arrays and every record with `Object.freeze`, and never sort or mutate them in place. All getters return fresh copies or views, never internal objects or seed arrays.
- Hydration: parse and shape-check `lastbite:v1`; on any failure or thrown storage error use `{ customListings: [], orders: [] }`. Shape checks cover every required field's type, integer sen values with `priceSen <= originalPriceSen`, a valid `HH:MM` time, and a valid order code/order shape. Keep the saved arrays in memory; ignore custom listings whose `businessId` is not in the seed businesses when producing views.
- Views: `getBusinesses()` returns copies of the 8 business records. `getListings()` maps custom listings first (saved newest-first), then seed listings, joining business fields into new objects; drop entries with an unknown business. `getListing()` returns a fresh view or `undefined`, and `getOrder()` returns a fresh copy or `undefined`. Callers cannot mutate store or seed state through any returned object.
- `publishListing`: trim `itemName`; validate all fields and collect all applicable errors, except only test the price relationship when both individual prices are valid. On failure return `{ ok: false, errors }` without saving. On success create `{ id: createId(), businessId, itemName, originalPriceSen, priceSen, collectBefore }`, prepend it to `customListings`, attempt to save (ignore storage write errors), and return the joined `ListingView`.
- `createOrder`: look up listing; on missing return the fixed error. Generate codes with `createOrderCode()` and retry while the code exists in `orders`, up to 10 attempts; on exhaustion return the fixed error. Build the order from the view (`totalSen = priceSen`), push to `orders`, attempt to save, and return it.
- Save helper: `storage.setItem(STORAGE_KEY, JSON.stringify({ customListings, orders }))` inside `try/catch`.
- Use JSDoc typedefs for all shapes; no console logging.

Run `npm run test:unit`. Expected: all unit tests pass.

- [ ] **Step 5: Commit**

Run `npm run test:unit` and confirm all unit tests pass, then run the commit gate:

```bash
git diff --check
git status --short
git add js/app/format.js js/app/store.js tests/unit/format.test.js tests/unit/store.test.js
git diff --cached --check
git diff --cached --stat
git commit -m "feat: add app data store and formatting"
```

Confirm only those four files are staged. Do not use `git add -f` or `--no-verify`.

---

### Task 4: App shell, customer flow and QR

**Files:**
- Create: `app/index.html`, `css/app.css`, `js/app/screens.js`, `js/app/app.js`, `vendor/qrcode.min.js`, `vendor/LICENSE-qrcode.txt`, `tests/e2e/app-customer.spec.js`

**Interfaces:**
- Consumes: `format.js` and `store.js` from Task 3; shared tokens/fonts from Task 2; `QRCode.toCanvas` global from the vendored bundle (confirmed browser API for the `qrcode` package).
- Produces: working `/app/` customer flow C1→C5; all `screens.js` exports and DOM/action contracts from Shared Interfaces; persistent app chrome for Task 5.

- [ ] **Step 1: Vendor the QR bundle**

Copy `node_modules/qrcode/build/qrcode.min.js` to `vendor/qrcode.min.js` and `node_modules/qrcode/LICENSE` to `vendor/LICENSE-qrcode.txt`. Confirm `vendor/qrcode.min.js` is non-empty and defines the global `QRCode` with `toCanvas` (it is loaded as a classic script before the module script).

- [ ] **Step 2: Write failing browser tests for the customer flow**

Create `tests/e2e/app-customer.spec.js`. Use viewport `390 × 844` in `beforeEach`. Add a helper that opens `/app/` and waits for `getByRole('heading', { name: 'Browse' })` (splash auto-advances in 1200 ms) unless a test is specifically checking the splash.

1. `shows the splash, then browse with the supplied seed listings`: `page.goto('/app/')`; immediately assert wordmark `LastBite`, tagline `Good Food. Less Waste.`, visible `Prototype` badge, and that `#role-switch` is hidden. Wait for Browse heading. Assert `Near MSU Shah Alam`; `#listing-list [data-action="open-item"]` has count 11; role switch is visible with exactly buttons `Customer` and `Business` (`Customer` has `aria-pressed="true"`). First card is a button whose text contains, in order, `Assorted bread box`, `Roti Rimba Bakery`, `350 m`, `RM 12.00`, `RM 5.00`, `Collect before 8:00 PM`.
2. `completes an order through item details, pay and QR`: wait for Browse; click the card matching `/Assorted bread box/`; assert heading `Assorted bread box`, text `Roti Rimba Bakery`, `RM 12.00`, `RM 5.00`, `Collect before 8:00 PM`, and button `Place order`. Click `Place order`; assert heading `Pay`, an order summary with item/business/discounted price/original price, `[data-testid="order-total"]` text exactly `RM 5.00`, no payment-method inputs or selects, and button `Pay now`. Click `Pay now`; assert heading `Collection QR`, `[data-testid="order-code"]` text matches `/^LB-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/`, text `Collect before 8:00 PM`, exact message `Less waste. More meals. Happier communities.`, and `#qr-canvas` visible, `width` 200, with a non-blank `toDataURL()` longer than 1000 characters. Assert `JSON.parse(localStorage.getItem('lastbite:v1')).orders` has one order with `totalSen: 500` and the same `orderCode`.
3. `formats a second item correctly`: wait for Browse; open `Chicken pesto sandwich`; assert details show `Kedai Kopi Senja`, `600 m`, `RM 13.00`, `RM 6.00`, `Collect before 9:00 PM`; Pay total is `RM 6.00`.
4. `returns from details and pay using the back controls`: wait for Browse; open an item; click back control (`data-action="show-browse"`), assert Browse heading; open an item, click `Place order`, click back control (`data-action="back-to-item"`), assert item heading and that no order was created.
5. `shows a fallback when the QR library is unavailable` (Review Focus 5): route `**/vendor/qrcode.min.js` to `abort()`; wait for Browse; complete the first order; assert the QR heading, order code, collect-before time and message are present, `QR code could not be generated.` is visible, `#qr-canvas` is gone, and no `pageerror` was emitted.
6. `shows a fallback when QR drawing throws synchronously` (Review Focus 5): route `**/vendor/qrcode.min.js` to fulfill `{ contentType: 'text/javascript', body: 'window.QRCode = { toCanvas() { throw new Error("qr failed"); } };' }`; complete the first order; assert the QR heading, order code, collect-before time and message are present, `QR code could not be generated.` is visible, `#qr-canvas` is gone, and no `pageerror`.
7. `shows a fallback when the QR callback reports an error` (Review Focus 5): stub `window.QRCode = { toCanvas(canvas, text, options, callback) { callback(new Error("qr failed")); } };`; complete the first order; use the same assertions as test 6.
8. `shows a fallback when the QR call returns a rejected promise` (Review Focus 5): stub `window.QRCode = { toCanvas() { return Promise.reject(new Error("qr failed")); } };`; complete the first order; use the same assertions as test 6.
9. `shows a readable message when seed data cannot load` (Review Focus 3): collect `pageerror` events; route `**/data/listings.json` to `abort()`; `page.goto('/app/')`; assert an element with `role="alert"` contains `We couldn't load the LastBite prototype data. Run the site through the local development server and refresh.`; assert role switch is hidden and no page errors occurred. Repeat the failure check for `**/data/businesses.json` (one test can loop both routes with a fresh page).
10. `uses the 390 × 844 phone frame on desktop and fits mobile`: at 1440 × 900, wait for Browse and assert `#app` bounding box is 390 × 844. At 390 × 844, assert `#app` width is 390 and `document.documentElement.scrollWidth <= window.innerWidth`.
11. `moves focus to the new screen heading and resets scroll`: wait for Browse; focus/click first card; assert the `h1` with text `Assorted bread box` is focused. (Optionally assert `#screen-root.scrollTop === 0` after scroll.)

- [ ] **Step 3: Run the customer tests and confirm they fail**

Run: `npx playwright test tests/e2e/app-customer.spec.js`  
Expected: failures because `/app/` does not exist (404) while website tests and unit tests still pass.

- [ ] **Step 4: Implement `screens.js`**

Write pure render functions returning HTML strings. Every interpolated value goes through `escapeHtml` (replace `&`, `<`, `>`, `"`, `'` with entities). Structure and content:

- `renderSplash`: `<section class="screen screen--splash">` containing `<h1 class="screen-title splash-title" tabindex="-1">LastBite</h1>` and tagline `<p>Good Food. Less Waste.</p>`; decorative CSS shapes only, no mascot. No controls.
- `renderBrowse(listings)`: `<section class="screen">`; `<h1 class="screen-title" tabindex="-1">Browse</h1>`; `<p class="location-pill">Near MSU Shah Alam</p>`; `<div id="listing-list">` with one `<button type="button" class="listing-card" data-action="open-item" data-id="...">` per listing. Inside use spans: item name, business name, distance (`formatDistance`), original price (`formatMoney`, labelled `Original`), discounted price (`formatMoney`, labelled `Now`), and `Collect before <formatTime(collectBefore)>`. If no listings, show `No surplus food listed yet.` (defensive empty state; seed always has listings).
- `renderItem(listing)`: back `<button type="button" data-action="show-browse">Back to browse</button>`; item name as `h1` with `class="screen-title" tabindex="-1"`; business name, distance, original price, discounted price, `Collect before <time>`; primary button `Place order` with `data-action="place-order"`.
- `renderPay(listing, error = '')`: back button `data-action="back-to-item"` labelled `Back to item`; `h1` `Pay`; summary rows for Item, Business, Original price, Discounted price, and Total (with `data-testid="order-total"`, value `formatMoney(listing.priceSen)`); optional `<p role="alert" class="form-alert">` for `error`; button `Pay now` with `data-action="pay-now"`. No form inputs.
- `renderQr(order)`: `h1` `Collection QR`; `.qr-frame` containing `<canvas id="qr-canvas" width="200" height="200" role="img" aria-label="Collection QR code for order <code>">`; label `Order code` and `<p data-testid="order-code">`; line `Collect before <formatTime(order.collectBefore)>`; paragraph `Less waste. More meals. Happier communities.`.
- `renderBusinessForm(businesses, values = {}, errors = {})`: heading `List surplus food`; `<form id="listing-form" novalidate>`; Business `<select name="businessId">` with empty option `Choose a business` + 8 options value `id` and text `name`, selected per `values.businessId`; Item name `<input type="text" name="itemName" maxlength="120">`; Original price and Selling price `<input type="text" inputmode="decimal" autocomplete="off">`; Expiry time `<input type="time" name="collectBefore">`; submit `<button type="submit">Publish</button>`. All values escaped into `value`/`selected`. For each error key, add `aria-invalid="true"`, `aria-describedby="error-<name>"`, and a `<p class="field-error" id="error-<name>">message</p>` directly after the control. No other inputs.
- `renderLoadError(message)`: `<section class="screen">` with `h1` `LastBite` and `<p role="alert" class="form-alert">${escapeHtml(message)}</p>`.

- [ ] **Step 5: Implement app shell, controller and styles**

`app/index.html`: `<html lang="en">`, title `LastBite Prototype`, links to `../css/fonts.css`, `../css/tokens.css`, `../css/app.css`; body with `#app` phone frame containing the persistent app bar (visible `<span class="prototype-badge">Prototype</span>`, typographic wordmark, `<div id="role-switch" hidden>` with the two buttons `data-action` and `aria-pressed="false"`), and `<main id="screen-root" class="screen-root" aria-live="off">`. At the end of body load `<script src="../vendor/qrcode.min.js"></script>` then `<script type="module" src="../js/app/app.js"></script>`.

`js/app/app.js` (no exports required):

- Hold `state = { screen: 'splash', listingId: null, orderCode: null, formValues: {}, formErrors: {}, payError: '' }` and element references.
- On startup, `await loadSeedData()`; create the store with defaults; on any thrown error set `roleSwitch.hidden = true`, render `renderLoadError("We couldn't load the LastBite prototype data. Run the site through the local development server and refresh.")`, and return. Otherwise start at splash, hide role switch, and `setTimeout(() => { if (state.screen === 'splash') goTo('browse'); }, 1200)`.
- `goTo(screen, patch = {})`: merge state, choose the matching render function or load error, set `screenRoot.innerHTML`, reset `screenRoot.scrollTop = 0`, update chrome: `roleSwitch.hidden = state.screen === 'splash'`; Customer button `aria-pressed` true for `browse/item/pay/qr`, Business button true for `business`. Focus the screen's `h1` after rendering. For `qr`, look up the order and draw the QR.
- Drawing: find `#qr-canvas` inside `.qr-frame`. Define one idempotent `showQrFallback()` that returns early unless `.qr-frame` exists and has not already fallen back, clears the frame, and writes `<p role="status">QR code could not be generated.</p>`. If the canvas is missing, or `window.QRCode?.toCanvas` is not a function, call `showQrFallback()` and return. Otherwise wrap the whole call in `try/catch`: inside `try`, assign `const result = window.QRCode.toCanvas(canvas, order.orderCode, { width: 200, margin: 1, color: { dark: '#1B4D2B', light: '#FFFFFF' } }, (error) => { if (error) showQrFallback(); })` and then call `Promise.resolve(result).catch(showQrFallback)` so a rejected promise also falls back; in `catch`, call `showQrFallback()` for a synchronous throw. Do not let any QR failure escape as an uncaught error.
- Click handling via one listener on `#app` using `event.target.closest('[data-action]')`; ignore events without an action. Actions: `show-browse` → if not already browse, goTo browse with listing/error state cleared; `show-business` → if not already business, goTo business with empty form state (active tab repeat does nothing); `open-item` → get listing by `data-id`; if found set listingId and goTo item, else goTo browse; `place-order` → if listing exists goTo pay; `back-to-item` → if listing exists goTo item; `pay-now` → only when state.screen is pay; call `createOrder(listingId)`; on success set orderCode and goTo qr, on failure set payError and re-render pay.
- Submit handling: one `submit` listener on `screenRoot`; only handle `#listing-form`; `event.preventDefault()`; build `ListingFormValues` from `FormData` string values; call `store.publishListing(values)`; on failure set `formValues`/`formErrors`, re-render business, then focus the first `[aria-invalid="true"]` control; on success clear form state and `goTo('browse')` so the new listing is first.
- No `console.log`, no URL routing, no browser-history calls.

`css/app.css`: style page background (brand full-bleed backdrop) and the `#app` frame at 390 × 844 (`width: min(390px, 100vw)`, `height: min(844px, 100dvh)`), centered on desktop, full-screen on small screens, `overflow: hidden`, rounded frame and shadow on desktop only. App bar fixed height, cream, forest bottom border, `Prototype` pill in orange/white or forest/cream that passes contrast. `.screen-root` is the scroll container (`flex: 1; overflow-y: auto;` with visible focus styles). Cards: cream/white surface, `2px solid var(--color-forest)`, `var(--radius-card)`, `box-shadow: var(--shadow-card)`, full-width text-left buttons, min-height 44px, gap between cards. Primary buttons: full-width, pill/square radius, forest background with cream text and orange offset shadow, min-height 48px, clear `:focus-visible` outline (3px, high contrast). C2 location pill, price emphasis, struck-through original price; C3/C4 summary block; C5 centered QR on white rounded card. Splash: centered huge Anton wordmark and tagline. Ensure no horizontal overflow, C2 scrolls internally, and `@media (prefers-reduced-motion: reduce)` removes transitions/animations. `@media (max-width: 420px)` removes outer frame chrome so the phone fills the viewport.

- [ ] **Step 6: Run tests, visually check, and commit**

Run: `npx playwright test tests/e2e/app-customer.spec.js` — all pass.  
Run `npx playwright test tests/e2e/site.spec.js` and `npm run test:unit` — still pass.  
Run `npm run dev`; at 390 × 844 and 1440 × 900 inspect the splash, browse list, card spacing, CTA sizes, pay summary and QR; tab through the flow and confirm focus is visible. Fix only CSS/markup issues found. After any fix, re-run `npx playwright test tests/e2e/app-customer.spec.js`, `npx playwright test tests/e2e/site.spec.js`, and `npm run test:unit` and confirm they still pass before committing.

```bash
git diff --check
git status --short
git add app/index.html css/app.css js/app/screens.js js/app/app.js vendor/qrcode.min.js vendor/LICENSE-qrcode.txt tests/e2e/app-customer.spec.js
git diff --cached --check
git diff --cached --stat
git commit -m "feat: build customer app prototype flow"
```

Confirm only those explicit files are staged. Do not use `git add -f` or `--no-verify`.

---

### Task 5: Business publishing, Customer/Business switch, and persistence

**Files:**
- Modify: `js/app/screens.js`, `js/app/app.js`, `css/app.css`
- Create: `tests/e2e/app-business.spec.js`

**Interfaces:**
- Consumes: Task 4 app controller, DOM/action contract, `renderBusinessForm`, `store.publishListing`, `store.getListings`.
- Produces: complete B1→C2 flow with validation and `localStorage` persistence; no new screens or actions.

- [ ] **Step 1: Write failing E2E tests for B1 and persistence**

Create `tests/e2e/app-business.spec.js` with viewport `390 × 844`. Reuse the open-and-wait-for-Browse helper.

1. `switches between Customer and Business without extra screens`: wait for Browse; click button `Business`; expect heading `List surplus food`, `Business` button `aria-pressed="true"`, `Customer` `aria-pressed="false"`; role switch has exactly two buttons. Click `Customer`; expect Browse visible and Browse heading; no new views appear. Clicking the active `Customer` button while on Browse keeps the same view and 11 cards.
2. `validates the business form and preserves entered values`: open Business; click `Publish` with empty fields; expect exactly the five empty-field messages (Business, Item name, Original price, Selling price, Expiry time), focus on the Business select, 0 custom listings in `localStorage`, and still on B1. Fill Business `Roti Rimba Bakery`, Item name `Test box`, Original price `4.00`, Selling price `5.00`, Expiry time `19:00`; click `Publish`; expect `Selling price cannot be more than the original price.`, focus on selling price, and the previously entered item name and prices still present. Change Original price to `6.00` and Selling price to `5.50`; click `Publish`; expect navigation to Browse and first card text contains `Test box`, `Roti Rimba Bakery`, `350 m`, `RM 6.00`, `RM 5.50`, and `Collect before 7:00 PM`.
3. `rejects invalid price precision and shows the range message`: open Business; choose a business, enter item `Pastry`, Original price `1.234`, Selling price `1.00`, Expiry time `19:00`; click `Publish`; expect `Enter an original price from RM 0.01 to RM 9999.99.` and no navigation. Repeat with Original price `5.00`, Selling price `0`; expect `Enter a selling price from RM 0.01 to RM 9999.99.`.
4. `publishes a listing that appears first and survives reload`: open Business; select `Kedai Kopi Senja`; enter Item name `Fresh croissant box`, Original price `10.00`, Selling price `6.00`, Expiry time `19:30`; click `Publish`. Expect Browse heading; `#listing-list [data-action="open-item"]` count 12; first card text contains `Fresh croissant box`, `Kedai Kopi Senja`, `600 m`, `RM 10.00`, `RM 6.00`, `Collect before 7:30 PM`; `Customer` button `aria-pressed="true"`. Assert `localStorage` `lastbite:v1` has one `customListings` entry with `id` starting `custom-`, and zero orders. Reload (`page.reload()`), wait for Browse, and assert the same first card and count 12 (no duplicate seed listings, persisted item still first).
5. `renders HTML entered as an item name as text` (Review Focus 1): open Business; select `Roti Rimba Bakery`; item name `<img src=x onerror="window.__xss=1">`; Original price `8.00`; Selling price `5.00`; Expiry time `20:00`; click `Publish`. Expect first card text contains the literal string `<img src=x onerror="window.__xss=1">`; `#listing-list img` count is 0; `await page.evaluate(() => window.__xss)` is `undefined`; no page errors collected.

- [ ] **Step 2: Run the business tests and confirm they fail**

Run: `npx playwright test tests/e2e/app-business.spec.js`  
Expected: failures on the Business tab/form assertions (B1 UI and submit handling not implemented yet); customer flow tests still pass.

- [ ] **Step 3: Implement B1 wiring and any needed UI polish**

`app.js`: implement the `show-business` action, the form `submit` listener, `formValues`/`formErrors` state, first-invalid-field focus and post-publish navigation as specified in Task 4 Step 5. Keep `render()` reusable for form re-renders with errors. Ensure Business tab active state and role switch visibility are correct in every state, including after returning from C3/C4 via the Customer button. If `screens.js` lacks anything from the B1 markup contract (labels, selected state, error ids, `aria-invalid`, `aria-describedby`), complete it there. Add form styles to `css/app.css`: stacked labels, full-width controls with 2px forest borders and 12–16px radius, min-height 44px, visible focus ring, error text in a contrast-safe dark orange/forest on cream (not light orange on cream), spacing between fields, full-width `Publish` button. On narrow screens, the form scrolls inside `#screen-root` and the Publish button remains reachable.

- [ ] **Step 4: Run the full test suite and commit**

Run: `npm test` — all unit tests and all E2E specs (site, customer, business) pass.  
Run `npm run dev`; verify manually at 390 × 844 and 1440 × 900: switch Customer ↔ Business, trigger an error, publish, confirm the new card at the top, reload and confirm persistence. Clear `localStorage` (`lastbite:v1`) and confirm seed data returns. After any visual or CSS fix, re-run `npm test` and confirm everything still passes before committing.

```bash
git diff --check
git status --short
git add js/app/screens.js js/app/app.js css/app.css tests/e2e/app-business.spec.js
git diff --cached --check
git diff --cached --stat
git commit -m "feat: add business listing flow with local persistence"
```

Confirm only those four files are staged. Do not use `git add -f` or `--no-verify`.

---

### Task 6: Accessibility, end-to-end journey, documentation and final verification

**Files:**
- Create: `tests/e2e/accessibility.spec.js`, `tests/e2e/journey.spec.js`
- Modify: `README.md`, and any HTML/CSS/JS files needed to fix verified accessibility or visual defects

**Interfaces:**
- Consumes: complete website and app, axe integration from `@axe-core/playwright`, Playwright setup.
- Produces: final documented, verified prototype.

- [ ] **Step 1: Write accessibility and full-journey tests**

`tests/e2e/accessibility.spec.js` uses `import AxeBuilder from '@axe-core/playwright'` and a helper:

```js
async function expectNoViolations(page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations).toEqual([]);
}
```

Add tests:

1. `website has no automated WCAG A/AA violations`: at 390 × 844 scan `/` in the default mobile state, then open the mobile menu and scan again; at 1440 × 900 scan `/`.
2. `splash has no automated WCAG A/AA violations`: install Playwright's clock before navigating (`await page.clock.install({ time: new Date('2026-12-16T08:00:00') });`), open `/app/`, and immediately pause the clock at the page's current fake time (`const now = await page.evaluate(() => Date.now()); await page.clock.pauseAt(new Date(now + 1));`) so the 1200 ms advance cannot fire yet. Assert the `LastBite` splash heading is visible, scan C1, then `await page.clock.fastForward(1200)` and assert the `Browse` heading appears.
3. `customer screens have no automated WCAG A/AA violations`: at 390 × 844 scan C2 Browse after the splash, C3 Item details after opening `Assorted bread box`, C4 Pay after `Place order`, and C5 Collection QR after `Pay now`. Wait for the relevant heading before scanning. Before scanning C5, wait for drawing to settle with `expect.poll`: either `#qr-canvas` is visible and its `toDataURL()` is longer than 1000 characters, or the fallback text `QR code could not be generated.` is visible.
4. `business screen has no automated WCAG A/AA violations`: scan B1 empty, then submit empty to produce the error state and scan B1 with errors.
5. `seed-load error view has no automated WCAG A/AA violations`: route `**/data/listings.json` to `abort()`, open `/app/`, wait for the `role="alert"` element containing `We couldn't load the LastBite prototype data. Run the site through the local development server and refresh.`, and scan it.
6. `both flows still work with reduced motion`: call `page.emulateMedia({ reducedMotion: 'reduce' })` before opening `/` and `/app/`; confirm the mobile menu opens and closes on the website, the splash still advances to Browse, and an order still reaches the Collection QR screen.

`tests/e2e/journey.spec.js`:

1. `goes from the website call to action through an order`: at 1440 × 900 open `/`; click the single `Open the app prototype` link; expect URL ending `/app/index.html`; wait for Browse heading; confirm 11 cards; open `Assorted bread box`, place the order, pay, and expect the Collection QR heading, a valid order code and a visible QR canvas. Assert no `pageerror` events.
2. `can publish as a business after arriving from the website`: at 390 × 844 open `/`, click the CTA, wait for Browse, switch to Business, publish `Evening snack box` for `Kuih Kita` (Original `6.00`, Selling `3.00`, Expiry `18:30`), expect it first on Browse with `500 m`, `RM 6.00`, `RM 3.00`, `Collect before 6:30 PM`.

- [ ] **Step 2: Run the new tests and fix real issues**

Run: `npx playwright test tests/e2e/accessibility.spec.js tests/e2e/journey.spec.js`  
Expected: journey tests pass; accessibility tests fail only on genuine violations. Fix each violation in markup/CSS (contrast, missing labels/names, landmark/heading issues, target size if reported). Re-run until all pass. Do not disable axe rules to make tests pass. If a specific axe rule is a demonstrable false positive, document the rule and reason in the spec, but exhaust markup/CSS fixes first. After any markup/CSS fix, re-run the full suite (`npm test`) and confirm it passes before committing.

- [ ] **Step 3: Perform the manual verification checklist**

Run `npm run dev` and check:

- **Website:** view at 390 × 844, 768 × 1024 and 1440 × 900. Confirm all ten sections in order, readable line lengths, no overlapping or clipped content, no horizontal scroll. Proofread every section against build pack §3 and references against §9; proofread the About section (Group 6, PEC 600, “not a real app yet”, “Thanks for following our idea!”). Confirm footer `Prototype` and exactly one `Open the app prototype` link.
- **App:** at 390 × 844 and 1440 × 900 inspect C1–C5 and B1. Confirm the phone frame is 390 × 844 on desktop, fills mobile, listing list scrolls internally, cards show all six required fields, C3/C4/C5 contain only the required content, B1 shows five labelled controls plus Publish, and the `Prototype` badge is always visible. Confirm B1 field order: Business, Item name, Original price (RM), Selling price (RM), Expiry time, Publish.
- **Keyboard only:** Tab through the website (skip link, header, nav, CTA, content links if any) and the app (switch, cards, back/primary buttons, form controls, errors). Confirm visible focus rings, Enter/Space activation, Escape closing mobile menu and returning focus to the toggle, focus moving to each new screen heading, and focus moving to the first invalid B1 field.
- **Reduced motion:** emulate `prefers-reduced-motion: reduce`; confirm scroll/transition motion is removed and both flows still work.
- **Console and network:** perform both full flows with DevTools open; no uncaught errors and no failed requests other than intentionally tested failures. Verify no external network requests are needed at runtime (fonts, QR, scripts, data all local).
- **Persistence reset:** clear key `lastbite:v1`; reload `/app/`; confirm 11 seed listings return and no custom items or orders remain. Confirm seed data in `data/*.json` is untouched by publishing.

Record any visual defects found and fix them; re-run the relevant tests after fixes.

- [ ] **Step 4: Write the final README**

Update `README.md` with:

- Project overview and scope (student prototype, MSU Shah Alam pilot, fake data, simulated payment, no real backend/accounts/payments/GPS).
- Quick start: Node 20+; `npm run dev` (no install needed to serve); open `http://127.0.0.1:4173/` for the website and `/app/` for the app; no build step. Mention do not open files directly with `file://`.
- Testing: `npm install`; `npx playwright install chromium` once; `npm test` (runs `test:unit` then `test:e2e`); optional separate commands.
- How to reset demo data: clear site data or delete `localStorage` key `lastbite:v1`; seed data reloads from JSON.
- Project structure (short annotated tree) and where to replace the temporary wordmark/assets later (`img/`, `css/tokens.css` brand tokens when logo colours are confirmed).
- Asset provenance/licences: Anton and Poppins from Fontsource, QR bundle from the `qrcode` package; licence files in `fonts/` and `vendor/`.
- Implemented features, explicit limitations (single-browser persistence, static distance/location, no expiry enforcement, no routing/history, no real-time sync), and what was intentionally not built.
- Short demo walkthrough (website → CTA → browse → item → pay → QR; switch to Business → publish → see it first on Browse), plus a note that the 3–5 student test from build pack §8 is to be run by the project owner using this walkthrough.
- Verification summary: list the actual commands/tests run and their results; do not claim unrun checks.

- [ ] **Step 5: Final verification and commit**

Run `npm test`. Expected: every unit test and every E2E test passes, including accessibility and journey specs.  
Run `npm run test:unit` alone once to confirm it is still self-contained.  
Run `npm run dev`, open `/` and `/app/`, and verify both load without console errors.  
Run the commit gate: `git diff --check`, then `git status --short`, stage explicit files, and run `git diff --cached --check` and `git diff --cached --stat` before committing.

```bash
git diff --check
git status --short
git add README.md tests/e2e/accessibility.spec.js tests/e2e/journey.spec.js
# If Step 2 or Step 3 changed source files, add each edited file explicitly by path, for example:
# git add css/site.css app/index.html
git diff --cached --check
git diff --cached --stat
git commit -m "docs: complete accessibility checks and demo guide"
```

If Step 2 or Step 3 required source fixes, include each edited file by explicit path and mention them in the final summary. Confirm `git status --short` and `git diff --cached --stat` list only intended files and no `.env`, secrets, `node_modules/`, Playwright reports, `test-results/` or temp files. Do not use `git add -f`, `--no-verify` or whole-directory staging. If any test failed, fix it and re-run `npm test` before committing.

---

## Final Check Against the Spec

- Website copy/order/references and nav links scrolling to sections: Task 2 (E2E asserts copy, order, hash and scroll position; manual audit in Task 6).
- Brand colours/type/cards/wordmark/Prototype labels: Tasks 2 and 4 (tokens, CSS, tests).
- Seed data fidelity and hardening of the local server (path traversal, symlink/junction escape, null bytes): Task 1.
- All six app screens and customer flow: Task 4.
- B1 approved fields, validation, role switch, publish→C2, reload persistence: Task 5.
- Safe `localStorage` resolution (throwing property access, missing methods) and hydration resilience: Task 3.
- Seed data immutability (private deep copies, frozen records, getters return copies): Task 3.
- QR generation and all fallbacks (blocked library, synchronous throw, callback error, rejected promise, missing canvas): Task 4.
- Accessibility including C1 Splash and seed-load error view, reduced motion, responsive checks, full journey, README, reset instructions: Task 6.
- Git safeguards: `.env`/`.env.*` ignored with `.env.example` allowed, commit gate with `git diff --check`, test reruns after final visual/accessibility fixes, explicit file staging, no `git add -f` or `--no-verify`: Global Constraints and Tasks 1–6.
- No extra features or screens: enforced by DOM/action contracts, route lists and tests; nothing else is authorized.
