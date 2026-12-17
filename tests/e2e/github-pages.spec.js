import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { createStaticServer } from '../../scripts/serve.mjs';

const PROJECT_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const BASE_PATH = '/lastbite/';
const ORDER_CODE_PATTERN = /^LB-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const LISTING_IMAGES = [
  'assorted-bread-box.jpg',
  'cream-cheese-buns.jpg',
  'chicken-pesto-sandwich.jpg',
  'slice-of-cake.jpg',
  'nasi-lemak-ayam.jpg',
  'mee-goreng.jpg',
  'pastry-box.jpg',
  'student-set-meal.jpg',
  'nasi-campur.jpg',
  'aglio-olio-pasta.jpg',
  'assorted-kuih.jpg',
];

let server;
let origin;
let siteUrl;
let appUrl;

test.beforeAll(async () => {
  server = createStaticServer(PROJECT_ROOT, { basePath: BASE_PATH });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  origin = `http://127.0.0.1:${server.address().port}`;
  siteUrl = `${origin}${BASE_PATH}`;
  appUrl = `${origin}${BASE_PATH}app/`;
});

test.afterAll(async () => {
  if (server?.listening) {
    await new Promise((resolve) => server.close(resolve));
  }
});

function trackPage(page) {
  const pageErrors = [];
  const failedResponses = [];
  const outsideBaseRequests = [];

  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => {
    if (!/^https?:/.test(request.url())) return;
    const url = new URL(request.url());
    if (url.origin !== origin || url.pathname === '/favicon.ico') return;
    if (!url.pathname.startsWith(BASE_PATH)) outsideBaseRequests.push(url.pathname);
  });
  page.on('response', (response) => {
    if (!/^https?:/.test(response.url())) return;
    const url = new URL(response.url());
    if (url.origin !== origin || url.pathname === '/favicon.ico') return;
    if (response.status() >= 400) {
      failedResponses.push(`${response.status()} ${url.pathname}`);
    }
  });

  return { pageErrors, failedResponses, outsideBaseRequests };
}

async function waitForAllImages(page, selector = 'img') {
  await page.evaluate(async () => {
    const scroller = document.getElementById('screen-root');
    if (scroller) {
      const step = Math.max(200, scroller.clientHeight * 0.8);
      for (let y = 0; y <= scroller.scrollHeight; y += step) {
        scroller.scrollTop = y;
        await new Promise((resolve) => setTimeout(resolve, 30));
      }
      scroller.scrollTop = 0;
    } else {
      const step = Math.max(300, window.innerHeight * 0.8);
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo({ top: y, left: 0, behavior: 'instant' });
        await new Promise((resolve) => setTimeout(resolve, 30));
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  });
  await page.waitForFunction(
    (targetSelector) => {
      const images = [...document.querySelectorAll(targetSelector)];
      return images.length > 0 && images.every((image) => image.complete && image.naturalWidth > 0);
    },
    selector,
    { timeout: 15000 },
  );
}

async function getImageDimensions(page, src) {
  return page.evaluate(
    (url) =>
      new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
        image.onerror = () => reject(new Error(`Could not load image ${url}`));
        image.src = url;
      }),
    src,
  );
}

async function waitForActiveServiceWorker(page) {
  return page.evaluate(async () => {
    const timeout = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Service worker did not become ready')), 5000);
    });
    const registration = await Promise.race([navigator.serviceWorker.ready, timeout]);
    const activeWorker = registration.active;
    if (activeWorker && activeWorker.state !== 'activated') {
      await new Promise((resolve, reject) => {
        const activationTimeout = setTimeout(
          () => reject(new Error('Service worker did not become activated')),
          5000,
        );
        activeWorker.addEventListener('statechange', () => {
          if (activeWorker.state === 'activated') {
            clearTimeout(activationTimeout);
            resolve();
          }
        });
      });
    }
    return {
      scope: registration.scope,
      scriptURL: activeWorker?.scriptURL ?? '',
      state: activeWorker?.state ?? '',
    };
  });
}

async function readAppCache(page) {
  return page.evaluate(async () => {
    const names = await caches.keys();
    const name = names.find((cacheName) => cacheName.startsWith('lastbite-app-'));
    if (!name) return null;
    const cache = await caches.open(name);
    const requests = await cache.keys();
    return {
      name,
      urls: requests.map((request) => {
        const url = new URL(request.url);
        return `${url.pathname}${url.search}`;
      }),
    };
  });
}

