# LastBite Prototype — Design Record

**Date:** 16 December 2026  
**Status:** Approved in conversation on 16 December 2026; written record for implementation  
**Primary content source:** `docs/LASTBITE_BUILD_PACK.md`

This document records the approved technical direction. It does not replace the build pack. Where this document and the build pack differ on website copy, section order, sample data or branding, the build pack wins. The only intentional additions to the build pack are recorded under “Approved decisions”.

## Intent

Build two deliverables for the PEC 600 student prototype:

1. A one-page marketing website with the ten supplied sections in the supplied order and wording.
2. A browser-based mobile app prototype (390 × 844) with six screens:
   - C1 Splash
   - C2 Browse
   - C3 Item details
   - C4 Pay
   - C5 Collection QR
   - B1 List surplus food

LastBite is a student business idea for food businesses near MSU Shah Alam. Business names, prices, times and distances are fake sample data. Payment is simulated. The result is not a commercial application.

## Goals

- Present the supplied concept, problem, solution, audience, USP, five-step flow, resources, references and about text faithfully.
- Demonstrate the complete customer flow: splash → browse → item → pay → collection QR.
- Demonstrate the business flow: publish a surplus-food listing on B1 and see it appear on C2.
- Keep the prototype easy to run locally, easy to demo, and simple enough for a beginner to read and maintain.
- Work offline after first setup except for the local server itself.
- Meet basic accessibility standards (WCAG 2.1 A/AA checks with axe) and work at 390 px and 1440 px.

## Non-goals

No real backend, database, accounts, login, authentication, business onboarding, real payments, payment-method fields, GPS or maps, live geolocation, search, filters, sorting controls, live countdowns, expiry enforcement against the real clock, order history, QR scanning or verification, refunds, cancellations, admin tools, extra app screens or extra website sections. No Figma deliverable is included. No mascot or replacement logo is invented.

“Real-time, location-based listings” remains supplied marketing copy. The prototype shows the static location label “Near MSU Shah Alam” and the supplied distances from the campus gate.

## Constraints

- Static HTML, CSS and vanilla JavaScript ES modules. No frontend framework, bundler or production build step.
- Seed data lives in JSON. Runtime writes live in `localStorage`.
- A small Node static server (`npm run dev`) is required so `fetch` can load JSON reliably.
- Node tooling is used for the local server and tests only; it is not required at runtime beyond serving files.
- Fonts and the QR library are stored locally in the repository.
- Brand tokens: forest green `#1B4D2B`, burnt orange `#C8501B`, cream `#FBF1DA` (approximate until the owner provides the logo).
- Headings use Anton, uppercase; body text uses Poppins.
- Cards use rounded corners, a forest-green border and an orange offset shadow.
- The temporary identity is a typographic “LastBite” wordmark. No mascot or replacement logo is invented.
- “Prototype” is visible in the website footer and in the app.
- Website section order and supplied copy are preserved verbatim from build pack §3. References are preserved from §9. Sample data is preserved from §5.

## Approved decisions

1. **Architecture:** Option A, static website plus static browser app with JSON seed data and `localStorage` runtime persistence.
2. **B1 fields:** keep item name, selling price and expiry time; add a required Business dropdown containing the eight supplied businesses and a required Original price field. Both prices must be greater than zero, have at most two decimal places, and not exceed RM 9999.99; original price must be greater than or equal to selling price. Equal prices are allowed.
3. **App navigation:** a simple Customer / Business switch in the app interface. No additional screens.
4. **Logo:** temporary typographic wordmark until the owner supplies logo files. Supplied approximate palette remains in use.
5. **Assets:** no food photography is required. The design relies on typography, colour and layout; no third-party imagery is introduced.

## Approaches considered

| Approach | Summary | Trade-off | Decision |
| --- | --- | --- | --- |
| A. Static site + JSON + `localStorage` | Plain HTML/CSS/JS, shared tokens, app store persisted per browser | Data exists only in one browser profile; resetting site data restores seed state | **Chosen** |
| B. Static frontend + PHP/MySQL on XAMPP | Implements the optional schema and a real API | Extra setup, server validation, failure modes and identity questions; unnecessary for a single-device demo | Rejected for now; store module isolates persistence so it could be replaced later |
| C. React/Vite SPA | Components and router | Adds build tooling and complexity for six screens | Rejected |

The browser cannot write to a JSON file. JSON is therefore read-only seed data, and `localStorage` holds the two runtime-created record types: published listings and orders.

## Architecture

```text
index.html ──► app/index.html
website            │
                   ├── js/app/app.js       screen state, events, focus, QR drawing
                   ├── js/app/screens.js   render functions returning escaped HTML
                   ├── js/app/store.js     seed load, validation, persistence, orders
                   ├── js/app/format.js    money, time and distance helpers
                   ├── data/*.json         read-only seed (8 businesses, 11 listings)
                   ├── vendor/qrcode.min.js
                   └── localStorage        { customListings: [], orders: [] }
```

