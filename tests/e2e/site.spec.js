import { expect, test } from '@playwright/test';

const sectionIds = [
  'home',
  'business-idea',
  'problem',
  'solution',
  'who-for',
  'usp',
  'how-it-works',
  'resources',
  'references',
  'about',
];

const navLinks = [
  { name: 'Home', href: '#home' },
  { name: 'Business idea', href: '#business-idea' },
  { name: 'The problem', href: '#problem' },
  { name: 'Our solution', href: '#solution' },
  { name: 'Who is it for?', href: '#who-for' },
  { name: 'Unique selling proposition', href: '#usp' },
  { name: 'How it works', href: '#how-it-works' },
  { name: 'Key resources required', href: '#resources' },
  { name: 'Research and references', href: '#references' },
  { name: 'About this project', href: '#about' },
];

const sectionCopy = [
  {
    id: 'home',
    headingTag: 'h1',
    heading: "Good food shouldn't go to waste. Good food finds a new home.",
    strings: ['Surplus food', 'Real people', 'Bigger impact', 'Good Food. Less Waste.', 'LastBite'],
  },
  {
    id: 'business-idea',
    headingTag: 'h2',
    heading: 'Business idea',
    strings: [
      'LastBite is a mobile platform that connects local businesses (cafes, bakeries and restaurants) with students and the community to sell discounted surplus food before closing time.',
      'Good food deserves a second chance.',
    ],
  },
  {
    id: 'problem',
    headingTag: 'h2',
    heading: 'The problem',
    strings: [
      'Every day, tons of edible food is wasted by businesses due to unsold inventory, while students and consumers struggle to find affordable, quality meals. Food waste harms the environment, while good food goes to waste.',
    ],
  },
  {
    id: 'solution',
    headingTag: 'h2',
    heading: 'Our solution',
    strings: [
      'LastBite connects food businesses with customers through a simple mobile app. Browse discounted food, place an order, and collect at the store before closing time.',
      'Less waste. More meals. Happier communities.',
    ],
  },
  {
    id: 'who-for',
    headingTag: 'h2',
    heading: 'Who is it for?',
    strings: [
      'University students',
      'good meals that fit a student budget',
      'Budget-conscious consumers',
      'discounted surplus food before closing time',
      'Local food businesses',
      'cafes, bakeries and restaurants with unsold food at closing time',
      'Supports local businesses, reduces food waste.',
    ],
  },
  {
    id: 'usp',
    headingTag: 'h2',
    heading: 'Unique selling proposition',
    strings: [
      'Real-time, location-based listings',
      'Discounted surplus food (safe and fresh)',
      'Supports local businesses',
      'Reduces food waste and environmental impact',
    ],
  },
  {
    id: 'how-it-works',
    headingTag: 'h2',
    heading: 'How it works',
    strings: [
      'From unsold food to a happy customer in 5 steps:',
      'Partner with local businesses',
      'cafes, bakeries and restaurants join the app.',
      'List surplus food on the app',
      'businesses add unsold items with prices and expiry times.',
      'Customers place orders',
      'browse, pay in the app and get a collection QR code.',
      'Collect and enjoy',
      'pick up your food at the store before closing time.',
      'Create impact',
      'less food waste, lower carbon footprint and stronger communities.',
    ],
  },
  {
    id: 'resources',
    headingTag: 'h2',
    heading: 'Key resources required',
    strings: [
      'Mobile app development (tech and design)',
      'Partnerships with food businesses',
      'Marketing and community outreach',
      'Operations and logistics (fulfilment support)',
    ],
  },
  {
    id: 'references',
    headingTag: 'h2',
    heading: 'Research and references',
    strings: [
      'Arsat et al. (2026). Assessing food waste metrics and interventions in the Malaysian food service industry. Journal of Environmental Management, 404, 129499.',
      'Papargyropoulou et al. (2019). Patterns and causes of food waste in the hospitality and food service sector: Food waste prevention insights from Malaysia. Sustainability, 11(21), 6016.',
      "D'Cruz (2022). Challenges and management of restaurant waste in Shah Alam. Journal of Management & Science, 20(1), 12.",
    ],
  },
  {
    id: 'about',
    headingTag: 'h2',
    heading: 'About this project',
    strings: [
      'Made by Group 6. LastBite is a student business idea for PEC 600 Entrepreneurial Skills class. It is not a real app yet but the problem it tackles is.',
      'Group 6',
      'PEC 600 Entrepreneurial Skills',
      'Thanks for following our idea!',
    ],
  },
];

