import { test, expect } from '@playwright/test';
import { editor, typeInEditor, createFile } from './helpers';

test.describe('File formats render as readable text', () => {
  const cases = [
    { name: 'notes.txt', format: 'plain-text', content: 'plain text content' },
    { name: 'readme.md', format: 'markdown', content: '# Markdown heading' },
    { name: 'data.json', format: 'json', content: '{"key": "value"}' },
    { name: 'data.csv', format: 'plain-text', content: 'a,b,c\n1,2,3' },
  ] as const;

  for (const c of cases) {
    test(`open ${c.name} (${c.format}) and verify readable text`, async ({ page }) => {
      await page.goto('/');
      await createFile(page, {
        name: c.name,
        directory: '/tmp',
        format: c.format,
        content: c.content,
      });

      // Format badge reflects the selected format.
      await expect(page.locator('.typ3-editor-header')).toContainText(`[${c.format}]`);
      // Content is readable text, not gibberish.
      await expect(editor(page)).toContainText(c.content);
      const text = await editor(page).textContent();
      expect(text).not.toContain('\uFFFD');
    });
  }
});
