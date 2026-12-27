import { test, expect } from '@playwright/test';

test.describe('Split / resize layout', () => {
  test('switch between 1, 2, and 4 column layouts', async ({ page }) => {
    await page.goto('/');

    // Starts with a single column.
    await expect(page.locator('.typ3-editor-pane')).toHaveCount(1);

    await page.getByRole('button', { name: 'Two columns' }).click();
    await expect(page.locator('.typ3-editor-pane')).toHaveCount(2);

    await page.getByRole('button', { name: 'Four squares' }).click();
    await expect(page.locator('.typ3-editor-pane')).toHaveCount(4);

    await page.getByRole('button', { name: 'Unsplit' }).click();
    await expect(page.locator('.typ3-editor-pane')).toHaveCount(1);
  });
});
