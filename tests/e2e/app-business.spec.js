import { test, expect } from '@playwright/test';

const CARD_SELECTOR = '#listing-list [data-action="open-item"]';

async function openAppAndWaitForBrowse(page) {
  await page.goto('/app/');
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
}

async function openBusiness(page) {
  await openAppAndWaitForBrowse(page);
  await page.locator('#role-switch').getByRole('button', { name: 'Business' }).click();
  await expect(page.getByRole('heading', { name: 'List surplus food' })).toBeVisible();
}

function businessField(page, label) {
  return page.getByLabel(label, { exact: true });
}

async function fillListingForm(page, values) {
  if (values.business !== undefined) {
    await businessField(page, 'Business').selectOption({ label: values.business });
  }
  if (values.itemName !== undefined) {
    await businessField(page, 'Item name').fill(values.itemName);
  }
  if (values.originalPrice !== undefined) {
    await businessField(page, 'Original price (RM)').fill(values.originalPrice);
  }
  if (values.price !== undefined) {
    await businessField(page, 'Selling price (RM)').fill(values.price);
  }
  if (values.collectBefore !== undefined) {
    await businessField(page, 'Expiry time').fill(values.collectBefore);
  }
}

async function publishFreshCroissantBox(page) {
  await openBusiness(page);
  await fillListingForm(page, {
    business: 'Kedai Kopi Senja',
    itemName: 'Fresh croissant box',
    originalPrice: '10.00',
    price: '6.00',
    collectBefore: '19:30',
  });
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
}

function expectPartsInOrder(text, parts) {
  let cursor = -1;
  for (const part of parts) {
    const index = text.indexOf(part, cursor + 1);
    expect(index, `Expected "${part}" after index ${cursor} in "${text}"`).toBeGreaterThan(cursor);
    cursor = index;
  }
}

async function customListingsCount(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('lastbite:v1');
    if (!raw) return 0;
    return JSON.parse(raw).customListings.length;
  });
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
});

