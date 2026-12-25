import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// The API is mocked, so no account is registered against the auth rate limit.
const ITEMS = (
  [
    ['Milk', -2, 'DAIRY', 'FRIDGE'],
    ['Chicken thighs', 0, 'MEAT', 'FRIDGE'],
    ['Spinach', 2, 'VEGETABLES', 'FRIDGE'],
    ['Greek yogurt', 5, 'DAIRY', 'FRIDGE'],
    ['Peas', 40, 'FROZEN', 'FREEZER'],
    ['Salmon fillets', 60, 'SEAFOOD', 'FREEZER'],
    ['Basmati rice', 200, 'GRAINS', 'PANTRY'],
    ['Tomato ketchup', 300, 'CONDIMENTS', 'PANTRY'],
  ] as const
).map(([name, days, category, location], i) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  const bestBefore = date.toISOString();
  return {
    id: String(i),
    userId: 'u',
    name,
    quantity: 2,
    unit: 'UNITS',
    location,
    category,
    bestBefore,
    addedAt: bestBefore,
    updatedAt: bestBefore,
    version: 1,
    ...(i === 2 ? { minimumQuantity: 5 } : {}),
  };
});

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => sessionStorage.setItem('myfood.token', 't'));
  await page.route('**/api/v1/auth/me', (route) =>
    route.fulfill({ json: { id: 'u', email: 'a@b.com' } }),
  );
  await page.route(/\/api\/v1\/food-items(\?|$)/, (route) => {
    const location = new URL(route.request().url()).searchParams.get('location');
    const data = ITEMS.filter((i) => !location || i.location === location);
    return route.fulfill({ json: { data, total: data.length, page: 1, limit: 20 } });
  });
  await page.goto('/inventory');
  await expect(page.locator('li[data-item-id]')).toHaveCount(ITEMS.length);
});

async function check(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
}

const setTheme = async (page: Page, theme: string) => {
  await page.evaluate((t) => localStorage.setItem('myfood.theme', t), theme);
  await page.reload();
  await expect(page.locator('li[data-item-id]').first()).toBeVisible();
};

test('eight items fit on a desktop screen', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop density');
  for (const row of await page.locator('li[data-item-id]').all()) {
    await expect(row).toBeInViewport({ ratio: 1 });
  }
});

test('list, grid and grouping are accessible in both themes and persist', async ({
  page,
}, testInfo) => {
  test.slow();
  const mobile = testInfo.project.name === 'mobile-chromium';
  const controls = () => (mobile ? page.getByRole('dialog', { name: 'Filters' }) : page);
  const choose = async (view: string, group: string) => {
    if (mobile) await page.getByRole('button', { name: /^Filters/ }).click();
    await controls().getByRole('button', { name: view }).click();
    await controls().getByLabel('Group by').selectOption(group);
    if (mobile) await controls().getByRole('button', { name: /^Show/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // Changing the page size dims the previous results until the new ones arrive.
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(page.locator('#main-content .transition-opacity')).toHaveCSS('opacity', '1');
  };

  for (const theme of ['light', 'dark']) {
    await setTheme(page, theme);
    for (const view of ['List view', 'Grid view']) {
      for (const group of ['none', 'expiry', 'location']) {
        await choose(view, group);
        await check(page);
      }
    }
  }
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pantry (2)' })).toBeVisible();
  if (mobile) {
    await page.setViewportSize({ width: 320, height: 640 });
    await check(page);
  }
});

test('filters live in a bottom sheet on mobile', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium', 'mobile layout only');
  await expect(page.getByLabel('Category')).toBeHidden();
  for (const theme of ['light', 'dark']) {
    await setTheme(page, theme);
    await page.getByRole('button', { name: /^Filters/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Filters' });
    await expect(sheet.getByLabel('Category')).toBeVisible();
    await check(page);
    const freezer = sheet.getByRole('button', { name: 'Freezer' });
    if ((await freezer.getAttribute('aria-pressed')) !== 'true') await freezer.click();
    await sheet.getByRole('button', { name: 'Show 2 items' }).click();
    await expect(page.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Remove filter: Location: Freezer' }),
    ).toBeVisible();
    await check(page);
  }
});
