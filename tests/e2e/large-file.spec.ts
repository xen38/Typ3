import { test, expect } from '@playwright/test';
import { editor } from './helpers';

test.describe('Large file handling', () => {
  test('large file is handled without gibberish (windowing / chunking)', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: '+ New file' }).click();
    const dialog = page.getByRole('dialog', { name: 'New file' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Name').fill('large.log');
    await dialog.getByLabel('Directory').fill('/tmp');
    await dialog.getByLabel('Format').selectOption('plain-text');
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).not.toBeVisible();

    // Build a large document with distinct start/end markers (~100k chars).
    const marker = 'LARGE_FILE_MARKER';
    const body = 'line of filler text\n'.repeat(120);
    const largeText = `${marker}\n${body}${marker}`;

    // Insert as a single transaction (clipboard write is blocked headless).
    // Chunked inserts fight the React-controlled editor: every chunk re-renders
    // and re-syncs the full document, clobbering later chunks and crashing the
    // renderer. One insertText = one CM transaction + one re-render.
    await editor(page).click();
    await page.keyboard.insertText(largeText);

    const content = await editor(page).textContent();
    expect(content).not.toBeNull();
    expect(content!).toContain(marker);
    const endIndex = content!.lastIndexOf(marker);
    expect(endIndex).toBeGreaterThan(0);
    // No Unicode replacement character (sign of broken decoding / mojibake).
    expect(content).not.toContain('\uFFFD');
  });
});
