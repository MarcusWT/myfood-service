import { expect, test } from '@playwright/test';
import { goTo } from './helpers';

test('register, add item, see alert, mark consumed, logout', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto('/register');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('password123');
  await page.getByRole('button', { name: /register|sign up|create/i }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  await goTo(page, 'Inventory');
  await expect(page.getByRole('heading', { name: 'Inventory' })).toBeVisible();
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Name').fill('Yogurt');
  await page.getByLabel('Quantity').fill('2');
  const tomorrow = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel('Best before').fill(tomorrow);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Yogurt').first()).toBeVisible();

  const expiry = page.getByRole('button', { name: /^Expires .*Yogurt$/ });
  if (test.info().project.use.hasTouch) await expiry.tap();
  else await expiry.click();
  await expect(page.getByRole('dialog', { name: 'Best before' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await goTo(page, 'Alerts');
  await expect(page.getByText('Yogurt').first()).toBeVisible();
  await expect(page.getByText(/Expires (in|tomorrow)/)).toBeVisible();

  await goTo(page, 'Inventory');
  const main = page.locator('#main-content');
  const consume = page.getByRole('button', { name: 'Consumed Yogurt' });
  const undo = page.getByRole('button', { name: 'Undo marking Yogurt as consumed' });
  await consume.click();
  await expect(main.getByText('Yogurt')).toHaveCount(0);
  if (test.info().project.use.hasTouch) {
    await undo.click();
  } else {
    await page.keyboard.press('Alt+KeyT');
    await page.keyboard.press('Tab');
    await undo.focus();
    await page.keyboard.press('Enter');
  }
  await expect(consume).toBeVisible();
  await consume.click();
  await expect(main.getByText('Yogurt')).toHaveCount(0);

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
});
