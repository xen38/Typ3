import { expect } from '@playwright/test';
import type { Page, Locator } from '@playwright/test';

/** The CodeMirror editable content area inside the active editor pane. */
export function editor(page: Page): Locator {
  return page.locator('.typ3-editor-body .cm-content');
}

/** Click the editor and insert text into it, line by line (newlines become Enter). */
export async function typeInEditor(page: Page, text: string): Promise<void> {
  await editor(page).click();
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (i > 0) {
      await page.keyboard.press('Enter');
      // React re-renders on line split and can steal focus; refocus the editor.
      await editor(page).click();
    }
    await page.keyboard.insertText(lines[i]!);
  }
}

/** Create a new file via the Sidebar "New file" dialog and optionally type content. */
export async function createFile(page: Page, values: {
  name: string;
  directory: string;
  format: string;
  content?: string;
}): Promise<void> {
  await page.getByRole('button', { name: '+ New file' }).click();
  const dialog = page.getByRole('dialog', { name: 'New file' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Name').fill(values.name);
  await dialog.getByLabel('Directory').fill(values.directory);
  await dialog.getByLabel('Format').selectOption(values.format);
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('.typ3-tab', { hasText: values.name })).toBeVisible();
  if (values.content !== undefined) {
    await typeInEditor(page, values.content);
  }
}
