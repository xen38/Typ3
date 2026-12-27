import { test, expect } from '@playwright/test';
import { editor, typeInEditor, createFile } from './helpers';

test.describe('Typ3 app shell', () => {
  test('loads and shows the app title with an editor area', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.typ3-app-name')).toHaveText('Typ3');
    await expect(page.locator('.typ3-editor-pane')).toBeVisible();
  });

  test('create a new file, write text, content displays correctly and dirty shows', async ({ page }) => {
    await page.goto('/');

    await createFile(page, {
      name: 'notes.txt',
      directory: '/tmp',
      format: 'plain-text',
    });

    // The active tab is the new file.
    await expect(page.locator('.typ3-tab[aria-selected="true"]')).toContainText('notes.txt');
    // Format badge on the active editor pane.
    await expect(page.locator('.typ3-editor-header')).toContainText('[plain-text]');

    // Type into the editor: content should display correctly (not gibberish).
    await typeInEditor(page, 'Hello Typ3\nThis is a test file.');
    await expect(editor(page)).toContainText('Hello Typ3');
    await expect(editor(page)).toContainText('This is a test file.');

    // Unsaved edits should mark the document dirty.
    await expect(page.getByText('● unsaved')).toBeVisible();
  });

  test('content is readable text, not replacement characters / gibberish', async ({ page }) => {
    await page.goto('/');
    await createFile(page, {
      name: 'readme.md',
      directory: '/tmp',
      format: 'markdown',
      content: '# Typ3\nReadable text content here.',
    });

    const content = await editor(page).textContent();
    expect(content).toContain('# Typ3');
    expect(content).toContain('Readable text content here.');
    // No Unicode replacement character (sign of mojibake / broken decoding).
    expect(content).not.toContain('\uFFFD');
  });
});
