import { test, expect } from '@playwright/test';

const APP_ORIGIN = 'http://127.0.0.1:4173';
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

async function waitForBrowse(page) {
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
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

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
});

test('exposes an installable, local-only web app manifest with app icons', async ({
  page,
  request,
}) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/app/');

  const manifestHref = await page
    .locator('link[rel="manifest"]')
    .evaluate((link) => link.href);
  expect(manifestHref).toBe(`${APP_ORIGIN}/app/manifest.webmanifest`);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1B4D2B');

  const appleTouchHref = await page
    .locator('link[rel="apple-touch-icon"]')
    .evaluate((link) => link.href);
  expect(appleTouchHref).toBe(`${APP_ORIGIN}/app/icons/apple-touch-icon.png`);
  expect(await getImageDimensions(page, appleTouchHref)).toEqual({ width: 180, height: 180 });

  const response = await request.get('/app/manifest.webmanifest');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/manifest+json');
  const manifest = await response.json();
  const manifestUrl = response.url();

  expect(manifest.name).toBe('LastBite Prototype');
  expect(manifest.short_name).toBe('LastBite');
  expect(manifest.description).toContain('Student prototype');
  expect(new URL(manifest.start_url, manifestUrl).pathname).toBe('/app/');
  expect(new URL(manifest.scope, manifestUrl).pathname).toBe('/app/');
  expect(new URL(manifest.id, manifestUrl).pathname).toBe('/app/');
  expect(manifest.display).toBe('standalone');
  expect(manifest.theme_color).toBe('#1B4D2B');
  expect(manifest.background_color).toBe('#FBF1DA');
  expect(Array.isArray(manifest.icons)).toBe(true);

  const iconSizes = manifest.icons.map((icon) => icon.sizes);
  expect(iconSizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);

  for (const icon of manifest.icons) {
    const iconPath = new URL(icon.src, manifestUrl).pathname;
    expect(iconPath).toMatch(/^\/app\/icons\//);
    expect(icon.type).toBe('image/png');
    const iconResponse = await request.get(iconPath);
    expect(iconResponse.status(), iconPath).toBe(200);
    expect(iconResponse.headers()['content-type']).toContain('image/png');
    const [width, height] = icon.sizes.split('x').map(Number);
    expect(await getImageDimensions(page, `${APP_ORIGIN}${iconPath}`)).toEqual({
      width,
      height,
    });
  }

  expect(pageErrors).toEqual([]);
});

test('registers an app-scoped service worker and precaches the app shell and customer assets', async ({
  page,
}) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/app/');
  await waitForBrowse(page);

  const serviceWorker = await waitForActiveServiceWorker(page);
  expect(serviceWorker).toEqual({
    scope: `${APP_ORIGIN}/app/`,
    scriptURL: `${APP_ORIGIN}/app/sw.js`,
    state: 'activated',
  });

  const cache = await readAppCache(page);
  expect(cache, 'an app cache should be created').not.toBeNull();
  expect(cache.name).toMatch(/^lastbite-app-/);

  const requiredAssets = [
    '/app/index.html',
    '/app/manifest.webmanifest',
    '/app/icons/icon-192.png',
    '/app/icons/icon-512.png',
    '/app/icons/icon-maskable-512.png',
    '/app/icons/apple-touch-icon.png',
    '/css/fonts.css',
    '/css/tokens.css',
    '/css/app.css',
    '/fonts/anton-latin-400-normal.woff2',
    '/fonts/poppins-latin-400-normal.woff2',
    '/fonts/poppins-latin-500-normal.woff2',
    '/fonts/poppins-latin-600-normal.woff2',
    '/fonts/poppins-latin-700-normal.woff2',
    '/js/app/app.js',
    '/js/app/store.js',
    '/js/app/screens.js',
    '/js/app/format.js',
    '/js/listing-media.js',
    '/vendor/qrcode.min.js',
    '/data/businesses.json',
    '/data/listings.json',
    ...LISTING_IMAGES.map((file) => `/images/listings/${file}`),
  ];

  for (const asset of requiredAssets) {
    expect(cache.urls, `cache should include ${asset}`).toContain(asset);
  }
  expect(cache.urls.every((url) => url.startsWith('/'))).toBe(true);

  await page.reload();
  await waitForBrowse(page);
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  expect(pageErrors).toEqual([]);
});

test('completes the customer order flow offline after the first online setup', async ({
  page,
  context,
}) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/app/');
  await waitForBrowse(page);
  await waitForActiveServiceWorker(page);
  await expect
    .poll(async () => (await readAppCache(page))?.urls.length ?? 0, { timeout: 10000 })
    .toBeGreaterThanOrEqual(34);

  await context.setOffline(true);

  await page.goto('/app/');
  await waitForBrowse(page);
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await expect(page.locator('#listing-list [data-action="open-item"]')).toHaveCount(11);
  const firstImage = page.locator('#listing-list img').first();
  await expect
    .poll(() => firstImage.evaluate((image) => image.complete && image.naturalWidth > 0))
    .toBe(true);

  await page.goto('/app/?listing=l3');
  await expect(page.getByRole('heading', { name: 'Chicken pesto sandwich' })).toBeVisible();
  await expect(page.getByText('Kedai Kopi Senja')).toBeVisible();
  await expect(page.getByText('Original RM 13.00')).toBeVisible();
  await expect(page.getByText('Now RM 6.00')).toBeVisible();
  const itemPhoto = page.locator('.item-photo');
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

  expect(pageErrors).toEqual([]);
  await context.setOffline(false);
});