function normalize(text) {
  return text.replace(/\s+/g, ' ').trim();
}

test('shows the ten sections in the supplied order with exact copy', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  const ids = await page
    .locator('main > section')
    .evaluateAll((sections) => sections.map((section) => section.id));
  expect(ids).toEqual(sectionIds);

  for (const section of sectionCopy) {
    const locator = page.locator(`main > section#${section.id}`);
    await expect(locator).toHaveCount(1);

    const headingText = normalize(await locator.locator(section.headingTag).first().textContent());
    expect(headingText, `#${section.id} ${section.headingTag}`).toBe(section.heading);

    const text = normalize(await locator.textContent());
    for (const expected of section.strings) {
      expect(text, `#${section.id} should contain "${expected}"`).toContain(normalize(expected));
    }
  }

  await expect(page.locator('#how-it-works ol > li')).toHaveCount(5);
  await expect(page.locator('#references ol > li')).toHaveCount(3);
});

test('has one app call to action pointing at the prototype', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  const cta = page.getByRole('link', { name: 'Open the app prototype' });
  await expect(cta).toHaveCount(1);
  await expect(cta).toBeVisible();
  await expect(cta).toHaveAttribute('href', 'app/index.html');
});

test('provides working anchor links and a Prototype footer label', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  const primaryNav = page.locator('#primary-nav');
  for (const { name, href } of navLinks) {
    const link = primaryNav.getByRole('link', { name, exact: true });
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute('href', href);
    await expect(page.locator(href)).toHaveCount(1);
  }

  const footer = page.locator('footer');
  await expect(footer).toBeVisible();
  await expect(footer.getByText('Prototype', { exact: true })).toBeVisible();

  await primaryNav.getByRole('link', { name: 'How it works', exact: true }).click();
  await expect(page).toHaveURL(/#how-it-works$/);
  await expect(page.locator('#how-it-works')).toBeInViewport();

  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const top = document.querySelector('#how-it-works').getBoundingClientRect().top;
          return top >= 60 && top <= 140;
        }),
      { timeout: 5000, message: '#how-it-works should settle below the sticky header' },
    )
    .toBe(true);

  const settled = await page.evaluate(() => ({
    scrollY: window.scrollY,
    top: document.querySelector('#how-it-works').getBoundingClientRect().top,
  }));
  expect(settled.scrollY).toBeGreaterThan(0);
  expect(settled.top).toBeGreaterThanOrEqual(60);
  expect(settled.top).toBeLessThanOrEqual(140);
});

test('collapses and closes the mobile menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  const toggle = page.getByRole('button', { name: 'Menu' });
  const nav = page.locator('#primary-nav');

  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toHaveAttribute('aria-controls', 'primary-nav');
  await expect(nav).toBeHidden();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(nav).toBeVisible();

  await nav.getByRole('link', { name: 'Our solution', exact: true }).click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(nav).toBeHidden();
  await expect(page).toHaveURL(/#solution$/);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(nav).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(nav).toBeHidden();
  await expect(toggle).toBeFocused();
});

test('has no horizontal overflow and shows the call to action at 390 and 1440', async ({ page }) => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');

    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(fits, `no horizontal overflow at ${viewport.width}`).toBe(true);
    await expect(page.getByRole('link', { name: 'Open the app prototype' })).toBeVisible();
  }
});
