import { test, expect } from '@playwright/test';

const CARD_SELECTOR = '#listing-list [data-action="open-item"]';
const ORDER_CODE_PATTERN = /^LB-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const LOAD_ERROR =
  "We couldn't load the LastBite prototype data. Run the site through the local development server and refresh.";

async function waitForBrowse(page) {
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
}

async function openAppAndWaitForBrowse(page) {
  await page.goto('/app/');
  await waitForBrowse(page);
}

async function openFirstOrder(page) {
  await page.locator(CARD_SELECTOR).filter({ hasText: 'Assorted bread box' }).click();
  await expect(page.getByRole('heading', { name: 'Assorted bread box' })).toBeVisible();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Pay' })).toBeVisible();
  await page.getByRole('button', { name: 'Pay now' }).click();
  await expect(page.getByRole('heading', { name: 'Collection QR' })).toBeVisible();
}

async function expectFallbackQrState(page) {
  await expect(page.getByRole('heading', { name: 'Collection QR' })).toBeVisible();
  await expect(page.locator('[data-testid="order-code"]')).toHaveText(ORDER_CODE_PATTERN);
  await expect(page.getByText('Collect before 8:00 PM')).toBeVisible();
  await expect(page.getByText('Less waste. More meals. Happier communities.')).toBeVisible();
  await expect(page.getByText('QR code could not be generated.')).toBeVisible();
  await expect(page.locator('#qr-canvas')).toHaveCount(0);
}

function expectPartsInOrder(text, parts) {
  let cursor = -1;
  for (const part of parts) {
    const index = text.indexOf(part, cursor + 1);
    expect(index, `Expected "${part}" after index ${cursor} in "${text}"`).toBeGreaterThan(cursor);
    cursor = index;
  }
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
});