test('serves the website, fonts, photos and deep links under /lastbite/', async ({ page }) => {
  const errors = trackPage(page);
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto(siteUrl);
  await expect(page.locator('#marketplace-preview')).toHaveAttribute('data-state', 'ready');
  const cards = page.locator('#marketplace-list [data-testid="listing-card"]');
  await expect(cards).toHaveCount(11);

  await waitForAllImages(page);
  const imageSources = await page
    .locator('img')
    .evaluateAll((images) => images.map((image) => image.currentSrc));
  expect(imageSources.length).toBeGreaterThanOrEqual(20);
  expect(imageSources.every((src) => src.startsWith(`${origin}${BASE_PATH}images/`))).toBe(true);

  const assets = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      sheets: [...document.styleSheets].map((sheet) => new URL(sheet.href).pathname),
      loadedFonts: [...document.fonts]
        .filter((font) => font.status === 'loaded')
        .map((font) => font.family),
      headingFont: getComputedStyle(document.getElementById('home-title')).fontFamily,
    };
  });
  expect(assets.sheets).toHaveLength(3);
  expect(assets.sheets.every((pathname) => pathname.startsWith(`${BASE_PATH}css/`))).toBe(true);
  expect(assets.loadedFonts.some((family) => family.includes('Anton'))).toBe(true);
  expect(assets.loadedFonts.some((family) => family.includes('Poppins'))).toBe(true);
  expect(assets.headingFont).toContain('Anton');

  const cta = page.locator('a.button-primary');
  await expect(cta).toHaveAttribute('href', 'app/index.html');
  expect(await cta.evaluate((link) => link.href)).toBe(`${origin}${BASE_PATH}app/index.html`);

  const firstCard = cards.first();
  await expect(firstCard).toHaveAttribute('href', 'app/index.html?listing=l1');
  const firstCardImage = firstCard.locator('img');
  const firstCardSrc = await firstCardImage.getAttribute('src');
  expect(new URL(firstCardSrc, siteUrl).href).toBe(
    `${origin}${BASE_PATH}images/listings/assorted-bread-box.jpg`,
  );
  await expect
    .poll(() => firstCardImage.evaluate((image) => image.complete && image.naturalWidth > 0))
    .toBe(true);

  await firstCard.click();
  await expect(page).toHaveURL(`${origin}${BASE_PATH}app/index.html?listing=l1`);
  await expect(page.getByRole('heading', { name: 'Assorted bread box' })).toBeVisible();
  const itemPhoto = page.locator('.item-photo');
  await expect(itemPhoto).toHaveAttribute('src', `${BASE_PATH}images/listings/assorted-bread-box.jpg`);
  await expect
    .poll(() => itemPhoto.evaluate((image) => image.complete && image.naturalWidth > 0))
    .toBe(true);

  expect(errors.failedResponses).toEqual([]);
  expect(errors.outsideBaseRequests).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
});

