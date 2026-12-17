import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function expectNoAxeViolations(page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

async function expectOneVisibleHeading(page) {
  const visibleCount = await page.locator('h1').evaluateAll(
    (headings) =>
      headings.filter((heading) => {
        const rect = heading.getBoundingClientRect();
        const style = getComputedStyle(heading);
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          style.display !== 'none' &&
          style.visibility !== 'hidden'
        );
      }).length,
  );
  expect(visibleCount, 'each view should have one visible h1').toBe(1);
}

function trackErrors(page) {
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  return { consoleErrors, pageErrors };
}

function maxTransitionSeconds(values) {
  return Math.max(
    ...values.map((value) => {
      const trimmed = value.trim();
      const numeric = parseFloat(trimmed);
      return trimmed.endsWith('ms') ? numeric / 1000 : numeric;
    }),
  );
}

async function waitForMarketplace(page) {
  await expect(page.locator('#marketplace-preview')).toHaveAttribute('data-state', 'ready');
}

test('website default state has no axe violations', async ({ page }) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await waitForMarketplace(page);
  await expectOneVisibleHeading(page);
  await expectNoAxeViolations(page);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
});

test('website mobile menu open state has no axe violations and Escape returns focus', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await waitForMarketplace(page);
  const toggle = page.getByRole('button', { name: 'Menu' });
  const nav = page.locator('#primary-nav');

  await toggle.click();
  await expect(nav).toBeVisible();
  await expectOneVisibleHeading(page);
  await expectNoAxeViolations(page);

  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(nav).toBeHidden();
  await expect(toggle).toBeFocused();
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
});

test('website active filter state has no axe violations', async ({ page }) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await waitForMarketplace(page);
  await page.getByRole('button', { name: 'Cafes', exact: true }).click();
  await expect(page.locator('#marketplace-list [data-testid="listing-card"]')).toHaveCount(3);
  await expectOneVisibleHeading(page);
  await expectNoAxeViolations(page);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
});

test('website seed-load failure state has no axe violations', async ({ page }) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/data/listings.json', (route) =>
    route.fulfill({ status: 500, contentType: 'text/plain', body: 'error' }),
  );
  await page.goto('/');
  await expect(page.locator('#marketplace-preview')).toHaveAttribute('data-state', 'error');
  await expect(page.locator('#marketplace-message')).toHaveText(
    'Marketplace preview is unavailable right now.',
  );
  await expectOneVisibleHeading(page);
  await expectNoAxeViolations(page);
  expect(errors.pageErrors).toEqual([]);
});

test('app splash screen has no axe violations', async ({ page }) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const originalSetTimeout = window.setTimeout;
    window.setTimeout = function (callback, delay, ...args) {
      return originalSetTimeout(callback, delay === 1200 ? 60000 : delay, ...args);
    };
  });
  await page.goto('/app/');
  await expect(page.locator('.splash-title')).toBeVisible();
  await expectOneVisibleHeading(page);
  await expectNoAxeViolations(page);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
});

test('app browse and unavailable-listing states have no axe violations', async ({
  page,
  context,
}) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/app/');
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expectOneVisibleHeading(page);
  await expectNoAxeViolations(page);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);

  const unavailablePage = await context.newPage();
  await unavailablePage.setViewportSize({ width: 390, height: 844 });
  const unavailableErrors = trackErrors(unavailablePage);
  await unavailablePage.goto('/app/?listing=missing');
  await expect(unavailablePage.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expect(unavailablePage.getByRole('alert')).toContainText(
    'That listing is no longer available.',
  );
  await expectOneVisibleHeading(unavailablePage);
  await expectNoAxeViolations(unavailablePage);
  expect(unavailableErrors.consoleErrors).toEqual([]);
  expect(unavailableErrors.pageErrors).toEqual([]);
  await unavailablePage.close();
});

test('app item, pay and QR screens have no axe violations', async ({ page }) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/app/?listing=l1');
  await expect(page.getByRole('heading', { name: 'Assorted bread box' })).toBeVisible();
  await expectOneVisibleHeading(page);
  await expectNoAxeViolations(page);

  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Pay' })).toBeVisible();
  await expectOneVisibleHeading(page);
  await expectNoAxeViolations(page);

  await page.getByRole('button', { name: 'Pay now' }).click();
  await expect(page.getByRole('heading', { name: 'Collection QR' })).toBeVisible();
  await expect(page.locator('#qr-canvas')).toBeVisible();
  await expect
    .poll(() => page.locator('#qr-canvas').evaluate((canvas) => canvas.toDataURL().length))
    .toBeGreaterThan(1000);
  await expectOneVisibleHeading(page);
  await expectNoAxeViolations(page);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
});

test('app business form empty and error states have no axe violations', async ({ page }) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/app/');
  await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await page.locator('#role-switch').getByRole('button', { name: 'Business' }).click();
  await expect(page.getByRole('heading', { name: 'List surplus food' })).toBeVisible();
  await expectOneVisibleHeading(page);
  await expectNoAxeViolations(page);

  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.locator('.field-error')).toHaveCount(5);
  await expectOneVisibleHeading(page);
  await expectNoAxeViolations(page);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
});

test('app seed-load error screen has no axe violations', async ({ page }) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/data/listings.json', (route) =>
    route.fulfill({ status: 500, contentType: 'text/plain', body: 'error' }),
  );
  await page.goto('/app/');
  await expect(page.getByRole('alert')).toContainText(
    "We couldn't load the LastBite prototype data. Run the site through the local development server and refresh.",
  );
  await expect(page.locator('#role-switch')).toBeHidden();
  await expectOneVisibleHeading(page);
  await expectNoAxeViolations(page);
  expect(errors.pageErrors).toEqual([]);
});

test('reduced motion disables site and app transitions and smooth scrolling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await waitForMarketplace(page);

  const siteMotion = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="listing-card"]');
    return {
      durations: getComputedStyle(card).transitionDuration.split(','),
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
    };
  });
  expect(maxTransitionSeconds(siteMotion.durations)).toBeLessThanOrEqual(0.05);
  expect(siteMotion.scrollBehavior).toBe('auto');

  await page.goto('/app/?listing=l1');
  await expect(page.getByRole('heading', { name: 'Assorted bread box' })).toBeVisible();
  const appDurations = await page
    .locator('.primary-button')
    .evaluate((button) => getComputedStyle(button).transitionDuration.split(','));
  expect(maxTransitionSeconds(appDurations)).toBeLessThanOrEqual(0.05);
});