test('shows the splash, then browse with the supplied seed listings', async ({ page }) => {
  await page.addInitScript(() => {
    const originalSetTimeout = window.setTimeout;
    window.setTimeout = function (callback, delay, ...args) {
      if (delay === 1200) {
        window.__finishSplash = () => callback(...args);
        return 0;
      }
      return originalSetTimeout(callback, delay, ...args);
    };
  });
  await page.goto('/app/');

  await expect(page.locator('.app-bar').getByText('LastBite', { exact: true })).toBeVisible();
  await expect(page.getByText('Good Food. Less Waste.')).toBeVisible();
  await expect(page.locator('.prototype-badge')).toBeVisible();
  await expect(page.locator('.prototype-badge')).toHaveText('Prototype');
  await expect(page.locator('#role-switch')).toBeHidden();

  await page.evaluate(() => window.__finishSplash());
  await waitForBrowse(page);

  await expect(page.getByText('Near MSU Shah Alam')).toBeVisible();
  await expect(page.locator(CARD_SELECTOR)).toHaveCount(11);
  await expect(page.locator('#role-switch')).toBeVisible();
  await expect(page.locator('#role-switch').getByRole('button')).toHaveCount(2);
  await expect(page.locator('#role-switch').getByRole('button', { name: 'Customer' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  const firstCard = page.locator(CARD_SELECTOR).first();
  await expect(firstCard).toHaveJSProperty('tagName', 'BUTTON');
  const firstCardText = (await firstCard.innerText()).replace(/\s+/g, ' ').trim();
  expectPartsInOrder(firstCardText, [
    'Assorted bread box',
    'Roti Rimba Bakery',
    '350 m',
    'Original RM 12.00',
    'Now RM 5.00',
    'Collect before 8:00 PM',
  ]);
});

test('opens a valid listing deep link directly on item details', async ({ page }) => {
  await page.goto('/app/?listing=l3');

  await expect(page.getByRole('heading', { name: 'Chicken pesto sandwich' })).toBeVisible();
  await expect(page.getByText('Kedai Kopi Senja')).toBeVisible();
  await expect(page.getByText('600 m')).toBeVisible();
  await expect(page.getByText('Original RM 13.00')).toBeVisible();
  await expect(page.getByText('Now RM 6.00')).toBeVisible();
  await expect(page.getByText('Collect before 9:00 PM')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Place order' })).toBeVisible();
  await expect(page.locator('#role-switch')).toBeVisible();
  await expect(page.locator('#role-switch').getByRole('button', { name: 'Customer' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('heading', { name: 'LastBite' })).toHaveCount(0);
});

test('shows an announced unavailable state for an unknown listing link', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/app/?listing=missing');
  await waitForBrowse(page);

  const alerts = page.getByRole('alert');
  await expect(alerts).toHaveCount(1);
  await expect(alerts).toContainText('That listing is no longer available.');
  await expect(page.locator(CARD_SELECTOR)).toHaveCount(11);
  await expect(page.locator('#role-switch').getByRole('button', { name: 'Customer' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('heading')).toHaveCount(1);
  expect(pageErrors).toEqual([]);
});

test('completes an order through item details, pay and QR', async ({ page }) => {
  await openAppAndWaitForBrowse(page);
  await page.locator(CARD_SELECTOR).filter({ hasText: 'Assorted bread box' }).click();

  await expect(page.getByRole('heading', { name: 'Assorted bread box' })).toBeVisible();
  await expect(page.getByText('Roti Rimba Bakery')).toBeVisible();
  await expect(page.getByText('Original RM 12.00')).toBeVisible();
  await expect(page.getByText('Now RM 5.00')).toBeVisible();
  await expect(page.getByText('Collect before 8:00 PM')).toBeVisible();
  await page.getByRole('button', { name: 'Place order' }).click();

  await expect(page.getByRole('heading', { name: 'Pay' })).toBeVisible();
  for (const [label, value] of [
    ['Item', 'Assorted bread box'],
    ['Business', 'Roti Rimba Bakery'],
    ['Original price', 'RM 12.00'],
    ['Discounted price', 'RM 5.00'],
  ]) {
    await expect(
      page.locator('.summary-row').filter({ has: page.locator('dt', { hasText: label }) }),
    ).toContainText(value);
  }
  await expect(page.locator('[data-testid="order-total"]')).toHaveText('RM 5.00');
  await expect(page.locator('#screen-root input, #screen-root select')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Pay now' })).toBeVisible();

  await page.getByRole('button', { name: 'Pay now' }).click();

  await expect(page.getByRole('heading', { name: 'Collection QR' })).toBeVisible();
  const orderCode = page.locator('[data-testid="order-code"]');
  await expect(orderCode).toHaveText(ORDER_CODE_PATTERN);
  await expect(page.getByText('Collect before 8:00 PM')).toBeVisible();
  await expect(page.getByText('Less waste. More meals. Happier communities.')).toBeVisible();
  const canvas = page.locator('#qr-canvas');
  await expect(canvas).toBeVisible();
  await expect.poll(() => canvas.evaluate((element) => element.width)).toBe(200);
  await expect
    .poll(() => canvas.evaluate((element) => element.toDataURL().length))
    .toBeGreaterThan(1000);

  const storedOrderCode = await orderCode.innerText();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('lastbite:v1')));
  expect(stored.orders).toHaveLength(1);
  expect(stored.orders[0].totalSen).toBe(500);
  expect(stored.orders[0].orderCode).toBe(storedOrderCode);
});

test('formats a second item correctly', async ({ page }) => {
  await openAppAndWaitForBrowse(page);
  await page.locator(CARD_SELECTOR).filter({ hasText: 'Chicken pesto sandwich' }).click();

  await expect(page.getByRole('heading', { name: 'Chicken pesto sandwich' })).toBeVisible();
  await expect(page.getByText('Kedai Kopi Senja')).toBeVisible();
  await expect(page.getByText('600 m')).toBeVisible();
  await expect(page.getByText('Original RM 13.00')).toBeVisible();
  await expect(page.getByText('Now RM 6.00')).toBeVisible();
  await expect(page.getByText('Collect before 9:00 PM')).toBeVisible();

  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.locator('[data-testid="order-total"]')).toHaveText('RM 6.00');
});

test('returns from details and pay using the back controls', async ({ page }) => {
  await openAppAndWaitForBrowse(page);
  await page.locator(CARD_SELECTOR).first().click();
  await expect(page.getByRole('heading', { name: 'Assorted bread box' })).toBeVisible();

  await page.locator('#screen-root [data-action="show-browse"]').click();
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();

  await page.locator(CARD_SELECTOR).first().click();
  await expect(page.getByRole('heading', { name: 'Assorted bread box' })).toBeVisible();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Pay' })).toBeVisible();

  await page.locator('#screen-root [data-action="back-to-item"]').click();
  await expect(page.getByRole('heading', { name: 'Assorted bread box' })).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem('lastbite:v1'));
  expect(stored).toBeNull();
});

test('shows a fallback when the QR library is unavailable', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.route('**/vendor/qrcode.min.js', (route) => route.abort());

  await openAppAndWaitForBrowse(page);
  await openFirstOrder(page);
  await expectFallbackQrState(page);
  expect(pageErrors).toEqual([]);
});

test('shows a fallback when QR drawing throws synchronously', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.route('**/vendor/qrcode.min.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'window.QRCode = { toCanvas() { throw new Error("qr failed"); } };',
    }),
  );

  await openAppAndWaitForBrowse(page);
  await openFirstOrder(page);
  await expectFallbackQrState(page);
  expect(pageErrors).toEqual([]);
});

