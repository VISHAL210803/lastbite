# LastBite Prototype

LastBite is a student business-idea prototype for **PEC 600 Entrepreneurial Skills**, made by **Group 6**. It connects local food businesses with students and the community to sell discounted surplus food before closing time. All sample businesses, listings, prices and orders are invented for the prototype; payment is simulated and this is not a commercial product.

## Run locally

Requires **Node.js 20 or newer** (developed and tested on Node 24).

```bash
npm run dev
```

Open:

- Website: <http://127.0.0.1:4173/>
- App: <http://127.0.0.1:4173/app/>

Set the `PORT` environment variable to use a different port. Load both interfaces through the local server on the same origin; do not open the HTML files with `file://`.

`npm install` is needed only for tests and asset preparation. The committed local fonts, QR library, photographs and zero-dependency Node server run without installing runtime packages.

## URLs and deep links

- `/` — the redesigned “Neighbourhood Rescue Market” website with a live, read-only marketplace preview.
- `/app/` — the customer splash flow (C1 → C2).
- `/app/index.html?listing=l1` — direct item-details example; opens C3 and skips the splash.
- `/app/index.html?listing=<id>` — used by every website marketplace card and the hero featured card. An unknown or stale ID opens Browse with the alert `That listing is no longer available.`

The app has six views: C1 Splash, C2 Browse, C3 Item details, C4 Pay, C5 Collection QR and B1 List surplus food. The Customer / Business switch is persistent app chrome, not an extra screen.

## Customer app PWA

The customer app at `/app/` is installable as a Progressive Web App when served from `http://127.0.0.1:4173/app/` in a supported browser. Its manifest is `/app/manifest.webmanifest`, its icons are local under `app/icons/`, and its service worker at `/app/sw.js` is scoped to `/app/` only.

After one successful online visit, the app shell, local fonts, styles, scripts, QR library, seed JSON, icons and 11 listing photos are cached for offline use. The customer flow (Browse → Item details → Pay → Collection QR) works offline, and the Business tab continues to use the same local store; custom listings and orders remain limited to `localStorage` for that browser profile. The website at `/` is not controlled by the app service worker and still needs the local server.

To clear the cached app shell, clear site data or unregister the service worker in browser developer tools; the next online visit rebuilds the cache. When cached app assets change, bump `CACHE_NAME` in `app/sw.js`.

## Demo walkthrough

1. **Customer on the website:** Open `/`, browse or filter the live marketplace preview, and click a listing. The app opens on its item details; choose **Place order**, review the simulated payment, choose **Pay now**, and show the collection QR code.
2. **Business publishing:** Open `/app/`, switch to **Business**, and publish a surplus-food listing. It appears first on app Browse and in the website preview (an open website tab updates live, and refreshes show it too). Open it from the website and optionally order it as a customer.
3. **Reset:** Clear site data or remove `lastbite:v1` from browser storage to return to the 11 seed listings and remove custom listings and orders.

## Short user-testing script

This is an owner-led activity to run with 3–5 students. Results are to be collected by the owner; this repository contains no participant results.

**Tasks**

1. Find an affordable meal and open its details.
2. Complete a simulated order and show the collection QR code.
3. Switch to Business and publish a surplus-food listing.
4. Find that newly published listing on the website.
5. Explain what happens to your listing after refreshing the page, and what happens in a different browser or device.

**Questions**

1. What does LastBite do?
2. Who is it for?
3. Which step, if any, was confusing?
4. Do you trust the price and collection-time details shown?

## Data and persistence

- `data/businesses.json` and `data/listings.json` are read-only seed data and are never copied into storage.
- Runtime custom listings and orders are stored in browser `localStorage` under `lastbite:v1`. The website only reads this data; publishing and simulated orders happen in the app.
- **Limitations:** data is local to one browser profile and one origin. It is not synced across devices, browsers, profiles or private windows; clearing site data resets everything; two tabs writing at the same time are last-write-wins; there is no backend.

## Tests and verification

```bash
npm run test:unit
npm run test:e2e
npm test
```

Run `npx playwright install chromium` once before using the Playwright tests. `npm test` runs all unit tests and all end-to-end specs covering the website marketplace, customer app, business publishing, shared-data journeys, PWA manifest/offline support and axe accessibility checks.

## Photography and fonts

All photographs are stored locally under `images/editorial/` and `images/listings/`; no image is hotlinked at runtime. Pexels/Unsplash licences do not require visible attribution, but the permanent photographer, source, licence and modification record is kept in [docs/IMAGE_CREDITS.md](docs/IMAGE_CREDITS.md). Font licences live under `fonts/`, and the vendored QR library licence is `vendor/LICENSE-qrcode.txt`.

## Project structure

```text
index.html               redesigned website
app/                     app shell, web app manifest, service worker and local app icons
css/                     shared tokens, local fonts, website and app styles
js/                      site controller, listing media mapping and app modules
data/                    read-only seed JSON
images/editorial/        8 local editorial photographs
images/listings/         11 local listing photographs
vendor/                  local QR browser bundle and licence
scripts/                 zero-dependency local static server
tests/unit/              Node test runner checks
tests/e2e/               Playwright journeys, flows and accessibility checks
docs/                    build pack, image credits, design record and plan
```

## Prototype limitations

- No real accounts, backend, database, payments, live GPS or live inventory counts.
- “Real-time” is supplied concept copy; collect-before/expiry times are not compared with the current clock and expired times are not rejected.
- Offline PWA support is available after the first successful online visit and is stored per browser profile; clearing site data removes both the cache and local prototype data. The website itself is not cached for offline use.
- Search, sorting and category filters are not in the app; the website marketplace preview provides category filters, while the app lists custom listings first and seed listings in order.
- The owner-approved design record and implementation plan are under `docs/superpowers/`. `docs/LASTBITE_BUILD_PACK.md` remains the unchanged source of requirements.