test('serves the app, manifest, icons, service worker and photos under /lastbite/app/', async ({
  page,
}) => {
  const errors = trackPage(page);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto(appUrl);
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expect(page.locator('#listing-list [data-action="open-item"]')).toHaveCount(11);

  await waitForAllImages(page, '#listing-list img');
  const appImageSources = await page
    .locator('#listing-list img')
    .evaluateAll((images) => images.map((image) => image.currentSrc));
  expect(appImageSources).toHaveLength(11);
  expect(
    appImageSources.every((src) => src.startsWith(`${origin}${BASE_PATH}images/listings/`)),
  ).toBe(true);
  const attributeSources = await page
    .locator('#listing-list img')
    .evaluateAll((images) => images.map((image) => image.getAttribute('src')));
  expect(attributeSources.every((src) => src.startsWith(`${BASE_PATH}images/listings/`))).toBe(
    true,
  );

  const appAssets = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      sheets: [...document.styleSheets].map((sheet) => new URL(sheet.href).pathname),
      loadedFonts: [...document.fonts]
        .filter((font) => font.status === 'loaded')
        .map((font) => font.family),
      qrLibraryLoaded: typeof window.QRCode?.toCanvas === 'function',
    };
  });
  expect(appAssets.sheets).toHaveLength(3);
  expect(appAssets.sheets.every((pathname) => pathname.startsWith(`${BASE_PATH}css/`))).toBe(true);
  expect(appAssets.loadedFonts.some((family) => family.includes('Anton'))).toBe(true);
  expect(appAssets.loadedFonts.some((family) => family.includes('Poppins'))).toBe(true);
  expect(appAssets.qrLibraryLoaded).toBe(true);

  const manifestHref = await page
    .locator('link[rel="manifest"]')
    .evaluate((link) => link.href);
  expect(manifestHref).toBe(`${origin}${BASE_PATH}app/manifest.webmanifest`);
  const manifestResponse = await page.request.get(manifestHref);
  expect(manifestResponse.status()).toBe(200);
  expect(manifestResponse.headers()['content-type']).toContain('application/manifest+json');
  const manifest = await manifestResponse.json();
  const manifestUrl = manifestResponse.url();

  expect(new URL(manifest.start_url, manifestUrl).href).toBe(`${origin}${BASE_PATH}app/`);
  expect(new URL(manifest.scope, manifestUrl).href).toBe(`${origin}${BASE_PATH}app/`);
  expect(new URL(manifest.id, manifestUrl).href).toBe(`${origin}${BASE_PATH}app/`);
  expect(manifest.display).toBe('standalone');
  expect(manifest.theme_color).toBe('#1B4D2B');
  expect(manifest.background_color).toBe('#FBF1DA');

  for (const icon of manifest.icons) {
    const iconUrl = new URL(icon.src, manifestUrl).href;
    expect(iconUrl.startsWith(`${origin}${BASE_PATH}app/icons/`)).toBe(true);
    const iconResponse = await page.request.get(iconUrl);
    expect(iconResponse.status(), iconUrl).toBe(200);
    expect(iconResponse.headers()['content-type']).toContain('image/png');
    const [width, height] = icon.sizes.split('x').map(Number);
    expect(await getImageDimensions(page, iconUrl)).toEqual({ width, height });
  }

  const serviceWorker = await waitForActiveServiceWorker(page);
  expect(serviceWorker).toEqual({
    scope: `${origin}${BASE_PATH}app/`,
    scriptURL: `${origin}${BASE_PATH}app/sw.js`,
    state: 'activated',
  });

  const cache = await readAppCache(page);
  expect(cache, 'an app cache should be created').not.toBeNull();
  expect(cache.urls.every((url) => url.startsWith(BASE_PATH))).toBe(true);
  const requiredAssets = [
    `${BASE_PATH}app/`,
    `${BASE_PATH}app/index.html`,
    `${BASE_PATH}app/manifest.webmanifest`,
    `${BASE_PATH}app/icons/icon-192.png`,
    `${BASE_PATH}app/icons/icon-512.png`,
    `${BASE_PATH}app/icons/icon-maskable-512.png`,
    `${BASE_PATH}app/icons/apple-touch-icon.png`,
    `${BASE_PATH}css/fonts.css`,
    `${BASE_PATH}css/tokens.css`,
    `${BASE_PATH}css/app.css`,
    `${BASE_PATH}fonts/anton-latin-400-normal.woff2`,
    `${BASE_PATH}fonts/poppins-latin-400-normal.woff2`,
    `${BASE_PATH}fonts/poppins-latin-500-normal.woff2`,
    `${BASE_PATH}fonts/poppins-latin-600-normal.woff2`,
    `${BASE_PATH}fonts/poppins-latin-700-normal.woff2`,
    `${BASE_PATH}js/app/app.js`,
    `${BASE_PATH}js/app/store.js`,
    `${BASE_PATH}js/app/screens.js`,
    `${BASE_PATH}js/app/format.js`,
    `${BASE_PATH}js/listing-media.js`,
    `${BASE_PATH}vendor/qrcode.min.js`,
    `${BASE_PATH}data/businesses.json`,
    `${BASE_PATH}data/listings.json`,
    ...LISTING_IMAGES.map((file) => `${BASE_PATH}images/listings/${file}`),
  ];
  for (const asset of requiredAssets) {
    expect(cache.urls, `cache should include ${asset}`).toContain(asset);
  }

  expect(errors.failedResponses).toEqual([]);
  expect(errors.outsideBaseRequests).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
});

test('keeps the customer flow offline under /lastbite/app/', async ({ page, context }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto(appUrl);
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await waitForActiveServiceWorker(page);
  await expect
    .poll(async () => (await readAppCache(page))?.urls.length ?? 0, { timeout: 10000 })
    .toBeGreaterThanOrEqual(34);
  const cache = await readAppCache(page);
  expect(cache.urls.every((url) => url.startsWith(BASE_PATH))).toBe(true);

  await context.setOffline(true);
  try {
    await page.goto(appUrl);
    await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
    await expect(page.locator('#listing-list [data-action="open-item"]')).toHaveCount(11);
    const firstImage = page.locator('#listing-list img').first();
    await expect(firstImage).toHaveAttribute(
      'src',
      `${BASE_PATH}images/listings/assorted-bread-box.jpg`,
    );
    await expect
      .poll(() => firstImage.evaluate((image) => image.complete && image.naturalWidth > 0))
      .toBe(true);

    await page.goto(`${appUrl}?listing=l3`);
    await expect(page.getByRole('heading', { name: 'Chicken pesto sandwich' })).toBeVisible();
    const itemPhoto = page.locator('.item-photo');
    await expect(itemPhoto).toHaveAttribute(
      'src',
      `${BASE_PATH}images/listings/chicken-pesto-sandwich.jpg`,
    );
    await expect
      .poll(() => itemPhoto.evaluate((image) => image.complete && image.naturalWidth > 0))
      .toBe(true);

    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.getByRole('heading', { name: 'Pay' })).toBeVisible();
    await expect(page.locator('[data-testid="order-total"]')).toHaveText('RM 6.00');
    await page.getByRole('button', { name: 'Pay now' }).click();
    await expect(page.getByRole('heading', { name: 'Collection QR' })).toBeVisible();
    await expect(page.locator('[data-testid="order-code"]')).toHaveText(ORDER_CODE_PATTERN);
    const canvas = page.locator('#qr-canvas');
    await expect(canvas).toBeVisible();
    await expect
      .poll(() => canvas.evaluate((element) => element.toDataURL().length))
      .toBeGreaterThan(1000);
    await expect(page.getByText('Less waste. More meals. Happier communities.')).toBeVisible();

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('lastbite:v1')));
    expect(stored.orders).toHaveLength(1);
    expect(stored.orders[0]).toMatchObject({ listingId: 'l3', totalSen: 600 });
  } finally {
    await context.setOffline(false);
  }

  expect(pageErrors).toEqual([]);
});