test('switches between Customer and Business without extra screens', async ({ page }) => {
  await openAppAndWaitForBrowse(page);
  const roleSwitch = page.locator('#role-switch');
  await expect(roleSwitch.getByRole('button')).toHaveCount(2);

  await roleSwitch.getByRole('button', { name: 'Business' }).click();
  await expect(page.getByRole('heading', { name: 'List surplus food' })).toBeVisible();
  await expect(roleSwitch.getByRole('button', { name: 'Business' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(roleSwitch.getByRole('button', { name: 'Customer' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(roleSwitch.getByRole('button')).toHaveCount(2);

  await roleSwitch.getByRole('button', { name: 'Customer' }).click();
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expect(page.getByRole('heading')).toHaveCount(1);
  await expect(page.locator('#listing-form')).toHaveCount(0);
  await expect(page.locator(CARD_SELECTOR)).toHaveCount(11);
  await expect(roleSwitch.getByRole('button')).toHaveCount(2);
  await expect(roleSwitch.getByRole('button', { name: 'Customer' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await roleSwitch.getByRole('button', { name: 'Customer' }).click();
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expect(page.locator(CARD_SELECTOR)).toHaveCount(11);
});

test('validates the business form and preserves entered values', async ({ page }) => {
  await openBusiness(page);

  await page.getByRole('button', { name: 'Publish' }).click();

  const errors = page.locator('.field-error');
  await expect(errors).toHaveCount(5);
  await expect(errors).toHaveText([
    'Choose a business.',
    'Enter an item name.',
    'Enter an original price.',
    'Enter a selling price.',
    'Choose an expiry time.',
  ]);
  await expect(businessField(page, 'Business')).toBeFocused();
  await expect(businessField(page, 'Business')).toHaveAttribute('aria-invalid', 'true');
  expect(await customListingsCount(page)).toBe(0);
  await expect(page.getByRole('heading', { name: 'List surplus food' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Browse' })).toHaveCount(0);

  await fillListingForm(page, {
    business: 'Roti Rimba Bakery',
    itemName: 'Test box',
    originalPrice: '4.00',
    price: '5.00',
    collectBefore: '19:00',
  });
  await page.getByRole('button', { name: 'Publish' }).click();

  await expect(page.locator('.field-error')).toHaveCount(1);
  await expect(page.locator('.field-error')).toHaveText(
    'Selling price cannot be more than the original price.',
  );
  await expect(businessField(page, 'Selling price (RM)')).toBeFocused();
  await expect(businessField(page, 'Business')).toHaveValue('1');
  await expect(businessField(page, 'Item name')).toHaveValue('Test box');
  await expect(businessField(page, 'Original price (RM)')).toHaveValue('4.00');
  await expect(businessField(page, 'Selling price (RM)')).toHaveValue('5.00');
  await expect(businessField(page, 'Expiry time')).toHaveValue('19:00');
  expect(await customListingsCount(page)).toBe(0);

  await fillListingForm(page, { originalPrice: '6.00', price: '5.50' });
  await page.getByRole('button', { name: 'Publish' }).click();

  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expect(page.locator(CARD_SELECTOR)).toHaveCount(12);
  const firstCardText = (await page.locator(CARD_SELECTOR).first().innerText())
    .replace(/\s+/g, ' ')
    .trim();
  expectPartsInOrder(firstCardText, [
    'Test box',
    'Roti Rimba Bakery',
    '350 m',
    'Original RM 6.00',
    'Now RM 5.50',
    'Collect before 7:00 PM',
  ]);
});

test('rejects invalid price precision and shows the range message', async ({ page }) => {
  await openBusiness(page);
  await fillListingForm(page, {
    business: 'Roti Rimba Bakery',
    itemName: 'Pastry',
    originalPrice: '1.234',
    price: '1.00',
    collectBefore: '19:00',
  });

  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.locator('.field-error')).toHaveText(
    'Enter an original price from RM 0.01 to RM 9999.99.',
  );
  await expect(page.getByRole('heading', { name: 'List surplus food' })).toBeVisible();
  expect(await customListingsCount(page)).toBe(0);

  await fillListingForm(page, { originalPrice: '5.00', price: '0' });
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.locator('.field-error')).toHaveText(
    'Enter a selling price from RM 0.01 to RM 9999.99.',
  );
  await expect(page.getByRole('heading', { name: 'List surplus food' })).toBeVisible();
  expect(await customListingsCount(page)).toBe(0);
});

test('publishes a listing that appears first and survives reload', async ({ page }) => {
  await publishFreshCroissantBox(page);

  await expect(page.locator(CARD_SELECTOR)).toHaveCount(12);
  const firstCard = page.locator(CARD_SELECTOR).first();
  const firstCardText = (await firstCard.innerText()).replace(/\s+/g, ' ').trim();
  expectPartsInOrder(firstCardText, [
    'Fresh croissant box',
    'Kedai Kopi Senja',
    '600 m',
    'Original RM 10.00',
    'Now RM 6.00',
    'Collect before 7:30 PM',
  ]);
  await expect(
    page.locator('#role-switch').getByRole('button', { name: 'Customer' }),
  ).toHaveAttribute('aria-pressed', 'true');

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('lastbite:v1')));
  expect(stored.customListings).toHaveLength(1);
  expect(stored.customListings[0].id).toMatch(/^custom-/);
  expect(stored.orders).toEqual([]);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expect(page.locator(CARD_SELECTOR)).toHaveCount(12);
  const reloadedText = (await page.locator(CARD_SELECTOR).first().innerText())
    .replace(/\s+/g, ' ')
    .trim();
  expectPartsInOrder(reloadedText, [
    'Fresh croissant box',
    'Kedai Kopi Senja',
    '600 m',
    'Original RM 10.00',
    'Now RM 6.00',
    'Collect before 7:30 PM',
  ]);
});

test('deep-links a published custom listing after reload', async ({ page }) => {
  await publishFreshCroissantBox(page);

  const listingId = await page.evaluate(
    () => JSON.parse(localStorage.getItem('lastbite:v1')).customListings[0].id,
  );
  expect(listingId).toMatch(/^custom-/);

  await page.goto(`/app/?listing=${encodeURIComponent(listingId)}`);
  await expect(page.getByRole('heading', { name: 'Fresh croissant box' })).toBeVisible();
  await expect(page.getByText('Kedai Kopi Senja')).toBeVisible();
  await expect(page.getByText('Original RM 10.00')).toBeVisible();
  await expect(page.getByText('Now RM 6.00')).toBeVisible();
  await expect(page.getByText('Collect before 7:30 PM')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Place order' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'LastBite' })).toHaveCount(0);

  await page.evaluate(() => localStorage.removeItem('lastbite:v1'));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expect(page.locator(CARD_SELECTOR)).toHaveCount(11);
  await expect(page.getByRole('alert')).toContainText('That listing is no longer available.');
});

test('renders HTML entered as an item name as text', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await openBusiness(page);
  await fillListingForm(page, {
    business: 'Roti Rimba Bakery',
    itemName: '<img src=x onerror="window.__xss=1">',
    originalPrice: '8.00',
    price: '5.00',
    collectBefore: '20:00',
  });
  await page.getByRole('button', { name: 'Publish' }).click();

  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  const firstCard = page.locator(CARD_SELECTOR).first();
  await expect(firstCard).toContainText('<img src=x onerror="window.__xss=1">');
  await expect(page.locator('#listing-list img')).toHaveCount(12);
  await expect(page.locator('#listing-list img[src="x"]')).toHaveCount(0);
  await expect(
    page.locator('#listing-list img:not([src^="/images/listings/"])'),
  ).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  expect(pageErrors).toEqual([]);
});

test('keeps B1 input on the active Business tab and discards it when switching tabs', async ({
  page,
}) => {
  await openBusiness(page);
  await businessField(page, 'Item name').fill('Unsaved box');
  const roleSwitch = page.locator('#role-switch');

  await roleSwitch.getByRole('button', { name: 'Business' }).click();
  await expect(page.getByRole('heading', { name: 'List surplus food' })).toBeVisible();
  await expect(businessField(page, 'Item name')).toHaveValue('Unsaved box');
  await expect(page.locator('.field-error')).toHaveCount(0);

  await roleSwitch.getByRole('button', { name: 'Customer' }).click();
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();

  await roleSwitch.getByRole('button', { name: 'Business' }).click();
  await expect(page.getByRole('heading', { name: 'List surplus food' })).toBeVisible();
  await expect(businessField(page, 'Item name')).toHaveValue('');
  await expect(businessField(page, 'Business')).toHaveValue('');
  await expect(page.locator('.field-error')).toHaveCount(0);
});
