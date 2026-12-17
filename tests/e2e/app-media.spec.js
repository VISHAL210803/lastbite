import { test, expect } from '@playwright/test';

const CARD_SELECTOR = '#listing-list [data-action="open-item"]';

async function openAppAndWaitForBrowse(page) {
  await page.goto('/app/');
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
}

async function publishFreshCroissantBox(page) {
  await openAppAndWaitForBrowse(page);
  await page.locator('#role-switch').getByRole('button', { name: 'Business' }).click();
  await expect(page.getByRole('heading', { name: 'List surplus food' })).toBeVisible();
  await page.getByLabel('Business', { exact: true }).selectOption({ label: 'Kedai Kopi Senja' });
  await page.getByLabel('Item name', { exact: true }).fill('Fresh croissant box');
  await page.getByLabel('Original price (RM)', { exact: true }).fill('10.00');
  await page.getByLabel('Selling price (RM)', { exact: true }).fill('6.00');
  await page.getByLabel('Expiry time', { exact: true }).fill('19:30');
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
}

async function expectLoadedImage(locator) {
  await expect(locator).toBeVisible();
  await expect
    .poll(() => locator.evaluate((image) => image.complete && image.naturalWidth > 0))
    .toBe(true);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
});

test('renders a local photo with descriptive alt text on every browse card', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await openAppAndWaitForBrowse(page);
  const cards = page.locator(CARD_SELECTOR);
  await expect(cards).toHaveCount(11);
  await expect(page.locator('#listing-list img')).toHaveCount(11);

  const firstCard = cards.first();
  const firstImage = firstCard.locator('img');
  await expect(firstImage).toHaveAttribute('src', '/images/listings/assorted-bread-box.jpg');
  await expect(firstImage).toHaveAttribute('alt', 'Assorted bread box from Roti Rimba Bakery');
  await expect(firstImage).toHaveAttribute('width', '640');
  await expect(firstImage).toHaveAttribute('height', '400');
  await expectLoadedImage(firstImage);

  const imageBox = await firstImage.boundingBox();
  expect(imageBox).not.toBeNull();
  expect(imageBox.width).toBeGreaterThan(250);
  expect(Math.abs(imageBox.width / imageBox.height - 1.6)).toBeLessThan(0.03);

  const sources = await page
    .locator('#listing-list img')
    .evaluateAll((images) => images.map((image) => image.getAttribute('src') || ''));
  expect(sources.every((src) => src.startsWith('/images/listings/'))).toBe(true);
  const alts = await page
    .locator('#listing-list img')
    .evaluateAll((images) => images.map((image) => image.getAttribute('alt') || ''));
  expect(alts.every((alt) => alt.length > 0)).toBe(true);

  const fits = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(fits).toBe(true);
  expect(pageErrors).toEqual([]);
});

