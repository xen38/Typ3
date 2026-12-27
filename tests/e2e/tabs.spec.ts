import { test, expect } from '@playwright/test';
import { editor, typeInEditor, createFile } from './helpers';

test.describe('Tab switching', () => {
  test('switch between tabs shows the correct content for each', async ({ page }) => {
    await page.goto('/');

    await createFile(page, { name: 'a.txt', directory: '/tmp', format: 'plain-text', content: 'Content A' });
    await createFile(page, { name: 'b.txt', directory: '/tmp', format: 'plain-text', content: 'Content B' });

    // Both tabs present; the most recently created is active.
    await expect(page.locator('.typ3-tab', { hasText: 'a.txt' })).toBeVisible();
    await expect(page.locator('.typ3-tab', { hasText: 'b.txt' })).toBeVisible();
    await expect(page.locator('.typ3-tab[aria-selected="true"]')).toHaveText('b.txt');
    await expect(editor(page)).toContainText('Content B');

    // Switch back to the first tab.
    await page.locator('.typ3-tab', { hasText: 'a.txt' }).click();
    await expect(page.locator('.typ3-tab[aria-selected="true"]')).toHaveText('a.txt');
    await expect(editor(page)).toContainText('Content A');
    await expect(editor(page)).not.toContainText('Content B');
  });

  test('close a tab removes it and activates the neighbor', async ({ page }) => {
    await page.goto('/');

    await createFile(page, { name: 'a.txt', directory: '/tmp', format: 'plain-text', content: 'Content A' });
    await createFile(page, { name: 'b.txt', directory: '/tmp', format: 'plain-text', content: 'Content B' });

    const firstId = page.locator('.typ3-tab', { hasText: 'a.txt' });
    await page.locator('.typ3-tab', { hasText: 'b.txt' }).getByRole('button', { name: 'Close b.txt' }).click();

    await expect(page.locator('.typ3-tab', { hasText: 'b.txt' })).not.toBeVisible();
    await expect(page.locator('.typ3-tab[aria-selected="true"]')).toHaveText('a.txt');
    await expect(editor(page)).toContainText('Content A');
  });
});