test('shows a fallback when the QR callback reports an error', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.route('**/vendor/qrcode.min.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'window.QRCode = { toCanvas(canvas, text, options, callback) { callback(new Error("qr failed")); } };',
    }),
  );

  await openAppAndWaitForBrowse(page);
  await openFirstOrder(page);
  await expectFallbackQrState(page);
  expect(pageErrors).toEqual([]);
});

test('shows a fallback when the QR call returns a rejected promise', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.route('**/vendor/qrcode.min.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'window.QRCode = { toCanvas() { return Promise.reject(new Error("qr failed")); } };',
    }),
  );

  await openAppAndWaitForBrowse(page);
  await openFirstOrder(page);
  await expectFallbackQrState(page);
  expect(pageErrors).toEqual([]);
});

test('shows a readable message when seed data cannot load', async ({ browser, page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.route('**/data/listings.json', (route) => route.abort());
  await page.goto('/app/');
  await expect(page.getByRole('alert')).toContainText(LOAD_ERROR);
  await expect(page.locator('#role-switch')).toBeHidden();
  expect(pageErrors).toEqual([]);

  const businessesPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const businessesErrors = [];
  businessesPage.on('pageerror', (error) => businessesErrors.push(error.message));
  try {
    await businessesPage.route('**/data/businesses.json', (route) => route.abort());
    await businessesPage.goto('/app/');
    await expect(businessesPage.getByRole('alert')).toContainText(LOAD_ERROR);
    await expect(businessesPage.locator('#role-switch')).toBeHidden();
    expect(businessesErrors).toEqual([]);
  } finally {
    await businessesPage.close();
  }

  const deepLinkPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const deepLinkErrors = [];
  deepLinkPage.on('pageerror', (error) => deepLinkErrors.push(error.message));
  try {
    await deepLinkPage.route('**/data/listings.json', (route) => route.abort());
    await deepLinkPage.goto('/app/?listing=l1');
    await expect(deepLinkPage.getByRole('alert')).toContainText(LOAD_ERROR);
    await expect(deepLinkPage.getByText('That listing is no longer available.')).toHaveCount(0);
    await expect(deepLinkPage.locator('#role-switch')).toBeHidden();
    expect(deepLinkErrors).toEqual([]);
  } finally {
    await deepLinkPage.close();
  }
});

test('uses the 390 x 844 phone frame on desktop and fits mobile', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openAppAndWaitForBrowse(page);

  const desktopBox = await page.locator('#app').boundingBox();
  expect(desktopBox).not.toBeNull();
  expect(desktopBox.width).toBe(390);
  expect(desktopBox.height).toBe(844);

  await page.setViewportSize({ width: 390, height: 844 });
  await openAppAndWaitForBrowse(page);

  const mobileWidth = await page.locator('#app').evaluate((element) => element.getBoundingClientRect().width);
  expect(mobileWidth).toBe(390);
  const fits = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(fits).toBe(true);
});

test('moves focus to the new screen heading and resets scroll', async ({ page }) => {
  await openAppAndWaitForBrowse(page);
  await page.locator(CARD_SELECTOR).first().click();

  await expect(page.getByRole('heading', { name: 'Assorted bread box' })).toBeFocused();

  await page.locator('#screen-root [data-action="show-browse"]').click();
  await waitForBrowse(page);
  const scrolled = await page.locator('#screen-root').evaluate((element) => {
    element.scrollTop = element.scrollHeight;
    return element.scrollTop;
  });
  expect(scrolled).toBeGreaterThan(0);

  await page.locator(CARD_SELECTOR).last().click();
  await expect(page.locator('#screen-root')).toBeVisible();
  await expect.poll(() => page.locator('#screen-root').evaluate((element) => element.scrollTop)).toBe(0);
});
