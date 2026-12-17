import { test, expect } from '@playwright/test';

const SEED_IDS = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'l9', 'l10', 'l11'];
const SEED_LISTING_L3 = {
  id: 'l3',
  businessId: 2,
  itemName: 'Chicken pesto sandwich',
  originalPriceSen: 1300,
  priceSen: 600,
  collectBefore: '21:00',
};

function normalize(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function expectPartsInOrder(text, parts) {
  let cursor = -1;
  for (const part of parts) {
    const index = text.indexOf(part, cursor + 1);
    expect(index, `Expected "${part}" after index ${cursor} in "${text}"`).toBeGreaterThan(cursor);
    cursor = index;
  }
}

async function waitForMarketplace(page) {
  await expect(page.locator('#marketplace-preview')).toHaveAttribute('data-state', 'ready');
}

async function openSite(page) {
  await page.goto('/');
  await waitForMarketplace(page);
}

async function visibleCardIds(page) {
  return page
    .locator('#marketplace-list [data-testid="listing-card"]')
    .evaluateAll((cards) => cards.map((card) => card.dataset.listingId));
}

async function expectFilterState(page, activeFilter, expectedIds, expectedStatus) {
  const buttons = page.locator('#marketplace-filters button');
  await expect(buttons).toHaveCount(4);
  for (const filter of ['all', 'Bakery', 'Cafe', 'Restaurant']) {
    await expect(
      page.locator(`#marketplace-filters button[data-filter="${filter}"]`),
    ).toHaveAttribute('aria-pressed', String(filter === activeFilter));
  }
  expect(await visibleCardIds(page)).toEqual(expectedIds);
  await expect(page.locator('#marketplace-status')).toHaveText(expectedStatus);
}

async function publishViaApp(page, values) {
  await page.goto('/app/');
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await page.locator('#role-switch').getByRole('button', { name: 'Business' }).click();
  await expect(page.getByRole('heading', { name: 'List surplus food' })).toBeVisible();
  await page.getByLabel('Business', { exact: true }).selectOption({ label: values.Business });
  await page.getByLabel('Item name', { exact: true }).fill(values['Item name']);
  await page
    .getByLabel('Original price (RM)', { exact: true })
    .fill(values['Original price (RM)']);
  await page.getByLabel('Selling price (RM)', { exact: true }).fill(values['Selling price (RM)']);
  await page.getByLabel('Expiry time', { exact: true }).fill(values['Expiry time']);
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
}

test('dynamically renders seed listings without hardcoding them', async ({ page, request }) => {
  const response = await request.get('/index.html');
  expect(response.status()).toBe(200);
  const html = await response.text();
  for (const forbidden of [
    'Assorted bread box',
    'Chicken pesto sandwich',
    'Roti Rimba Bakery',
    'data-testid="listing-card"',
    'app/index.html?listing=l1',
  ]) {
    expect(html, `index.html should not hardcode "${forbidden}"`).not.toContain(forbidden);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await openSite(page);

  const preview = page.locator('#marketplace-preview');
  await expect(preview).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('#marketplace-filters')).toBeVisible();
  await expect(page.locator('#marketplace-status')).toHaveText('Showing 11 listings');

  const cards = page.locator('#marketplace-list [data-testid="listing-card"]');
  await expect(cards).toHaveCount(11);
  expect(await visibleCardIds(page)).toEqual(SEED_IDS);

  const first = cards.first();
  const firstText = normalize(await first.innerText());
  expectPartsInOrder(firstText, [
    'Assorted bread box',
    'Roti Rimba Bakery',
    '350 m',
    'Original RM 12.00',
    'Now RM 5.00',
    'Collect before 8:00 PM',
    'View in app',
  ]);
  await expect(first).toHaveAttribute('href', 'app/index.html?listing=l1');

  const firstImage = first.locator('img');
  await expect(firstImage).toHaveAttribute('src', '/images/listings/assorted-bread-box.jpg');
  await expect(firstImage).toHaveAttribute('alt', '');
  await expect(firstImage).toHaveAttribute('width', '640');
  await expect(firstImage).toHaveAttribute('height', '400');
  await expect
    .poll(() => firstImage.evaluate((image) => image.complete && image.naturalWidth > 0))
    .toBe(true);

  const hero = page.locator('[data-testid="hero-listing-card"]');
  await expect(hero).toBeVisible();
  await expect(hero).toHaveAttribute('href', 'app/index.html?listing=l1');
  const heroText = normalize(await hero.innerText());
  expectPartsInOrder(heroText, [
    'Assorted bread box',
    'Roti Rimba Bakery',
    '350 m',
    'Original RM 12.00',
    'Now RM 5.00',
    'Collect before 8:00 PM',
    'View in app',
  ]);
  const heroAboveMarketplace = await page.evaluate(() => {
    const heroCard = document.querySelector('[data-testid="hero-listing-card"]');
    const previewPanel = document.getElementById('marketplace-preview');
    return (
      heroCard !== null &&
      previewPanel !== null &&
      heroCard.getBoundingClientRect().top < previewPanel.getBoundingClientRect().top
    );
  });
  expect(heroAboveMarketplace).toBe(true);
});

test('filters the marketplace by business category with mouse and keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSite(page);

  await page.getByRole('button', { name: 'Bakeries', exact: true }).click();
  await expectFilterState(page, 'Bakery', ['l1', 'l2', 'l7', 'l11'], 'Showing 4 listings');

  await page.getByRole('button', { name: 'Cafes', exact: true }).click();
  await expectFilterState(page, 'Cafe', ['l3', 'l4', 'l8'], 'Showing 3 listings');

  await page.getByRole('button', { name: 'Restaurants', exact: true }).click();
  await expectFilterState(page, 'Restaurant', ['l5', 'l6', 'l9', 'l10'], 'Showing 4 listings');

  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expectFilterState(page, 'all', SEED_IDS, 'Showing 11 listings');

  const cafesButton = page.getByRole('button', { name: 'Cafes', exact: true });
  await cafesButton.focus();
  await page.keyboard.press('Enter');
  await expectFilterState(page, 'Cafe', ['l3', 'l4', 'l8'], 'Showing 3 listings');

  await cafesButton.click();
  await expectFilterState(page, 'Cafe', ['l3', 'l4', 'l8'], 'Showing 3 listings');
});

