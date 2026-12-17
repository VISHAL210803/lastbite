# LastBite Prototype

Student prototype for PEC 600.

## Requirements

- Node.js 20 or newer (developed and tested on Node 24)
- npm (only for installing test tooling and preparing assets)

## Run locally

The local server uses Node built-ins only, so no installed packages are needed to serve the prototype:

```bash
npm run dev
```

Open `http://127.0.0.1:4173/` for the website and `http://127.0.0.1:4173/app/` for the app prototype. Set the `PORT` environment variable to use a different port. Do not open the HTML files directly with `file://`; load them through the local server.

## Tests and assets

`npm install` is needed only for the test tooling and for preparing local assets such as fonts and the QR library:

```bash
npm install
npx playwright install chromium
npm test
```

## Status

This first task sets up the static server, seed data and their unit tests. The website and app sections are completed in later tasks; this note will be replaced with the full usage, testing and demo guide in Task 6.
