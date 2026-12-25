import { expect, test, type Locator, type Page } from '@playwright/test';
import { goTo } from './helpers';

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium', 'mobile layout only');
  await page.goto('/register');
  await page.getByLabel('Email').fill(`dialog-${Date.now()}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('password123');
  await page.getByRole('button', { name: /register|sign up|create/i }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await goTo(page, 'Inventory');
  await page.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

const parts = (page: Page) => {
  const dialog = page.getByRole('dialog');
  return {
    dialog,
    body: dialog.locator('[data-slot="dialog-body"]'),
    save: dialog.getByRole('button', { name: 'Save' }),
    cancel: dialog.getByRole('button', { name: 'Cancel' }),
    close: dialog.getByRole('button', { name: 'Close' }),
  };
};

// Waits for the open animation, which scales the popup and skews measurements.
async function settled(dialog: Locator) {
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
}

async function expectActionsVisible(page: Page) {
  const { dialog, save, cancel, close } = parts(page);
  await settled(dialog);
  for (const button of [save, cancel, close]) {
    await expect(button).toBeInViewport({ ratio: 1 });
  }
}

test('Save and Cancel are visible without scrolling', async ({ page }) => {
  await expectActionsVisible(page);
});

test('actions stay put at keyboard-like height', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 450 });
  const { body, save } = parts(page);
  await expectActionsVisible(page);
  expect(await body.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);

  const before = await save.boundingBox();
  await body.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  expect(await body.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await save.boundingBox()).toEqual(before);
  await expectActionsVisible(page);
});

test('focused fields are never hidden behind the footer', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 450 });
  const { dialog, body } = parts(page);
  await settled(dialog);
  await dialog.getByLabel('Name').focus();

  const visited: string[] = [];
  for (let i = 0; i < 20; i++) {
    const { id, inside } = await body.evaluate((el) => {
      const field = document.activeElement!;
      const outer = el.getBoundingClientRect();
      const box = field.getBoundingClientRect();
      return {
        id: field.id,
        inside: el.contains(field) && box.top >= outer.top - 1 && box.bottom <= outer.bottom + 1,
      };
    });
    expect(inside, `focused element "${id}" is within the field area`).toBe(true);
    visited.push(id);
    if (id === 'notes') break;
    await page.keyboard.press('Tab');
  }
  expect(visited).toContain('notes');
});

test('validation focuses the first invalid field', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 450 });
  const { dialog, body, save } = parts(page);
  await settled(dialog);
  await body.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await save.click();
  await expect(dialog.getByLabel('Name')).toBeFocused();
  await expect(dialog.getByLabel('Name')).toBeInViewport({ ratio: 1 });
});

test('Save is reachable on a very short screen', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 320 });
  const { dialog, save } = parts(page);
  await settled(dialog);
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport({ ratio: 1 });
  await save.click();
  await expect(dialog.getByLabel('Name')).toBeFocused();
});

test('actions are visible when editing an item', async ({ page }) => {
  const { dialog, save } = parts(page);
  await dialog.getByLabel('Name').fill('Yogurt');
  await dialog.getByLabel('Quantity').fill('2');
  await dialog.getByRole('button', { name: '+1 week' }).click();
  await save.click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: 'More actions for Yogurt' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(dialog.getByRole('heading', { name: 'Edit item' })).toBeVisible();
  await expectActionsVisible(page);
});