test('handles an empty filter, an empty store and a seed-load failure', async ({ context }) => {
  const filteredPage = await context.newPage();
  await filteredPage.route('**/data/listings.json', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([SEED_LISTING_L3]),
    }),
  );
  await openSite(filteredPage);
  await expect(filteredPage.locator('#marketplace-list [data-testid="listing-card"]')).toHaveCount(
    1,
  );
  await filteredPage.getByRole('button', { name: 'Bakeries', exact: true }).click();
  await expect(filteredPage.locator('#marketplace-list [data-testid="listing-card"]')).toHaveCount(
    0,
  );
  await expect(filteredPage.locator('#marketplace-status')).toHaveText(
    'No listings in this category right now.',
  );
  await expect(filteredPage.locator('#marketplace-filters')).toBeVisible();
  await expect(filteredPage.locator('[data-testid="hero-listing-card"]')).toContainText(
    'Chicken pesto sandwich',
  );
  await filteredPage.close();

  const emptyPage = await context.newPage();
  await emptyPage.route('**/data/listings.json', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
  await emptyPage.goto('/');
  await waitForMarketplace(emptyPage);
  await expect(emptyPage.locator('#marketplace-preview')).toHaveAttribute('aria-busy', 'false');
  await expect(emptyPage.locator('#marketplace-list [data-testid="listing-card"]')).toHaveCount(0);
  await expect(emptyPage.locator('#marketplace-status')).toHaveText('No surplus food listed yet.');
  await expect(emptyPage.locator('#marketplace-filters')).toBeVisible();
  await expect(emptyPage.locator('#hero-listing-slot')).toBeEmpty();
  await emptyPage.close();

  const errorPage = await context.newPage();
  const pageErrors = [];
  errorPage.on('pageerror', (error) => pageErrors.push(error.message));
  await errorPage.route('**/data/listings.json', (route) =>
    route.fulfill({ status: 500, contentType: 'text/plain', body: 'error' }),
  );
  await errorPage.goto('/');
  const preview = errorPage.locator('#marketplace-preview');
  await expect(preview).toHaveAttribute('data-state', 'error');
  await expect(preview).toHaveAttribute('aria-busy', 'false');
  await expect(errorPage.locator('#marketplace-filters')).toBeHidden();
  await expect(errorPage.locator('#marketplace-status')).toBeHidden();
  await expect(errorPage.locator('#marketplace-list')).toBeEmpty();
  await expect(errorPage.locator('#hero-listing-slot')).toBeEmpty();
  const message = errorPage.locator('#marketplace-message');
  await expect(message).toBeVisible();
  await expect(message).toHaveText('Marketplace preview is unavailable right now.');
  await expect(errorPage.locator('#business-idea')).toContainText(
    'LastBite is a mobile platform that connects local businesses',
  );
  await expect(errorPage.getByRole('link', { name: 'Open the app prototype' })).toBeVisible();
  expect(pageErrors).toEqual([]);
  await errorPage.close();
});

