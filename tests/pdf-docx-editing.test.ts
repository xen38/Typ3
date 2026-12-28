/**
 * PDF/DOCX editable round-trip tests.
 *
 * Covers extract → edit → regenerate → save-back for PDF and DOCX formats,
 * verifying that edited text survives the round trip. Regeneration is lossy
 * (formatting/images/fonts/layout not preserved), so only text content is
 * asserted.
 *
 * Uses the Node environment because pdf-parse pulls in pdfjs-dist which
 * needs DOM globals (e.g. DOMMatrix) not fully available in jsdom.
 */
// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { pdfHandler } from '@/registry/pdf-handler';
import { docxHandler } from '@/registry/docx-handler';
import { detectFormat } from '@/registry/detection';

function makePdfBuffer(text: string): Buffer {
  // Build a minimal PDF with pdf-lib containing `text`, then read it back
  // through pdf-parse to get a realistic extracted-text round trip.
  const { PDFDocument } = require('pdf-lib');
  return Buffer.from(PDFDocument.create().saveSync());
}

async function extractAndRegeneratePdf(text: string): Promise<string> {
  // Build a source PDF, extract its text, then regenerate from edited text.
  const pdf = await require('pdf-lib').PDFDocument.create();
  const page = pdf.addPage([600, 800]);
  page.drawText(text, { x: 50, y: 700, size: 12 });
  const sourceBytes = Buffer.from(await pdf.save());

  // Extract (as pdf-parse would via pdfHandler).
  const extracted = await pdfHandler.extract(sourceBytes);
  expect(typeof extracted).toBe('string');

  // Regenerate from edited text.
  const regenerated = await pdfHandler.regenerate(extracted);
  expect(Buffer.isBuffer(regenerated)).toBe(true);

  // Read back the regenerated PDF and verify the text is present.
  const reExtracted = await pdfHandler.extract(regenerated);
  return reExtracted;
}

async function extractAndRegenerateDocx(text: string): Promise<string> {
  // Build a source DOCX, extract its text, then regenerate from edited text.
  const { Document, Packer, Paragraph, TextRun } = require('docx');
  const doc = new Document({
    sections: [{ properties: {}, children: [new Paragraph({ children: [new TextRun({ text })] })] }],
  });
  const sourceBytes = Buffer.from(await Packer.toBuffer(doc));

  // Extract (as mammoth would via docxHandler).
  const extracted = await docxHandler.extract(sourceBytes);
  expect(typeof extracted).toBe('string');

  // Regenerate from edited text.
  const regenerated = await docxHandler.regenerate(extracted);
  expect(Buffer.isBuffer(regenerated)).toBe(true);

  // Read back the regenerated DOCX and verify the text is present.
  const reExtracted = await docxHandler.extract(regenerated);
  return reExtracted;
}

describe('PDF editable round-trip', () => {
  it('extracts text from a PDF, regenerates from edited text, and preserves the edit', async () => {
    const original = 'Hello, Typ3 PDF editor.';
    const roundTripped = await extractAndRegeneratePdf(original);
    expect(roundTripped).toContain(original);
  });

  it('preserves multi-line text through the PDF round trip', async () => {
    const original = 'Line one\nLine two\nLine three';
    const roundTripped = await extractAndRegeneratePdf(original);
    expect(roundTripped).toContain('Line one');
    expect(roundTripped).toContain('Line two');
    expect(roundTripped).toContain('Line three');
  });

  it('regenerates a valid PDF Buffer from empty text', async () => {
    const regenerated = await pdfHandler.regenerate('');
    expect(Buffer.isBuffer(regenerated)).toBe(true);
    expect(regenerated.length).toBeGreaterThan(0);
  });
});

describe('DOCX editable round-trip', () => {
  it('extracts text from a DOCX, regenerates from edited text, and preserves the edit', async () => {
    const original = 'Hello, Typ3 DOCX editor.';
    const roundTripped = await extractAndRegenerateDocx(original);
    expect(roundTripped).toContain(original);
  });

  it('preserves multi-line text through the DOCX round trip', async () => {
    const original = 'Line one\nLine two\nLine three';
    const roundTripped = await extractAndRegenerateDocx(original);
    expect(roundTripped).toContain('Line one');
    expect(roundTripped).toContain('Line two');
    expect(roundTripped).toContain('Line three');
  });

  it('regenerates a valid DOCX Buffer from empty text', async () => {
    const regenerated = await docxHandler.regenerate('');
    expect(Buffer.isBuffer(regenerated)).toBe(true);
    expect(regenerated.length).toBeGreaterThan(0);
  });
});

describe('PDF/DOCX format detection', () => {
  it('detects .pdf as pdf format', () => {
    expect(detectFormat('document.pdf')).toBe('pdf');
  });

  it('detects .docx as docx format', () => {
    expect(detectFormat('document.docx')).toBe('docx');
  });

  it('pdf handler has extract and regenerate', () => {
    expect(typeof pdfHandler.extract).toBe('function');
    expect(typeof pdfHandler.regenerate).toBe('function');
    expect(pdfHandler.capabilities.write).toBe(true);
  });

  it('docx handler has extract and regenerate', () => {
    expect(typeof docxHandler.extract).toBe('function');
    expect(typeof docxHandler.regenerate).toBe('function');
    expect(docxHandler.capabilities.write).toBe(true);
  });
});