test('shows photos on item details, pay and collection QR for a seed listing', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/app/?listing=l3');
  await expect(page.getByRole('heading', { name: 'Chicken pesto sandwich' })).toBeVisible();

  const itemPhoto = page.locator('.item-photo');
  await expect(itemPhoto).toHaveAttribute('src', '/images/listings/chicken-pesto-sandwich.jpg');
  await expect(itemPhoto).toHaveAttribute('alt', 'Chicken pesto sandwich from Kedai Kopi Senja');
  await expect(itemPhoto).toHaveAttribute('width', '640');
  await expect(itemPhoto).toHaveAttribute('height', '400');
  await expectLoadedImage(itemPhoto);
  const itemBox = await itemPhoto.boundingBox();
  expect(itemBox).not.toBeNull();
  expect(itemBox.width).toBeGreaterThan(250);

  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Pay' })).toBeVisible();
  const payThumb = page.locator('.pay-thumb');
  await expect(payThumb).toHaveAttribute('src', '/images/listings/chicken-pesto-sandwich.jpg');
  await expect(payThumb).toHaveAttribute('alt', 'Chicken pesto sandwich from Kedai Kopi Senja');
  await expectLoadedImage(payThumb);
  const payBox = await payThumb.boundingBox();
  expect(payBox).not.toBeNull();
  expect(payBox.width).toBeLessThanOrEqual(120);
  await expect(page.locator('[data-testid="order-total"]')).toHaveText('RM 6.00');

  await page.getByRole('button', { name: 'Pay now' }).click();
  await expect(page.getByRole('heading', { name: 'Collection QR' })).toBeVisible();
  const qrThumb = page.locator('.qr-thumb');
  await expect(qrThumb).toHaveAttribute('src', '/images/listings/chicken-pesto-sandwich.jpg');
  await expect(qrThumb).toHaveAttribute('alt', 'Chicken pesto sandwich from Kedai Kopi Senja');
  await expectLoadedImage(qrThumb);
  const qrBox = await qrThumb.boundingBox();
  expect(qrBox).not.toBeNull();
  expect(qrBox.width).toBeLessThanOrEqual(120);
  await expect(page.locator('#qr-canvas')).toBeVisible();
  await expect(page.locator('[data-testid="order-code"]')).toHaveText(
    /^LB-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/,
  );
  await expect(page.getByText('Less waste. More meals. Happier communities.')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('shows mapped photos for newly published listings across customer screens', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await publishFreshCroissantBox(page);

  const firstCard = page.locator(CARD_SELECTOR).first();
  await expect(firstCard.locator('img')).toHaveAttribute('src', '/images/listings/pastry-box.jpg');
  await expect(firstCard.locator('img')).toHaveAttribute(
    'alt',
    'Fresh croissant box from Kedai Kopi Senja',
  );
  await expectLoadedImage(firstCard.locator('img'));

  await firstCard.click();
  await expect(page.getByRole('heading', { name: 'Fresh croissant box' })).toBeVisible();
  await expect(page.locator('.item-photo')).toHaveAttribute(
    'src',
    '/images/listings/pastry-box.jpg',
  );
  await expect(page.locator('.item-photo')).toHaveAttribute(
    'alt',
    'Fresh croissant box from Kedai Kopi Senja',
  );
  await expectLoadedImage(page.locator('.item-photo'));

  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Pay' })).toBeVisible();
  await expect(page.locator('.pay-thumb')).toHaveAttribute(
    'src',
    '/images/listings/pastry-box.jpg',
  );
  await expect(page.locator('.pay-thumb')).toHaveAttribute(
    'alt',
    'Fresh croissant box from Kedai Kopi Senja',
  );
  await expectLoadedImage(page.locator('.pay-thumb'));
  await expect(page.locator('[data-testid="order-total"]')).toHaveText('RM 6.00');

  await page.getByRole('button', { name: 'Pay now' }).click();
  await expect(page.getByRole('heading', { name: 'Collection QR' })).toBeVisible();
  await expect(page.locator('.qr-thumb')).toHaveAttribute('src', '/images/listings/pastry-box.jpg');
  await expect(page.locator('.qr-thumb')).toHaveAttribute(
    'alt',
    'Fresh croissant box from Kedai Kopi Senja',
  );
  await expectLoadedImage(page.locator('.qr-thumb'));
  await expect(page.locator('#qr-canvas')).toBeVisible();
  await expect(page.getByText('Collect before 7:30 PM')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('falls back to a local image when a listing photo fails to load', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.route('**/images/listings/slice-of-cake.jpg', (route) => route.abort());

  await openAppAndWaitForBrowse(page);
  const cardImage = page
    .locator(`${CARD_SELECTOR}[data-id="l4"] img`);
  await expect(cardImage).toHaveCount(1);
  await expect
    .poll(() => cardImage.getAttribute('src'))
    .toBe('/images/listings/assorted-bread-box.jpg');
  await expect(cardImage).toHaveAttribute('alt', 'Slice of cake from Kedai Kopi Senja');
  await expectLoadedImage(cardImage);

  await page.locator(`${CARD_SELECTOR}[data-id="l4"]`).click();
  await expect(page.getByRole('heading', { name: 'Slice of cake' })).toBeVisible();
  const itemPhoto = page.locator('.item-photo');
  await expect
    .poll(() => itemPhoto.getAttribute('src'))
    .toBe('/images/listings/assorted-bread-box.jpg');
  await expect(itemPhoto).toHaveAttribute('alt', 'Slice of cake from Kedai Kopi Senja');
  await expectLoadedImage(itemPhoto);
  expect(pageErrors).toEqual([]);
});
