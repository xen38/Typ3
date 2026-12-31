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

import { PDFDocument } from 'pdf-lib';

// pdf-parse is required lazily inside extract() so importing this module
// (e.g. for format detection/registration in jsdom) does not load pdfjs-dist,
// which references DOM globals (e.g. DOMMatrix) not available in jsdom.
function pdfParse() {
  // eslint-disable-next-line no-undef
  const { PDFParse } = require('pdf-parse');
  return PDFParse;
}

/** Lossy-conversion warning shown before opening/saving a PDF. */
export const PDF_LOSSY_WARNING =
  'PDF editing is lossy: formatting, images, fonts, and layout are not preserved. Only extracted text is round-tripped.';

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
    const parser = new (pdfParse())({ data: buffer });
    const result = await parser.getText();
    return result.text ?? '';
  },

  /** Page count from PDF metadata (0 if unavailable). */
  pageCount: async (buffer: Uint8Array): Promise<number> => {
    const parser = new (pdfParse())({ data: buffer });
    const result = await parser.getText();
    return typeof result.numpages === 'number' ? result.numpages : 0;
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
