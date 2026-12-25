import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { goTo } from './helpers';

// The API is mocked, so no account is registered against the auth rate limit.
const ITEMS = Array.from({ length: 20 }, (_, i) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + 10 + i);
  const bestBefore = date.toISOString();
  return {
    id: String(i),
    userId: 'u',
    name: `Item ${i}`,
    quantity: 1,
    unit: 'UNITS',
    location: 'FRIDGE',
    category: 'DAIRY',
    bestBefore,
    addedAt: bestBefore,
    updatedAt: bestBefore,
    version: 1,
  };
});

let disposed: string[];

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium', 'mobile layout only');
  disposed = [];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => sessionStorage.setItem('myfood.token', 't'));
  await page.route('**/api/v1/**', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/v1/auth/me', (route) =>
    route.fulfill({ json: { id: 'u', email: 'a@b.com' } }),
  );
  await page.route('**/api/v1/shopping/summary', (route) =>
    route.fulfill({ json: { generatedAt: null, totalItems: 0, byCategory: {} } }),
  );
  await page.route('**/api/v1/stats/waste', (route) =>
    route.fulfill({
      json: {
        from: ITEMS[0]!.bestBefore,
        to: ITEMS[0]!.bestBefore,
        totals: { consumed: 1, discarded: 0, total: 1, wasteRate: 0 },
        byCategory: [],
        byMonth: [],
      },
    }),
  );
  await page.route(/\/api\/v1\/food-items(\?|$)/, (route) => {
    const data = ITEMS.filter((i) => !disposed.includes(i.id));
    return route.fulfill({ json: { data, total: 45, page: 1, limit: 20 } });
  });
  await page.route('**/api/v1/food-items/*/dispose', (route) => {
    const id = route.request().url().split('/').at(-2)!;
    disposed.push(id);
    return route.fulfill({ json: ITEMS[Number(id)] });
  });
  await page.goto('/inventory');
  await expect(page.locator('li[data-item-id]')).toHaveCount(ITEMS.length);
});

const tabs = (page: Page) => page.getByRole('navigation', { name: 'Tabs' });
const addButton = (page: Page) => page.getByRole('button', { name: 'Add item' });
const toast = (page: Page) => page.locator('[data-sonner-toast]').first();

async function box(locator: Locator) {
  return (await locator.boundingBox())!;
}

/** Playwright has no swipe gesture, and only real touch input honours `touch-action`. */
async function drag(page: Page, from: Locator, dx: number, dy: number) {
  const { x, y, width, height } = await box(from);
  const start = { x: x + width / 2, y: y + height / 2 };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: start.x + (dx * i) / 10, y: start.y + (dy * i) / 10 }],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

test('the Add button floats above the tab bar on every page', async ({ page }) => {
  for (const name of ['Dashboard', 'Inventory', 'Alerts', 'Shopping', 'Recipes']) {
    await goTo(page, name);
    await expect(tabs(page).getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
    await expect(addButton(page)).toBeInViewport({ ratio: 1 });
    const add = await box(addButton(page));
    const bar = await box(tabs(page));
    expect(add.y + add.height).toBeLessThanOrEqual(bar.y);
    expect(bar.y + bar.height).toBe(page.viewportSize()!.height);
  }
});

test('pagination and toasts are not covered', async ({ page }) => {
  const scrollDown = () => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const next = page.getByRole('button', { name: 'Next' });
  await scrollDown();
  await next.click({ trial: true });

  await page.getByRole('button', { name: 'Consumed Item 0' }).click();
  await expect(toast(page)).toBeVisible();
  await scrollDown();
  await next.click({ trial: true });
  await addButton(page).click({ trial: true });
  const t = await box(toast(page));
  expect(t.y + t.height).toBeLessThanOrEqual((await box(addButton(page))).y);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
});

test('the bars step aside while typing and sit under the filter sheet', async ({ page }) => {
  await page.getByRole('searchbox', { name: 'Search' }).focus();
  await expect(tabs(page)).toBeHidden();
  await expect(addButton(page)).toBeHidden();
  await page.getByRole('searchbox', { name: 'Search' }).blur();
  await expect(tabs(page)).toBeVisible();

  await page.getByRole('button', { name: 'Filters' }).click();
  const sheet = page.getByRole('dialog', { name: 'Filters' });
  // Fails if the tab bar or Add button is on top of the sheet's buttons.
  await sheet.getByRole('button', { name: /^Show/ }).click({ trial: true });
  const onTop = await page.evaluate(() =>
    ['tab-bar', 'add-item'].map((slot) => {
      const el = document.querySelector(`[data-slot="${slot}"]`)!;
      const { x, y, width, height } = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    }),
  );
  expect(onTop).toEqual([false, false]);
});

test('a sideways swipe disposes, a vertical one scrolls', async ({ page }) => {
  const row = (i: number) => page.locator(`li[data-item-id="${i}"] p`).first();

  await drag(page, row(3), 0, -200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect(disposed).toEqual([]);
  await page.evaluate(() => window.scrollTo(0, 0));

  await drag(page, row(0), 200, 10);
  await expect(page.getByText('Marked "Item 0" as consumed')).toBeVisible();
  await drag(page, row(1), -200, 10);
  await expect(page.getByText('Marked "Item 1" as discarded')).toBeVisible();
  expect(disposed).toEqual(['0', '1']);
});
