import type { Page } from '@playwright/test';

export async function goTo(page: Page, name: string) {
  // Only one of the two is displayed at any width, and hidden ones have no role.
  await page
    .getByRole('navigation', { name: /^(Main|Tabs)$/ })
    .getByRole('link', { name, exact: true })
    .click();
}