### Data model

- **Business:** `{ id: number, name: string, type: string, distanceM: number, closesAt: "HH:MM" }`
- **Listing:** `{ id: string, businessId: number, itemName: string, originalPriceSen: number, priceSen: number, collectBefore: "HH:MM" }`
  - Seed IDs are `l1`–`l11`; published listing IDs are `custom-<uuid>`.
  - Prices are integer sen to keep totals exact.
  - Distances are integer metres; 1.2 km is stored as 1200.
- **Order:** `{ orderCode, listingId, itemName, businessName, totalSen, collectBefore, createdAt }`
  - Order code format: `LB-` plus six characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.
  - QR content is the order code only. Payment is simulated instantly.

`localStorage` key: `lastbite:v1`. Only `customListings` (newest first) and `orders` are saved; seed records are always loaded fresh from JSON. If storage is missing, unreadable, or malformed, or if access throws, the app falls back to an in-memory store with seed data and keeps working. Custom listings that reference an unknown business are ignored.

### Screen behaviour

- The prototype bar shows a “Prototype” badge. From C2 onward it also shows the Customer / Business switch.
- C1 auto-advances to C2 after 1200 ms.
- Customer tab always opens C2 (unless already there). Business tab opens B1 (unless already there). Switching tabs discards unsaved B1 input.
- C2 lists published custom items first (newest first), then seed listings in pack order. Each card shows item, business name, distance, original price, discounted price and collect-before time.
- C3 has Back to browse and Place order. C4 has Back to item and Pay now; summary is for one item, total equals discounted price. C5 shows QR, order code, collect-before time and the supplied message.
- B1 shows Business, Item name, Original price (RM), Selling price (RM), Expiry time and Publish. On validation failure, the form is re-rendered with entered values, field errors and focus on the first invalid field. On success, the app opens C2 with the new item first.
- Items are rendered as text, never as HTML. No time comparison against the current clock is performed.
- No URL routing or browser-history integration is added.

### File responsibilities

- `css/fonts.css`: `@font-face` declarations for self-hosted Anton and Poppins.
- `css/tokens.css`: shared custom properties, minimal reset and base typography.
- `css/site.css`: landing-page layout and responsive styles.
- `css/app.css`: phone frame, app chrome, screens, forms and QR layout.
- `js/site.js`: mobile navigation only (toggle, close on link click, close on Escape).
- `js/app/store.js`: only module that reads/writes persistence. No DOM access.
- `js/app/screens.js`: pure HTML-string render functions; escapes all dynamic values.
- `js/app/app.js`: initializes the store, holds screen state, handles delegated events, manages focus and draws the QR.
- `scripts/serve.mjs`: zero-dependency local static server on `127.0.0.1:4173`.
- `tests/unit/*.test.js`: Node test runner checks for data, server, formatting and store.
- `tests/e2e/*.spec.js`: Playwright checks for website, app flows, journey and axe accessibility.

## UI direction

- **Website:** editorial, poster-like layout using the supplied colours and heavy condensed type. Forest-green and cream panels alternate; orange is used for emphasis, borders/shadows and accents. A large typographic hero carries the two supplied headline lines, the tagline, the three-word strip and the single “Open the app prototype” link styled as a button. Sections use generous spacing; audience, USP, steps and resources use rounded forest-bordered cards with hard orange offset shadows. No photographs, stock imagery or invented illustrations.
- **App:** 390 × 844 phone frame centred on desktop; fills the viewport on smaller screens. Cream surface, forest text and borders, orange accents, rounded listing cards, large touch targets, visible focus rings and scrollable screen content. QR sits on a white rounded card.
- **Accessibility:** semantic landmarks and one `h1` per screen/page; skip link on the website; labelled form controls and described errors; focus moved to the new screen heading after navigation; reduced-motion overrides; no colour pair below WCAG AA contrast for its use.

## Testing and verification

- `npm run test:unit` — Node test runner.
- `npx playwright install chromium` once, then `npm run test:e2e`.
- `npm test` — unit and E2E suites.
- Automated checks cover seed fidelity, server behaviour, formatting, validation, persistence failures, both flows, reload persistence, text escaping, seed-load failure, QR fallback, viewport behaviour and axe WCAG 2.1 A/AA scans.
- Manual checks cover visual review at 390, 768 and 1440 widths, keyboard navigation, reduced-motion mode, console output and a final copy audit against the build pack.
- The build pack’s “test with 3–5 students” step is an owner-led activity. The plan prepares a short demo walkthrough for it but does not simulate participant testing.
