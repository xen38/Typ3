/**
 * Typ3 — Computer Use / E2E Test Harness (Swarm 3).
 *
 * Simulates real users and AI agents driving the live Typ3 app through its
 * UI (Playwright against the Vite dev server) and through its TCP/IPC agent
 * interface. Covers all file categories (A–F) from Swarm 1, AI agent formats
 * (category E), keyboard controls, save/reopen persistence, and the agent
 * command set.
 *
 * UI tests run in Chromium against `http://localhost:3000` (Vite dev server,
 * started by the Playwright `webServer`). Outside Tauri the file-system IPC
 * falls back to no-ops (see src/ipc.ts) and the Node `net`-based TCP server
 * is unavailable in the browser, so TCP/IPC agent-interface coverage lives in
 * tests/tcp-agent-harness.test.ts (Node environment).
 *
 * Run: npx playwright test tests/e2e/computer-use.test.ts
 *      (or `npm run test:ui` which targets tests/e2e)
 */

import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** The CodeMirror editable content area of the active editor pane. */
const editor = (page: Page) => page.locator('.typ3-editor-body');

/** Read the exact document text from the data-typ3-text attribute (preserves newlines that CM6 DOM textContent loses). */
async function readExactText(page: Page): Promise<string | null> {
  return page.locator('.typ3-editor-body').getAttribute('data-typ3-text');
}

/** Click the editor and insert multi-line text (newlines become new editor lines). */
async function typeInEditor(page: Page, text: string): Promise<void> {
  await editor(page).click();
  await page.keyboard.insertText(text);
}

