import { test, expect, type Page } from '@playwright/test';

async function year(page: Page, value: number) {
  await page.locator('#year').evaluate((element, selected) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(element, String(selected));
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

async function search(page: Page, term: string, index = 0) {
  await page.getByLabel('Find a place').fill(term);
  await page.locator('.results button').nth(index).click();
}

test('timeline uses dated snapshots and preserves map position', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/Showing: 2026 contemporary atlas/)).toBeVisible();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  const before = await page.locator('.map-svg g').getAttribute('transform');
  await year(page, 1939);
  await expect(page.getByText(/Showing: 1938 source snapshot.*1939/)).toBeVisible();
  await expect(page.locator('.map-svg g')).toHaveAttribute('transform', before!);
  await expect(page.locator('path.state')).toHaveCount(0);
  await year(page, 1991);
  await expect(page.getByText(/Showing: 1960 source snapshot.*1991/)).toBeVisible();
  await year(page, 2026);
  await expect(page.getByText(/Showing: 2026 contemporary atlas/)).toBeVisible();
  await expect(page.locator('path.state')).not.toHaveCount(0);
});

test('country and province share details, with full and missing demographics', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/Showing: 2026 contemporary atlas/)).toBeVisible();
  await search(page, 'United States');
  await expect(page.getByRole('heading', { name: 'United States of America' })).toBeVisible();
  const before = await page.locator('.map-svg g').getAttribute('transform');
  await page.getByRole('button', { name: 'Zoom to country' }).click();
  await expect(page.locator('.map-svg g')).not.toHaveAttribute('transform', before!);
  await search(page, 'Oregon');
  await expect(page.getByRole('heading', { name: 'Oregon' })).toBeVisible();
  await expect(page.locator('.data-date')).toContainText('2025 ACS 1-year estimate');
  await expect(page.getByText('Population', { exact: true })).toBeVisible();
  await expect(page.locator('.topic')).toHaveCount(12);
  await page.getByRole('button', { name: 'United States of America' }).click();
  await expect(page.getByRole('button', { name: 'Zoom to country' })).toBeVisible();
  await search(page, 'Ontario');
  await expect(page.getByRole('heading', { name: 'Ontario' })).toBeVisible();
  await expect(page.getByText(/Demographic data unavailable/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Canada' })).toBeVisible();
});

test('partial coverage and failed flag retain country name', async ({ page }) => {
  await page.route('https://flagcdn.io/**', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByText(/Showing: 2026 contemporary atlas/)).toBeVisible();
  await search(page, 'Puerto Rico', 1);
  await expect(page.getByRole('heading', { name: 'Puerto Rico' })).toBeVisible();
  await expect(page.locator('.data-date')).toContainText('2025 ACS 1-year estimate');
  await expect(page.locator('.topic')).toHaveCount(10);
  await expect(page.getByRole('heading', { name: 'Puerto Rico' })).toBeVisible();
});

test('map click preserves position, flags load on demand, and selections track snapshots', async ({ page }) => {
  let flagRequests = 0;
  await page.route('https://flagcdn.io/**', async (route) => {
    flagRequests++;
    await route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="red"/></svg>' });
  });
  await page.goto('/');
  await expect(page.getByText(/Showing: 2026 contemporary atlas/)).toBeVisible();
  expect(flagRequests).toBe(0);
  const before = await page.locator('.map-svg g').getAttribute('transform');
  const swiss = page.locator('path.country').filter({ has: page.locator('title', { hasText: /^Switzerland$/ }) });
  await swiss.click();
  await expect(page.getByRole('heading', { name: 'Switzerland' })).toBeVisible();
  await expect(page.locator('.flag.ready')).toBeVisible();
  expect(flagRequests).toBe(1);
  await expect(page.locator('.map-svg g')).toHaveAttribute('transform', before!);
  await year(page, 1914);
  await expect(page.getByRole('heading', { name: 'Switzerland' })).toBeVisible();
  await expect(page.locator('.flag')).toHaveCount(0);
  await search(page, 'Ottoman Empire');
  await expect(page.getByRole('heading', { name: 'Ottoman Empire' })).toBeVisible();
  await year(page, 2026);
  await expect(page.getByRole('heading', { name: 'Choose a place' })).toBeVisible();
});

test('clicking a visible province opens the same details panel', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/Showing: 2026 contemporary atlas/)).toBeVisible();
  await search(page, 'Switzerland');
  await page.getByRole('button', { name: 'Zoom to country' }).click();
  const bern = page.locator('path.state').filter({ has: page.locator('title', { hasText: /^Bern — Switzerland$/ }) });
  await bern.click();
  await expect(page.getByRole('heading', { name: 'Bern' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Switzerland' })).toBeVisible();
  await expect(page.getByText(/Demographic data unavailable/)).toBeVisible();
});

for (const [name, viewport] of Object.entries({ phone: { width: 390, height: 844 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1440, height: 960 } })) {
  test(`${name} layout keeps timeline, map controls and details reachable`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByText(/Showing: 2026 contemporary atlas/)).toBeVisible();
    await search(page, 'Oregon');
    await expect(page.getByRole('heading', { name: 'Oregon' })).toBeVisible();
    await page.locator('.topic').first().locator('summary').click();
    await expect(page.locator('.topic').first().locator('.chart-row')).toHaveCount(2);
    await page.locator('.topic').nth(1).locator('summary').click();
    await expect(page.locator('.topic').nth(1).locator('.chart-row')).toHaveCount(23);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
    await page.getByRole('button', { name: 'Close details' }).click();
    await expect(page.getByRole('button', { name: 'Show details' })).toBeVisible();
    await page.getByRole('button', { name: 'Show details' }).click();
    await expect(page.getByRole('heading', { name: 'Oregon' })).toBeVisible();
  });
}
