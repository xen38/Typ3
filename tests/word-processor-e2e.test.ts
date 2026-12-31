/**
 * Word processor E2E tests for Typ3's PDF/DOCX edit support.
 *
 * Covers the full word processor workflow:
 *   • Create multiple PDF/DOCX documents on disk
 *   • Open each through AgentApiImpl (lossy text extraction via handlers)
 *   • Edit text multiple times (insert, replace, append)
 *   • Save back through AgentApiImpl (lossy regeneration via handlers)
 *   • Reuse saved documents (re-open, verify edits persist)
 *   • TCP read-only enforcement: AgentInterface.open_file/write_content reject binaries
 *   • Version tracking across edits
 *
 * Runs in Node environment (pdf-parse/pdf-lib/mammoth/docx need Node).
 */
// @vitest-environment node

import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import os from 'os';
import path from 'path';
import { promises as fs } from 'fs';

import { AgentInterface } from '@/agent/agent-interface';
import { AgentApiImpl } from '@/agent/agent-api';
import { NodeFileIO } from '@/io/node-fs';
import type { FileIO } from '@/io/contracts';
import { pdfHandler } from '@/registry/pdf-handler';
import { docxHandler } from '@/registry/docx-handler';
import { detectFormat } from '@/registry/detection';

/** ── Helpers to build real PDF/DOCX fixtures on disk ─────────────────── */

async function makePdf(filePath: string, text: string): Promise<void> {
  const { PDFDocument } = require('pdf-lib');
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([600, 800]);
  page.drawText(text, { x: 50, y: 700, size: 12 });
  await fs.writeFile(filePath, Buffer.from(await pdf.save()));
}

async function makeDocx(filePath: string, text: string): Promise<void> {
  const { Document, Packer, Paragraph, TextRun } = require('docx');
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [new Paragraph({ children: [new TextRun({ text })] })],
      },
    ],
  });
  await fs.writeFile(filePath, Buffer.from(await Packer.toBuffer(doc)));
}

let testDir: string;

beforeEach(async () => {
  testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-wp-'));
});

afterEach(async () => {
  await fs.rm(testDir, { recursive: true, force: true });
});

function makeApiIo(): { api: AgentApiImpl; io: FileIO; iface: AgentInterface } {
  const io = new NodeFileIO();
  const api = new AgentApiImpl(io);
  const iface = new AgentInterface(api, io);
  return { api, io, iface };
}

/* ── PDF word processor workflow (via AgentApiImpl lower-level API) ───── */

describe('Word processor — PDF create / edit / save / reuse', () => {
  it('opens a PDF through AgentAPI, extracts text, edits, saves back, and preserves the edit', async () => {
    const pdfPath = path.join(testDir, 'document.pdf');
    await makePdf(pdfPath, 'Original PDF content.\n');

    const { api } = makeApiIo();

    // Open via AgentAPI → extracts text via pdfHandler (lossy extraction).
    const open = await api.execute({
      type: 'openDocument',
      input: { path: pdfPath },
    });
    expect(open.ok).toBe(true);
    expect((open as { text?: string }).text).toContain('Original PDF content');
    expect((open as { formatId?: string }).formatId).toBe('pdf');
    const docId = open.docId as string;
    const v1 = open.version as number;

    // Edit #1: insert text at end.
    const currentText1 = (open as { text?: string }).text ?? '';
    const edit1 = await api.execute({
      type: 'insert',
      input: { docId, offset: currentText1.length, text: ' Edited line 1.\n', expectedVersion: v1 },
    });
    expect(edit1.ok).toBe(true);
    const v2 = edit1.version as number;
    expect(v2).toBeGreaterThan(v1);

    // Edit #2: replace a range at the start.
    const edit2 = await api.execute({
      type: 'replaceRange',
      input: {
        docId,
        range: { start: 0, end: 'Original'.length },
        text: 'Revised',
        expectedVersion: v2,
      },
    });
    expect(edit2.ok).toBe(true);

    // Save back → regenerates PDF via pdfHandler (lossy regeneration).
    const saved = await api.execute({
      type: 'saveDocument',
      input: { docId, path: pdfPath, expectedVersion: edit2.version as number },
    });
    expect(saved.ok).toBe(true);

    // Re-open from disk → verify the regenerated PDF contains the edited text.
    const bytes = await fs.readFile(pdfPath);
    const reExtracted = await pdfHandler.extract(new Uint8Array(bytes));
    expect(reExtracted).toContain('Revised');
    expect(reExtracted).toContain('Edited line 1');
    expect(reExtracted).not.toContain('Original PDF content');
  }, 60000);

  it('supports multiple PDF documents open simultaneously', async () => {
    const pdfA = path.join(testDir, 'a.pdf');
    const pdfB = path.join(testDir, 'b.pdf');
    await makePdf(pdfA, 'Document A content.\n');
    await makePdf(pdfB, 'Document B content.\n');

    const { api } = makeApiIo();

    const openA = await api.execute({ type: 'openDocument', input: { path: pdfA } });
    expect(openA.ok).toBe(true);
    expect((openA as { text?: string }).text).toContain('Document A');

    const openB = await api.execute({ type: 'openDocument', input: { path: pdfB } });
    expect(openB.ok).toBe(true);
    expect((openB as { text?: string }).text).toContain('Document B');

    const docIdA = openA.docId as string;
    const editA = await api.execute({
      type: 'insert',
      input: {
        docId: docIdA,
        offset: ((openA as { text?: string }).text ?? '').length,
        text: ' — edited in A.\n',
        expectedVersion: openA.version as number,
      },
    });
    expect(editA.ok).toBe(true);

    const docB = api.get(openB.docId as string);
    expect(docB?.text).toContain('Document B');
    expect(api.size).toBe(2);
  });

  it('tracks versions across multiple edits on a PDF', async () => {
    const pdfPath = path.join(testDir, 'versioned.pdf');
    await makePdf(pdfPath, 'Start.\n');

    const { api } = makeApiIo();
    const open = await api.execute({ type: 'openDocument', input: { path: pdfPath } });
    expect(open.ok).toBe(true);
    const docId = open.docId as string;
    let version = open.version as number;

    for (let i = 0; i < 5; i += 1) {
      const currentDoc = api.get(docId)!;
      const edited = await api.execute({
        type: 'insert',
        input: {
          docId,
          offset: currentDoc.text.length,
          text: `edit ${i}.\n`,
          expectedVersion: version,
        },
      });
      expect(edited.ok).toBe(true);
      version = edited.version as number;
    }

    expect(version).toBe((open.version as number) + 5);
  });
});

