import { test, expect } from '@playwright/test';

const ORDER_CODE_PATTERN = /^LB-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

async function waitForMarketplace(page) {
  await expect(page.locator('#marketplace-preview')).toHaveAttribute('data-state', 'ready');
}

async function expectActiveElementVisible(page) {
  const active = await page.evaluate(() => {
    const element = document.activeElement;
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      tag: element.tagName,
      hidden: element.hidden,
      display: style.display,
      visibility: style.visibility,
      width: rect.width,
      height: rect.height,
    };
  });
  expect(active, 'an element should have focus').not.toBeNull();
  expect(active.hidden).toBe(false);
  expect(active.display).not.toBe('none');
  expect(active.visibility).not.toBe('hidden');
  expect(active.width).toBeGreaterThan(0);
  expect(active.height).toBeGreaterThan(0);
}

test('completes a website listing through item, pay and collection QR', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto('/');
  await waitForMarketplace(page);
  await page
    .locator('#marketplace-list [data-testid="listing-card"][data-listing-id="l3"]')
    .click();

  await expect(page).toHaveURL(/\/app\/index\.html\?listing=l3$/);
  await expect(page.getByRole('heading', { name: 'Chicken pesto sandwich' })).toBeVisible();
  await expect(page.getByText('Kedai Kopi Senja')).toBeVisible();
  await expect(page.getByText('600 m')).toBeVisible();
  await expect(page.getByText('Original RM 13.00')).toBeVisible();
  await expect(page.getByText('Now RM 6.00')).toBeVisible();
  await expect(page.getByText('Collect before 9:00 PM')).toBeVisible();

  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Pay' })).toBeVisible();
  await expect(page.locator('[data-testid="order-total"]')).toHaveText('RM 6.00');

  await page.getByRole('button', { name: 'Pay now' }).click();
  await expect(page.getByRole('heading', { name: 'Collection QR' })).toBeVisible();
  await expect(page.locator('[data-testid="order-code"]')).toHaveText(ORDER_CODE_PATTERN);
  await expect(page.getByText('Collect before 9:00 PM')).toBeVisible();
  await expect(page.getByText('Less waste. More meals. Happier communities.')).toBeVisible();
  const canvas = page.locator('#qr-canvas');
  await expect(canvas).toBeVisible();
  await expect
    .poll(() => canvas.evaluate((element) => element.toDataURL().length))
    .toBeGreaterThan(1000);

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('lastbite:v1')));
  expect(stored.orders).toHaveLength(1);
  expect(stored.orders[0].listingId).toBe('l3');
  expect(stored.orders[0].totalSen).toBe(600);
  expect(pageErrors).toEqual([]);
});

test('completes the customer journey using only the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/app/');
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeFocused();
  await expectActiveElementVisible(page);

  await page.keyboard.press('Tab');
  const firstCard = page.locator('#listing-list [data-action="open-item"]').first();
  await expect(firstCard).toBeFocused();
  await expectActiveElementVisible(page);

  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Assorted bread box' })).toBeFocused();
  await expectActiveElementVisible(page);

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Place order' })).toBeFocused();
  await expectActiveElementVisible(page);

  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Pay' })).toBeFocused();
  await expectActiveElementVisible(page);

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Pay now' })).toBeFocused();
  await expectActiveElementVisible(page);

  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Collection QR' })).toBeFocused();
  await expect(page.locator('#qr-canvas')).toBeVisible();
  await expectActiveElementVisible(page);
});