test('keeps the marketplace responsive with working interactions at mobile, tablet and desktop widths', async ({
  page,
}) => {
  for (const { width, height, columns } of [
    { width: 390, height: 844, columns: 1 },
    { width: 768, height: 1024, columns: 2 },
    { width: 1440, height: 900, columns: 3 },
  ]) {
    await page.setViewportSize({ width, height });
    await openSite(page);
    const noOverflow = () =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth <= window.innerWidth &&
          document.body.scrollWidth <= window.innerWidth,
      );
    expect(await noOverflow(), `no horizontal overflow at ${width}`).toBe(true);

    await page.locator('#marketplace-filters').evaluate((element) => {
      const top = element.getBoundingClientRect().top + window.scrollY - 100;
      window.scrollTo({ top, left: 0, behavior: 'instant' });
    });
    const filters = page.locator('#marketplace-filters');
    await expect(filters).toBeVisible();
    const filtersBox = await filters.boundingBox();
    expect(filtersBox, `filters box at ${width}`).not.toBeNull();
    expect(filtersBox.x).toBeGreaterThanOrEqual(0);
    expect(filtersBox.x + filtersBox.width).toBeLessThanOrEqual(width + 1);
    expect(filtersBox.y).toBeGreaterThanOrEqual(0);
    expect(filtersBox.y + filtersBox.height).toBeLessThanOrEqual(height + 1);

    const firstCard = page.locator('#marketplace-list [data-testid="listing-card"]').first();
    const firstBox = await firstCard.boundingBox();
    expect(firstBox, `first card box at ${width}`).not.toBeNull();
    expect(firstBox.x).toBeGreaterThanOrEqual(0);
    expect(firstBox.x + firstBox.width).toBeLessThanOrEqual(width + 1);
    expect(firstBox.y).toBeGreaterThanOrEqual(0);
    expect(firstBox.y + firstBox.height).toBeLessThanOrEqual(height + 1);

    const columnCount = await page
      .locator('#marketplace-list [data-testid="listing-card"]')
      .evaluateAll(
        (cards) => new Set(cards.map((card) => Math.round(card.getBoundingClientRect().left))).size,
      );
    expect(columnCount, `${width}px column count`).toBe(columns);

    await page.getByRole('button', { name: 'Cafes', exact: true }).click();
    await expect(page.locator('#marketplace-list [data-testid="listing-card"]')).toHaveCount(3);
    expect(await noOverflow(), `no overflow after filter at ${width}`).toBe(true);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await openSite(page);
  const toggle = page.getByRole('button', { name: 'Menu' });
  await toggle.click();
  await page.locator('#primary-nav').getByRole('link', { name: 'Our solution', exact: true }).click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#primary-nav')).toBeHidden();
  await expect(page.locator('#marketplace-preview')).toBeInViewport();

  const cardsFit = await page
    .locator('#marketplace-list [data-testid="listing-card"]')
    .evaluateAll((cards) =>
      cards.every((card) => {
        const rect = card.getBoundingClientRect();
        const image = card.querySelector('img');
        return (
          rect.left >= 0 &&
          rect.right <= window.innerWidth + 1 &&
          card.scrollWidth <= card.clientWidth + 1 &&
          (!image || image.getBoundingClientRect().right <= window.innerWidth + 1)
        );
      }),
    );
  expect(cardsFit).toBe(true);
});

