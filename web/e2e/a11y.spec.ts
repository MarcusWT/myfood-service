import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { goTo } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa'];

async function audit(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
}

test('auth pages have no axe violations', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await audit(page);
  await page.goto('/register');
  await expect(page.getByRole('heading', { name: 'Create account' })).toBeVisible();
  await audit(page);
  await page.evaluate(() => localStorage.setItem('myfood.theme', 'dark'));
  for (const [path, heading] of [
    ['/login', 'Log in'],
    ['/register', 'Create account'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    await audit(page);
  }
});

test('app pages have no axe violations, set titles and move focus', async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const email = `a11y-${Date.now()}-${test.info().project.name}@example.com`;
  await page.goto('/register');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page).toHaveTitle('Dashboard · MYFood');
  await audit(page);

  const pages = [
    ['Inventory', 'Inventory'],
    ['Alerts', 'Expiry alerts'],
    ['Shopping', 'Shopping summary'],
    ['Recipes', 'Recipe suggestions'],
  ];
  for (const [link, heading] of pages) {
    await goTo(page, link);
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    await expect(page).toHaveTitle(`${link} · MYFood`);
    await expect(page.locator('#main-content')).toBeFocused();
    await audit(page);
  }

  await goTo(page, 'Inventory');
  await page.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await audit(page);

  await auditExpiryAndUndo(page);
});

const mockItem = (name: string, days: number, category: string, location: string) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  const bestBefore = date.toISOString();
  return {
    id: name,
    userId: 'u',
    name,
    quantity: 1,
    unit: 'UNITS',
    location,
    category,
    bestBefore,
    addedAt: bestBefore,
    updatedAt: bestBefore,
    version: 1,
  };
};

// The API rejects past dates, so expired items have to be mocked.
// Called from a signed-in test: another registration would exceed the auth rate limit.
async function auditExpiryAndUndo(page: Page) {
  const items = [
    mockItem('Expired item', -3, 'DAIRY', 'FRIDGE'),
    mockItem('Today item', 0, 'MEAT', 'FREEZER'),
    mockItem('Soon item', 2, 'VEGETABLES', 'PANTRY'),
    mockItem('Later item', 10, 'BEVERAGES', 'FRIDGE'),
  ];
  await page.route('**/api/v1/food-items?*', (route) =>
    route.fulfill({ json: { data: items, total: items.length, page: 1, limit: 20 } }),
  );
  await page.route('**/api/v1/food-items/*/dispose', (route) => route.fulfill({ json: items[0] }));
  await page.route('**/api/v1/alerts/expiry*', (route) =>
    route.fulfill({
      json: items.map((item, i) => ({
        item,
        daysUntilExpiry: [-3, 0, 2, 10][i],
        status: ['EXPIRED', 'CRITICAL', 'CRITICAL', 'WARNING'][i],
      })),
    }),
  );
  await page.route('**/api/v1/shopping/summary', (route) =>
    route.fulfill({
      json: {
        generatedAt: null,
        totalItems: 3,
        byCategory: {
          DAIRY: ['EXPIRED', 'EXPIRING_SOON', 'LOW_STOCK'].map((reason) => ({
            name: reason,
            category: 'DAIRY',
            reason,
          })),
        },
      },
    }),
  );
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => localStorage.setItem('myfood.theme', t), theme);
    await page.reload();
    for (const [link, text] of [
      ['Dashboard', 'Expired 3 days ago'],
      ['Alerts', 'Expired 3 days ago'],
      ['Shopping', 'Expiring soon'],
      ['Inventory', 'Expired 3 days ago'],
    ]) {
      await goTo(page, link);
      await expect(page.getByText(text).first()).toBeVisible();
      await audit(page);
    }
    await goTo(page, 'Recipes');
    await expect(page.getByRole('heading', { name: 'Recipe suggestions' })).toBeVisible();
    await audit(page);
    // No item matches, so this also covers an illustrated empty state.
    await page.route('**/api/v1/food-items?*name=nothing*', (route) =>
      route.fulfill({ json: { data: [], total: 0, page: 1, limit: 20 } }),
    );
    await goTo(page, 'Inventory');
    await page.getByLabel('Search').fill('nothing');
    await expect(page.getByText('No items match your filters')).toBeVisible();
    await audit(page);
    await page.getByRole('button', { name: 'Clear filters' }).first().click();
    await expect(page.getByRole('paragraph').filter({ hasText: 'Later item' })).toBeVisible();
    await page.getByRole('button', { name: /^Expires in .*Later item$/ }).click();
    await expect(page.getByRole('dialog', { name: 'Best before' })).toBeVisible();
    await audit(page);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Consumed Soon item' }).click();
    await expect(page.getByText('Marked "Soon item" as consumed')).toBeVisible();
    // Auditing while the button fades back from its busy state reads as low contrast.
    await expect(page.getByRole('button', { name: 'Consumed Soon item' })).toHaveCSS(
      'opacity',
      '1',
    );
    await audit(page);
  }

  // A persistent toast must not cover the dialog's actions.
  await page.getByRole('button', { name: 'Consumed Later item' }).click();
  await page.getByRole('button', { name: 'Add item' }).click();
  const dialog = page.getByRole('dialog');
  const original = page.viewportSize()!;
  // Wide but short screens, where the toaster sits over the bottom of the dialog.
  for (const size of [
    original,
    { width: 915, height: 412 },
    { width: 700, height: 500 },
    { width: 640, height: 400 },
  ]) {
    await page.setViewportSize(size);
    await dialog.getByRole('button', { name: 'Save' }).click({ trial: true });
    await dialog.getByRole('button', { name: 'Cancel' }).click({ trial: true });
  }
  await page.setViewportSize(original);
}