test('keeps all runtime requests on the local origin', async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  const remoteRequests = [];
  const failedResponses = [];
  const pageErrors = [];
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith('http:') && !url.startsWith('https:')) return;
    if (new URL(url).origin !== origin) remoteRequests.push(url);
  });
  page.on('response', (response) => {
    const url = response.url();
    if (!url.startsWith('http:') && !url.startsWith('https:')) return;
    if (new URL(url).origin !== origin) return;
    if (response.status() >= 400) {
      failedResponses.push({ url, status: response.status() });
    }
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  const meaningfulFailures = () =>
    failedResponses.filter(
      (failure) => !(failure.status === 404 && new URL(failure.url).pathname === '/favicon.ico'),
    );

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${origin}/`);
  await waitForMarketplace(page);
  await page.evaluate(async () => {
    const step = Math.max(300, window.innerHeight * 0.8);
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo({ top: y, left: 0, behavior: 'instant' });
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  });
  await page.waitForFunction(
    () => [...document.images].every((image) => image.complete && image.naturalWidth > 0),
    null,
    { timeout: 15000 },
  );

  const siteImages = await page
    .locator('img')
    .evaluateAll((images) => images.map((image) => image.currentSrc));
  expect(siteImages.length).toBeGreaterThan(0);
  expect(siteImages.every((src) => src.startsWith(`${origin}/images/`))).toBe(true);
  expect(siteImages.some((src) => src.includes('/images/editorial/'))).toBe(true);
  expect(siteImages.some((src) => src.includes('/images/listings/'))).toBe(true);

  await page.goto(`${origin}/app/`);
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await page.locator('#listing-list [data-action="open-item"]').first().click();
  await expect(page.getByRole('heading', { name: 'Assorted bread box' })).toBeVisible();
  await page.getByRole('button', { name: 'Place order' }).click();
  await page.getByRole('button', { name: 'Pay now' }).click();
  await expect(page.getByRole('heading', { name: 'Collection QR' })).toBeVisible();
  await page.waitForFunction(
    () => [...document.images].every((image) => image.complete && image.naturalWidth > 0),
    null,
    { timeout: 15000 },
  );

  const appImages = await page
    .locator('img')
    .evaluateAll((images) => images.map((image) => image.currentSrc));
  expect(appImages.length).toBeGreaterThan(0);
  expect(appImages.every((src) => src.startsWith(`${origin}/images/listings/`))).toBe(true);
  expect(remoteRequests).toEqual([]);
  expect(meaningfulFailures()).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('publishes a listing, updates the live website and orders the custom item', async ({
  context,
}) => {
  const appPage = await context.newPage();
  const sitePage = await context.newPage();
  await appPage.setViewportSize({ width: 390, height: 844 });
  await sitePage.setViewportSize({ width: 390, height: 844 });
  const pageErrors = [];
  appPage.on('pageerror', (error) => pageErrors.push(error.message));
  sitePage.on('pageerror', (error) => pageErrors.push(error.message));

  await appPage.goto('/app/');
  await sitePage.goto('/');
  await expect(appPage.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await waitForMarketplace(sitePage);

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

  const siteCards = sitePage.locator('#marketplace-list [data-testid="listing-card"]');
  await expect(siteCards).toHaveCount(12);
  await expect(sitePage.locator('#marketplace-status')).toHaveText('Showing 12 listings');
  const firstCardText = (await siteCards.first().innerText()).replace(/\s+/g, ' ').trim();
  for (const part of [
    'Last-bite pastry box',
    'Roti Rimba Bakery',
    '350 m',
    'Original RM 9.00',
    'Now RM 4.50',
    'Collect before 7:00 PM',
  ]) {
    expect(firstCardText).toContain(part);
  }
  const heroCard = sitePage.locator('[data-testid="hero-listing-card"]');
  const heroText = (await heroCard.innerText()).replace(/\s+/g, ' ').trim();
  expect(heroText).toContain('Last-bite pastry box');
  expect(heroText).toContain('Now RM 4.50');
  expect(await siteCards.first().getAttribute('href')).toContain('?listing=custom-');
  expect(await heroCard.getAttribute('href')).toContain('?listing=custom-');

  await siteCards.first().click();
  await expect(sitePage).toHaveURL(/\/app\/index\.html\?listing=custom-/);
  await expect(sitePage.getByRole('heading', { name: 'Last-bite pastry box' })).toBeVisible();
  await expect(sitePage.getByText('Roti Rimba Bakery')).toBeVisible();
  await expect(sitePage.getByText('Original RM 9.00')).toBeVisible();
  await expect(sitePage.getByText('Now RM 4.50')).toBeVisible();
  await expect(sitePage.getByText('Collect before 7:00 PM')).toBeVisible();

  await sitePage.getByRole('button', { name: 'Place order' }).click();
  await expect(sitePage.locator('[data-testid="order-total"]')).toHaveText('RM 4.50');
  await sitePage.getByRole('button', { name: 'Pay now' }).click();
  await expect(sitePage.getByRole('heading', { name: 'Collection QR' })).toBeVisible();
  await expect(sitePage.locator('[data-testid="order-code"]')).toHaveText(ORDER_CODE_PATTERN);
  await expect(sitePage.locator('#qr-canvas')).toBeVisible();
  expect(pageErrors).toEqual([]);
});