/* ── DOCX word processor workflow (via AgentApiImpl lower-level API) ──── */

describe('Word processor — DOCX create / edit / save / reuse', () => {
  it('opens a DOCX through AgentAPI, extracts text, edits, saves back, and preserves the edit', async () => {
    const docxPath = path.join(testDir, 'document.docx');
    await makeDocx(docxPath, 'Original DOCX content.\n');

    const { api } = makeApiIo();

    const open = await api.execute({ type: 'openDocument', input: { path: docxPath } });
    expect(open.ok).toBe(true);
    expect((open as { text?: string }).text).toContain('Original DOCX content');
    expect((open as { formatId?: string }).formatId).toBe('docx');
    const docId = open.docId as string;
    const v1 = open.version as number;

    const edit = await api.execute({
      type: 'replaceRange',
      input: {
        docId,
        range: { start: 0, end: ((open as { text?: string }).text ?? '').length },
        text: 'Revised DOCX content.\nAppended line.\n',
        expectedVersion: v1,
      },
    });
    expect(edit.ok).toBe(true);

    const saved = await api.execute({
      type: 'saveDocument',
      input: { docId, path: docxPath, expectedVersion: edit.version as number },
    });
    expect(saved.ok).toBe(true);

    const bytes = await fs.readFile(docxPath);
    const reExtracted = await docxHandler.extract(new Uint8Array(bytes));
    expect(reExtracted).toContain('Revised DOCX content');
    expect(reExtracted).toContain('Appended line');
    expect(reExtracted).not.toContain('Original DOCX content');
  });

  it('supports multiple DOCX documents open simultaneously', async () => {
    const docxA = path.join(testDir, 'alpha.docx');
    const docxB = path.join(testDir, 'beta.docx');
    await makeDocx(docxA, 'Alpha document.\n');
    await makeDocx(docxB, 'Beta document.\n');

    const { api } = makeApiIo();

    const openA = await api.execute({ type: 'openDocument', input: { path: docxA } });
    expect(openA.ok).toBe(true);

    const openB = await api.execute({ type: 'openDocument', input: { path: docxB } });
    expect(openB.ok).toBe(true);

    expect(api.size).toBe(2);

    const docIdA = openA.docId as string;
    const docIdB = openB.docId as string;
    await api.execute({
      type: 'insert',
      input: {
        docId: docIdA,
        offset: ((openA as { text?: string }).text ?? '').length,
        text: ' — alpha edited.\n',
        expectedVersion: openA.version as number,
      },
    });
    await api.execute({
      type: 'insert',
      input: {
        docId: docIdB,
        offset: ((openB as { text?: string }).text ?? '').length,
        text: ' — beta edited.\n',
        expectedVersion: openB.version as number,
      },
    });

    const savedA = await api.execute({
      type: 'saveDocument',
      input: { docId: docIdA, path: docxA, expectedVersion: (openA.version as number) + 1 },
    });
    expect(savedA.ok).toBe(true);

    const savedB = await api.execute({
      type: 'saveDocument',
      input: { docId: docIdB, path: docxB, expectedVersion: (openB.version as number) + 1 },
    });
    expect(savedB.ok).toBe(true);
  });

  it('empty-text DOCX regeneration produces a valid buffer', async () => {
    const regenerated = await docxHandler.regenerate('');
    expect(regenerated.length).toBeGreaterThan(0);
    const extracted = await docxHandler.extract(regenerated);
    expect(typeof extracted).toBe('string');
  });
});

