/**
 * PDF format handler (Phase 5 + lossy word-processor support).
 *
 * Extracts text from PDF via pdf-parse so it can be edited in CodeMirror 6,
 * then regenerates a plain PDF via pdf-lib on save. Regeneration is LOSSY:
 * formatting, images, fonts, and layout are not preserved — only the extracted
 * text is round-tripped. Documents opened/saved through this handler are
 * clearly labeled as lossy in the UI.
 */

import type { BinaryFormatHandler, DetectionHint } from './format-handler';

// pdf-parse v2.x exports PDFParse as a named export (class, must be instantiated with `new`).
const { PDFParse } = require('pdf-parse');

import { PDFDocument } from 'pdf-lib';

/** Rough characters per line at 12pt on a 600pt-wide page. */
const CHARS_PER_LINE = 85;
const LINE_HEIGHT = 18;
const TOP_MARGIN = 750;
const BOTTOM_MARGIN = 50;

function splitIntoLines(text: string): string[] {
  const lines: string[] = [];
  for (const hard of text.split('\n')) {
    if (hard.length === 0) {
      lines.push('');
      continue;
    }
    // Wrap long lines so they remain visible on the regenerated page.
    for (let i = 0; i < hard.length; i += CHARS_PER_LINE) {
      lines.push(hard.slice(i, i + CHARS_PER_LINE));
    }
  }
  return lines;
}

export const pdfHandler: BinaryFormatHandler = {
  id: 'pdf',
  name: 'PDF',
  extensions: ['.pdf'],
  filenames: [],
  mimeTypes: ['application/pdf'],
  capabilities: {
    read: true,
    write: true,
    validate: false,
    syntaxHighlight: false,
    structuralEdit: false,
  },
  precedence: 40,
  detect: (hint: DetectionHint) => (hint.extension === '.pdf' ? 0.95 : 0),

  extract: async (buffer: Uint8Array): Promise<string> => {
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    return result.text ?? '';
  },

  regenerate: async (text: string): Promise<Uint8Array> => {
    const pdf = await PDFDocument.create();
    const lines = splitIntoLines(text);
    let page = pdf.addPage([600, 800]);
    let y = TOP_MARGIN;

    for (const line of lines) {
      if (y < BOTTOM_MARGIN) {
        page = pdf.addPage([600, 800]);
        y = TOP_MARGIN;
      }
      page.drawText(line, { x: 50, y, size: 12 });
      y -= LINE_HEIGHT;
    }

    const bytes = await pdf.save();
    return Buffer.from(bytes);
  },
};