test('publishes from the subpath app and updates the subpath website', async ({ context }) => {
  const appPage = await context.newPage();
  const sitePage = await context.newPage();
  await appPage.setViewportSize({ width: 390, height: 844 });
  await sitePage.setViewportSize({ width: 390, height: 844 });
  const appErrors = trackPage(appPage);
  const siteErrors = trackPage(sitePage);

  await sitePage.goto(siteUrl);
  await expect(sitePage.locator('#marketplace-preview')).toHaveAttribute('data-state', 'ready');
  await expect(sitePage.locator('#marketplace-list [data-testid="listing-card"]')).toHaveCount(11);

  await appPage.goto(appUrl);
  await expect(appPage.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await appPage.locator('#role-switch').getByRole('button', { name: 'Business' }).click();
  await expect(appPage.getByRole('heading', { name: 'List surplus food' })).toBeVisible();
  await appPage
    .getByLabel('Business', { exact: true })
    .selectOption({ label: 'Roti Rimba Bakery' });
  await appPage.getByLabel('Item name', { exact: true }).fill('Last-bite pastry box');
  await appPage.getByLabel('Original price (RM)', { exact: true }).fill('9.00');
  await appPage.getByLabel('Selling price (RM)', { exact: true }).fill('4.50');
  await appPage.getByLabel('Expiry time', { exact: true }).fill('19:00');
  await appPage.getByRole('button', { name: 'Publish' }).click();
  await expect(appPage.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expect(appPage.locator('#listing-list img').first()).toHaveAttribute(
    'src',
    `${BASE_PATH}images/listings/pastry-box.jpg`,
  );

  const siteCards = sitePage.locator('#marketplace-list [data-testid="listing-card"]');
  await expect(siteCards).toHaveCount(12);
  const firstCardText = (await siteCards.first().innerText()).replace(/\s+/g, ' ').trim();
  expect(firstCardText).toContain('Last-bite pastry box');
  expect(firstCardText).toContain('Now RM 4.50');
  await expect(siteCards.first()).toHaveAttribute('href', /^app\/index\.html\?listing=custom-/);
  await expect(siteCards.first().locator('img')).toHaveAttribute(
    'src',
    `${BASE_PATH}images/listings/pastry-box.jpg`,
  );

  await siteCards.first().click();
  await expect(sitePage).toHaveURL(
    new RegExp(`^${origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${BASE_PATH}app/index\\.html\\?listing=custom-`),
  );
  await expect(sitePage.getByRole('heading', { name: 'Last-bite pastry box' })).toBeVisible();
  await expect(sitePage.locator('.item-photo')).toHaveAttribute(
    'src',
    `${BASE_PATH}images/listings/pastry-box.jpg`,
  );
  await sitePage.getByRole('button', { name: 'Place order' }).click();
  await expect(sitePage.locator('[data-testid="order-total"]')).toHaveText('RM 4.50');
  await sitePage.getByRole('button', { name: 'Pay now' }).click();
  await expect(sitePage.getByRole('heading', { name: 'Collection QR' })).toBeVisible();
  await expect(sitePage.locator('[data-testid="order-code"]')).toHaveText(ORDER_CODE_PATTERN);

  expect(appErrors.failedResponses).toEqual([]);
  expect(appErrors.outsideBaseRequests).toEqual([]);
  expect(siteErrors.failedResponses).toEqual([]);
  expect(siteErrors.outsideBaseRequests).toEqual([]);
  expect(appErrors.pageErrors).toEqual([]);
  expect(siteErrors.pageErrors).toEqual([]);
});