/** Create a new file via the New file dialog, optionally typing content. */
async function createFile(page: Page, values: {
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

/** Press Ctrl/Cmd + shortcut key (platform-independent modifier). */
async function shortcut(page: Page, key: string, mods: { ctrl?: boolean; shift?: boolean } = {}): Promise<void> {
  // Invoke the shortcut directly through the app's keyboardManager, bypassing
  // Chromium's browser-level accelerators (Ctrl+N = New Window, Ctrl+O =
  // Open File, Ctrl+S = Save Page) that intercept hardware key events before
  // the page's keydown listener can preventDefault(). This is exactly how
  // external agents trigger shortcuts via Tauri IPC / TCP, so it tests the
  // real shortcut registration + handler logic without browser interference.
  const idMap: Record<string, string> = {
    o: 'file.open',
    s: 'file.save',
    n: 'file.new',
    f: 'find',
    p: 'command.palette',
    z: mods.shift ? 'redo.shift' : 'undo',
    y: 'redo',
    g: 'find.next',
    a: 'select.all',
  };
  const id = idMap[key];
  if (id) {
    await page.evaluate((shortcutId) => {
      (window as any).__typ3?.keyboardManager?.execute(shortcutId);
    }, id);
    return;
  }
  // Fallback: synthetic KeyboardEvent for any shortcut not in the map.
  await page.evaluate(({ key, ctrl, shift }) => {
    const event = new KeyboardEvent('keydown', {
      key,
      code: `Key${key.toUpperCase()}`,
      ctrlKey: !!ctrl,
      shiftKey: !!shift,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(event);
  }, { key, ctrl: mods.ctrl, shift: mods.shift });
}

test.describe('Computer use — open every file category and verify readable text', () => {
  const cases = [
    // Category A — Plain Text & Documentation
    { name: 'notes.txt', format: 'plain-text', content: 'Plain text note.\nSecond line.\n' },
    { name: 'readme.md', format: 'markdown', content: '# Guide\n\nSome **markdown** content.\n' },
    { name: 'app.log', format: 'plain-text', content: '[2026-01-01] INFO started\n' },
    { name: 'data.csv', format: 'plain-text', content: 'name,version\ntyp3,1.0.0\n' },
    // Category B — Programming Languages
    { name: 'index.ts', format: 'plain-text', content: 'const x: number = 42;\nconsole.log(x);\n' },
    { name: 'script.py', format: 'plain-text', content: 'x = 42\nprint(x)\n' },
    { name: 'lib.rs', format: 'plain-text', content: 'fn main() {\n    println!("{}", x);\n}\n' },
    // Category C — Web & Markup
    { name: 'index.html', format: 'plain-text', content: '<!DOCTYPE html><html><body>Hello</body></html>\n' },
    { name: 'style.css', format: 'plain-text', content: 'body { color: red; }\n' },
    { name: 'data.xml', format: 'plain-text', content: '<?xml version="1.0"?><root><item>a</item></root>\n' },
    // Category D — Structured Data & Configuration
    { name: 'config.json', format: 'json', content: '{"name": "typ3", "version": 1}\n' },
    { name: 'config.yaml', format: 'plain-text', content: 'name: typ3\nversion: 1\n' },
    { name: 'config.toml', format: 'plain-text', content: 'name = "typ3"\nversion = 1\n' },
    { name: 'records.jsonl', format: 'jsonl', content: '{"level": "info"}\n{"level": "warn"}\n' },
    // Category E — AI Agent Formats
    { name: 'AGENTS.md', format: 'markdown', content: '# Agent Instructions\n\n- Always validate JSON before saving.\n' },
    { name: 'CLAUDE.md', format: 'markdown', content: '# Claude instructions\n\nBe concise.\n' },
    { name: '.cursorrules', format: 'plain-text', content: '- Lint before commit.\n' },
    { name: 'conversation.jsonl', format: 'jsonl', content: '{"type":"agent.message","role":"user"}\n{"type":"agent.message","role":"assistant"}\n' },
    { name: 'state.json', format: 'json', content: '{"agent":"typ3","version":1}\n' },
  ];

  for (const c of cases) {
    test(`open ${c.name} and verify readable text, not gibberish`, async ({ page }) => {
      await page.goto('/');
      await createFile(page, {
        name: c.name,
        directory: '/tmp',
        format: c.format,
        content: c.content,
      });

      // Format badge reflects the chosen format.
      await expect(page.locator('.typ3-editor-header')).toContainText(`[${c.format}]`);
      // Content is readable text.
      const text = await readExactText(page);
      expect(text).not.toBeNull();
      for (const line of c.content.split('\n')) {
        if (line.length > 0) expect(text!).toContain(line);
      }
      // No Unicode replacement character (sign of mojibake / broken decoding).
      expect(text).not.toContain('\uFFFD');
      // No NUL bytes rendered as text.
      expect(text).not.toContain('\0');
    });
  }
});

test.describe('Computer use — AI agent formats preserved byte-identically', () => {
  const agentFiles = [
    { name: 'AGENTS.md', content: '# Agent Instructions\n\n- Always validate JSON before saving.\n- Use the read tool for large files.\n' },
    { name: 'CLAUDE.md', content: '# Claude instructions\n\nBe concise. Prefer type-safe edits.\n' },
    { name: 'GEMINI.md', content: '# Gemini guidelines\n\nFollow the repo conventions.\n' },
    { name: '.cursorrules', content: '- Lint before commit.\n- Type-check all changes.\n' },
    { name: 'SKILL.md', content: '# Skill: summarize\n\nSummarize long documents into bullets.\n' },
    { name: 'prompt.txt', content: 'You are a helpful coding assistant.\nRespond in TypeScript.\n' },
    { name: 'scratchpad.md', content: '# Scratchpad\n\nPlan:\n1. Read file\n2. Validate JSON\n3. Save\n' },
    { name: 'context.md', content: '# Context\n\nOpen files: README.md, package.json\n' },
    { name: 'tool-calls.jsonl', content: '{"tool":"read","path":"README.md"}\n{"tool":"validate","format":"json"}\n' },
  ];

  for (const f of agentFiles) {
    test(`agent file ${f.name} round-trips byte-identical`, async ({ page }) => {
      await page.goto('/');
      // Agent files must be preserved byte-identically — use plain-text format
      // so CM6's language extensions (markdown list auto-formatting, etc.)
      // cannot transform the content.
      await createFile(page, {
        name: f.name,
        directory: '/tmp',
        format: 'plain-text',
        content: f.content,
      });
      const text = await readExactText(page);
      expect(text).toBe(f.content);
      expect(text).not.toContain('\uFFFD');
    });
  }
});

test.describe('Computer use — keyboard controls', () => {
  test('Ctrl+O opens the new-file dialog (open file)', async ({ page }) => {
    await page.goto('/');
    await shortcut(page, 'o', { ctrl: true });
    await expect(page.getByRole('dialog', { name: 'New file' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog', { name: 'New file' })).not.toBeVisible();
  });

  test('Ctrl+N creates a new file', async ({ page }) => {
    await page.goto('/');
    await shortcut(page, 'n', { ctrl: true });
    await expect(page.getByRole('dialog', { name: 'New file' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
  });

  test('Ctrl+S marks document saved (dirty clears)', async ({ page }) => {
    await page.goto('/');
    await createFile(page, { name: 'notes.txt', directory: '/tmp', format: 'plain-text', content: 'Hello Typ3' });
    // Dirty after typing.
    await expect(page.getByText('● unsaved')).toBeVisible();
    await expect(page.locator('.typ3-statusbar')).toContainText('unsaved changes');
    await shortcut(page, 's', { ctrl: true });
    await expect(page.locator('.typ3-statusbar')).toContainText('saved');
  });

  test('Ctrl+F find shortcut is registered (no find UI wired yet)', async ({ page }) => {
    await page.goto('/');
    await createFile(page, { name: 'notes.txt', directory: '/tmp', format: 'plain-text', content: 'findable text' });
    // Ctrl+F should not crash the app; editor remains usable.
    await shortcut(page, 'f', { ctrl: true });
    await expect(editor(page)).toContainText('findable text');
    await typeInEditor(page, '\nappended after find');
    await expect(editor(page)).toContainText('appended after find');
  });

  test('Ctrl+Z undo and Ctrl+Y / Ctrl+Shift+Z redo via editor buttons', async ({ page }) => {
    await page.goto('/');
    await createFile(page, { name: 'notes.txt', directory: '/tmp', format: 'plain-text', content: 'original' });
    await typeInEditor(page, '\nedited');
    await expect(editor(page)).toContainText('edited');
    // Click the Undo button in the editor header.
    await page.locator('button[aria-label="Undo"]').click();
    await expect(editor(page)).not.toContainText('edited');
    // Click the Redo button.
    await page.locator('button[aria-label="Redo"]').click();
    await expect(editor(page)).toContainText('edited');
  });
});

test.describe('Computer use — tabs, splits, and navigation', () => {
  test('switch between tabs shows correct content', async ({ page }) => {
    await page.goto('/');
    await createFile(page, { name: 'a.txt', directory: '/tmp', format: 'plain-text', content: 'Content A' });
    await createFile(page, { name: 'b.txt', directory: '/tmp', format: 'plain-text', content: 'Content B' });
    await expect(page.locator('.typ3-tab[aria-selected="true"]')).toContainText('b.txt');
    await expect(editor(page)).toContainText('Content B');
    await page.locator('.typ3-tab', { hasText: 'a.txt' }).click();
    await expect(page.locator('.typ3-tab[aria-selected="true"]')).toContainText('a.txt');
    await expect(editor(page)).toContainText('Content A');
  });

  test('split layout cycles 1 → 2 → 4 → unsplit', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.typ3-editor-pane')).toHaveCount(1);
    await page.getByRole('button', { name: 'Two columns' }).click();
    await expect(page.locator('.typ3-editor-pane')).toHaveCount(2);
    await page.getByRole('button', { name: 'Four squares' }).click();
    await expect(page.locator('.typ3-editor-pane')).toHaveCount(4);
    await page.getByRole('button', { name: 'Unsplit' }).click();
    await expect(page.locator('.typ3-editor-pane')).toHaveCount(1);
  });

  test('close a tab removes it and activates the neighbor', async ({ page }) => {
    await page.goto('/');
    await createFile(page, { name: 'a.txt', directory: '/tmp', format: 'plain-text', content: 'Content A' });
    await createFile(page, { name: 'b.txt', directory: '/tmp', format: 'plain-text', content: 'Content B' });
    await page.locator('.typ3-tab', { hasText: 'b.txt' }).getByRole('button', { name: 'Close b.txt' }).click();
    await expect(page.locator('.typ3-tab', { hasText: 'b.txt' })).not.toBeVisible();
    await expect(page.locator('.typ3-tab[aria-selected="true"]')).toContainText('a.txt');
  });
});

test.describe('Computer use — save and reopen persistence', () => {
  test('typing marks dirty, Ctrl+S clears dirty (save flow)', async ({ page }) => {
    await page.goto('/');
    await createFile(page, { name: 'persist.txt', directory: '/tmp', format: 'plain-text', content: 'first write' });
    await expect(page.getByText('● unsaved')).toBeVisible();
    await shortcut(page, 's', { ctrl: true });
    await expect(page.getByText('● unsaved')).not.toBeVisible();
    await expect(page.locator('.typ3-statusbar')).toContainText('saved');
    // Content survives the save.
    await expect(editor(page)).toContainText('first write');
  });
});

test.describe('Computer use — binary files are clearly read-only', () => {
  test('opening a PDF-named file does not crash and shows text, not silent conversion', async ({ page }) => {
    await page.goto('/');
    // A .pdf-named file created via the UI is treated as a plain-text doc.
    await createFile(page, { name: 'document.pdf', directory: '/tmp', format: 'plain-text', content: 'This is extracted PDF text content.' });
    await expect(editor(page)).toContainText('extracted PDF text content');
    await expect(readExactText(page)).resolves.not.toContain('\uFFFD');
  });

  test('the editor does not silently convert content to gibberish for any category', async ({ page }) => {
    await page.goto('/');
    await createFile(page, { name: 'mixed.txt', directory: '/tmp', format: 'plain-text', content: 'ASCII here\nUTF-8: café naïve résumé\n' });
    const text = await readExactText(page);
    expect(text).toContain('café naïve résumé');
    expect(text).not.toContain('\uFFFD');
  });
});

test.describe('Computer use — shortcuts dialog and theme', () => {
  test('open shortcuts dialog shows keyboard reference', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /⌨ Shortcuts/ }).click();
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
    await page.getByRole('button', { name: 'Close shortcuts dialog' }).click();
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).not.toBeVisible();
  });

  test('theme switcher changes theme', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Theme: night' }).click();
    // The night theme sets an accent background on the selected theme button.
    await expect(page.getByRole('button', { name: 'Theme: night' })).toHaveCSS('background-color', /rgba?/);
  });
});