test('opens the matching app listing from a website card and hero card', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSite(page);

  await page
    .locator('#marketplace-list [data-testid="listing-card"][data-listing-id="l3"]')
    .click();
  await expect(page).toHaveURL(/\/app\/index\.html\?listing=l3$/);
  await expect(page.getByRole('heading', { name: 'Chicken pesto sandwich' })).toBeVisible();
  await expect(page.getByText('Kedai Kopi Senja')).toBeVisible();
  await expect(page.getByText('Now RM 6.00')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Place order' })).toBeVisible();

  await openSite(page);
  await page.locator('[data-testid="hero-listing-card"]').click();
  await expect(page).toHaveURL(/\/app\/index\.html\?listing=l1$/);
  await expect(page.getByRole('heading', { name: 'Assorted bread box' })).toBeVisible();
});

test('publishes via the app and updates both interfaces after refresh', async ({ context }) => {
  const appPage = await context.newPage();
  const sitePage = await context.newPage();
  await appPage.setViewportSize({ width: 390, height: 844 });
  await sitePage.setViewportSize({ width: 1440, height: 900 });

  await appPage.goto('/app/');
  await sitePage.goto('/');
  await expect(appPage.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await waitForMarketplace(sitePage);

  await publishViaApp(appPage, {
    Business: 'Kedai Kopi Senja',
    'Item name': 'Fresh croissant box',
    'Original price (RM)': '10.00',
    'Selling price (RM)': '6.00',
    'Expiry time': '19:30',
  });

  const appCards = appPage.locator('#listing-list [data-action="open-item"]');
  await expect(appCards).toHaveCount(12);
  const publishedParts = [
    'Fresh croissant box',
    'Kedai Kopi Senja',
    '600 m',
    'Original RM 10.00',
    'Now RM 6.00',
    'Collect before 7:30 PM',
  ];
  expectPartsInOrder(normalize(await appCards.first().innerText()), publishedParts);

  const siteCards = sitePage.locator('#marketplace-list [data-testid="listing-card"]');
  await expect(siteCards).toHaveCount(12);
  await expect(sitePage.locator('#marketplace-status')).toHaveText('Showing 12 listings');
  expectPartsInOrder(normalize(await siteCards.first().innerText()), publishedParts);

  const customListingId = await appPage.evaluate(
    () => JSON.parse(localStorage.getItem('lastbite:v1')).customListings[0].id,
  );
  expect(customListingId).toMatch(/^custom-/);
  const expectedHref = `app/index.html?listing=${encodeURIComponent(customListingId)}`;
  await expect(siteCards.first()).toHaveAttribute('href', expectedHref);

  const heroCard = sitePage.locator('[data-testid="hero-listing-card"]');
  expectPartsInOrder(normalize(await heroCard.innerText()), publishedParts);
  await expect(heroCard).toHaveAttribute('href', expectedHref);

  await sitePage.getByRole('button', { name: 'Cafes', exact: true }).click();
  await expect(siteCards).toHaveCount(4);
  await expect(sitePage.locator('#marketplace-status')).toHaveText('Showing 4 listings');
  await sitePage.getByRole('button', { name: 'All', exact: true }).click();
  await expect(siteCards).toHaveCount(12);

  await sitePage.reload();
  await waitForMarketplace(sitePage);
  await expect(siteCards).toHaveCount(12);
  const reloadedIds = await visibleCardIds(sitePage);
  expect(reloadedIds[0]).toBe(customListingId);
  expect(new Set(reloadedIds).size).toBe(12);
  expect(reloadedIds.slice(1)).toEqual(SEED_IDS);
  expectPartsInOrder(normalize(await siteCards.first().innerText()), publishedParts);
  expectPartsInOrder(normalize(await heroCard.innerText()), publishedParts);

  await appPage.reload();
  await expect(appPage.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expect(appCards).toHaveCount(12);
  expectPartsInOrder(normalize(await appCards.first().innerText()), publishedParts);
  const stored = await appPage.evaluate(() => JSON.parse(localStorage.getItem('lastbite:v1')));
  expect(stored.customListings).toHaveLength(1);

  await siteCards.first().click();
  await expect(sitePage).toHaveURL(
    new RegExp(`/app/index\\.html\\?listing=${encodeURIComponent(customListingId)}$`),
  );
  await expect(sitePage.getByRole('heading', { name: 'Fresh croissant box' })).toBeVisible();
  await expect(sitePage.getByText('Kedai Kopi Senja')).toBeVisible();
  await expect(sitePage.getByText('Original RM 10.00')).toBeVisible();
  await expect(sitePage.getByText('Now RM 6.00')).toBeVisible();
  await expect(sitePage.getByText('Collect before 7:30 PM')).toBeVisible();
  await expect(sitePage.getByRole('button', { name: 'Place order' })).toBeVisible();
});

test('renders markup in a published item name as text', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem(
      'lastbite:v1',
      JSON.stringify({
        customListings: [
          {
            id: 'custom-xss',
            businessId: 1,
            itemName: '<img src=x onerror="window.__xss=1">',
            originalPriceSen: 800,
            priceSen: 500,
            collectBefore: '20:00',
          },
        ],
        orders: [],
      }),
    );
  });
  await page.reload();
  await waitForMarketplace(page);

  const literalName = '<img src=x onerror="window.__xss=1">';
  const siteCards = page.locator('#marketplace-list [data-testid="listing-card"]');
  await expect(siteCards).toHaveCount(12);
  await expect(siteCards.first()).toContainText(literalName);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  await expect(page.locator('#marketplace-preview img[src="x"]')).toHaveCount(0);
  await expect(page.locator('#marketplace-list [data-testid="listing-card"] img')).toHaveCount(12);
  await expect(page.locator('[data-testid="hero-listing-card"]')).toContainText(literalName);
  expect(pageErrors).toEqual([]);
});

test('shows the app unavailable state for a stale custom website link', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem(
      'lastbite:v1',
      JSON.stringify({
        customListings: [
          {
            id: 'custom-stale',
            businessId: 1,
            itemName: 'Stale pastry box',
            originalPriceSen: 900,
            priceSen: 400,
            collectBefore: '19:00',
          },
        ],
        orders: [],
      }),
    );
  });
  await page.reload();
  await waitForMarketplace(page);

  const card = page.locator(
    '#marketplace-list [data-testid="listing-card"][data-listing-id="custom-stale"]',
  );
  await expect(card).toHaveCount(1);
  const href = await card.getAttribute('href');
  expect(href).toBe('app/index.html?listing=custom-stale');

  await page.evaluate(() => localStorage.removeItem('lastbite:v1'));
  await card.click();
  await expect(page).toHaveURL(/\/app\/index\.html\?listing=custom-stale$/);
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('That listing is no longer available.');
  await expect(page.locator('#listing-list [data-action="open-item"]')).toHaveCount(11);
  expect(pageErrors).toEqual([]);
});