/* ── TCP read-only enforcement for binaries (via AgentInterface) ──────── */

describe('Word processor — TCP read-only enforcement for PDF/DOCX', () => {
  it('rejects open_file on a PDF via the agent interface', async () => {
    const pdfPath = path.join(testDir, 'readonly.pdf');
    await makePdf(pdfPath, 'Should not open for editing.\n');

    const { iface } = makeApiIo();

    const open = await iface.openFile(pdfPath);
    expect(open.success).toBe(false);
    expect(open.error).toMatch(/binary|read-only/i);

    const read = await iface.readContent(pdfPath);
    expect(read.success).toBe(true);
  });

  it('rejects write_content on a PDF and a DOCX', async () => {
    const pdfPath = path.join(testDir, 'w.pdf');
    const docxPath = path.join(testDir, 'w.docx');
    await makePdf(pdfPath, 'PDF content.\n');
    await makeDocx(docxPath, 'DOCX content.\n');

    const { iface } = makeApiIo();

    const writePdf = await iface.writeContent(pdfPath, 'attempted overwrite');
    expect(writePdf.success).toBe(false);
    expect(writePdf.error).toContain('read-only');

    const writeDocx = await iface.writeContent(docxPath, 'attempted overwrite');
    expect(writeDocx.success).toBe(false);
    expect(writeDocx.error).toContain('read-only');

    const pdfDisk = await fs.readFile(pdfPath, 'utf8');
    const docxDisk = await fs.readFile(docxPath, 'utf8');
    expect(pdfDisk.length).toBeGreaterThan(0);
    expect(docxDisk.length).toBeGreaterThan(0);
  });

  it('saveDocument through AgentAPI bypasses TCP read-only for lossy binary save-back', async () => {
    const pdfPath = path.join(testDir, 'lossy.pdf');
    await makePdf(pdfPath, 'Lossy test.\n');

    const { api, iface } = makeApiIo();

    const open = await iface.openFile(pdfPath);
    expect(open.success).toBe(false);

    const apiOpen = await api.execute({
      type: 'openDocument',
      input: { path: pdfPath },
    });
    expect(apiOpen.ok).toBe(true);
    const docId = apiOpen.docId as string;

    const edit = await api.execute({
      type: 'insert',
      input: {
        docId,
        offset: 0,
        text: 'Edited via AgentAPI: ',
        expectedVersion: apiOpen.version as number,
      },
    });
    expect(edit.ok).toBe(true);

    const saved = await api.execute({
      type: 'saveDocument',
      input: { docId, path: pdfPath, expectedVersion: edit.version as number },
    });
    expect(saved.ok).toBe(true);

    const bytes = await fs.readFile(pdfPath);
    const extracted = await pdfHandler.extract(new Uint8Array(bytes));
    expect(extracted).toContain('Edited via AgentAPI');
  });
});

/* ── Handler-level round-trip tests ───────────────────────────────────── */

describe('Word processor — handler-level PDF/DOCX round trips', () => {
  it('pdfHandler round trip preserves multi-line edits', async () => {
    const original = 'Line one\nLine two\nLine three\n';
    const { PDFDocument } = require('pdf-lib');
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([600, 800]);
    page.drawText(original, { x: 50, y: 700, size: 12 });
    const sourceBytes = Buffer.from(await pdf.save());

    const extracted = await pdfHandler.extract(new Uint8Array(sourceBytes));
    expect(extracted).toContain('Line one');

    const edited = extracted.replace('Line two', 'Line two EDITED');
    const regenerated = await pdfHandler.regenerate(edited);
    expect(Buffer.isBuffer(regenerated) || regenerated instanceof Uint8Array).toBe(true);

    const reExtracted = await pdfHandler.extract(regenerated as Uint8Array);
    expect(reExtracted).toContain('Line two EDITED');
  });

  it('docxHandler round trip preserves multi-line edits', async () => {
    const original = 'Alpha\nBeta\nGamma\n';
    const { Document, Packer, Paragraph, TextRun } = require('docx');
    const doc = new Document({
      sections: [
        {
          properties: {},
          children: [new Paragraph({ children: [new TextRun({ text: original })] })],
        },
      ],
    });
    const sourceBytes = Buffer.from(await Packer.toBuffer(doc));

    const extracted = await docxHandler.extract(new Uint8Array(sourceBytes));
    expect(extracted).toContain('Beta');

    const edited = extracted.replace('Beta', 'Beta EDITED');
    const regenerated = await docxHandler.regenerate(edited);
    expect(Buffer.isBuffer(regenerated) || regenerated instanceof Uint8Array).toBe(true);

    const reExtracted = await docxHandler.extract(regenerated as Uint8Array);
    expect(reExtracted).toContain('Beta EDITED');
  });

  it('detectFormat identifies .pdf and .docx correctly', () => {
    expect(detectFormat('document.pdf')).toBe('pdf');
    expect(detectFormat('document.docx')).toBe('docx');
  });
});
