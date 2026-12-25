import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function audit(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
}

const alert = (name: string, days: number) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  const bestBefore = date.toISOString();
  return {
    item: {
      id: name,
      userId: 'u',
      name,
      quantity: 1,
      unit: 'UNITS',
      location: 'FRIDGE',
      category: 'DAIRY',
      bestBefore,
      addedAt: bestBefore,
      updatedAt: bestBefore,
      version: 1,
    },
    daysUntilExpiry: days,
    status: 'CRITICAL',
  };
};

// Data is mocked: the API rejects past dates, and Spoonacular must never be called.
async function mockData(page: Page) {
  await page.route('**/api/v1/food-items?*', (route) =>
    route.fulfill({ json: { data: [], total: 4, page: 1, limit: 1 } }),
  );
  await page.route('**/api/v1/alerts/expiry*', (route) =>
    route.fulfill({
      json: [alert('Expired item', -2), alert('Today item', 0), alert('Soon item', 2)],
    }),
  );
  await page.route('**/api/v1/shopping/summary', (route) =>
    route.fulfill({ json: { generatedAt: null, totalItems: 3, byCategory: {} } }),
  );
  await page.route('**/api/v1/stats/waste', (route) =>
    route.fulfill({
      json: {
        from: new Date().toISOString(),
        to: new Date().toISOString(),
        totals: { consumed: 8, discarded: 2, total: 10, wasteRate: 0.2 },
        byCategory: [{ category: 'DAIRY', consumed: 8, discarded: 2 }],
        byMonth: [],
      },
    }),
  );
  await page.route('**/api/v1/recipes/suggestions*', (route) => route.fulfill({ json: [] }));
}

test('populated dashboard is accessible, fits narrow screens and finds recipes', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockData(page);
  await page.goto('/register');
  await page.getByLabel('Email').fill(`dash-${Date.now()}-${test.info().project.name}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Eat soon' })).toBeVisible();
  await expect(page.getByText('You discarded 2 of 10 items')).toBeVisible();
  await audit(page);

  await page.evaluate(() => localStorage.setItem('myfood.theme', 'dark'));
  await page.reload();
  await expect(page.getByText('You discarded 2 of 10 items')).toBeVisible();
  await audit(page);

  const stats = [/Items in stock/, /Expiring within/, /To buy/].map((name) =>
    page.getByRole('link', { name }),
  );
  const tops = await Promise.all(stats.map(async (s) => (await s.boundingBox())!.y));
  expect(new Set(tops).size).toBe(1);

  const original = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  // RowList clips its overflow, so check each control rather than only the page width.
  const row = page.locator('li[data-item-id="Today item"]');
  for (const control of [
    row.getByRole('button', { name: 'Consumed Today item' }),
    row.getByRole('button', { name: 'Discarded Today item' }),
    row.getByRole('link', { name: 'Recipe for Today item' }),
  ]) {
    await control.scrollIntoViewIfNeeded();
    await expect(control).toBeInViewport({ ratio: 1 });
  }
  await page.setViewportSize(original);

  await page.getByRole('link', { name: 'Recipe for Today item' }).click();
  await expect(page).toHaveURL(/\/recipes\?item=Today%20item/);
  await expect(page.getByText('No recipes found')).toBeVisible();
});
