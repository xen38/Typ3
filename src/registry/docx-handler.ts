/**
 * DOCX format handler (lossy word-processor support).
 *
 * Extracts text from DOCX via mammoth.js so it can be edited in CodeMirror 6,
 * then regenerates a plain DOCX via the `docx` library on save. Regeneration is
 * LOSSY: formatting, images, fonts, and layout are not preserved — only the
 * extracted text is round-tripped. Documents opened/saved through this handler
 * are clearly labeled as lossy in the UI.
 */

import type { BinaryFormatHandler, DetectionHint } from './format-handler';

// eslint-disable-next-line no-undef
const mammoth = require('mammoth') as {
  extractRawText: (input: { buffer: Uint8Array }) => Promise<{ value: string; messages: unknown[] }>;
};

import { Document, Packer, Paragraph, TextRun } from 'docx';

/** Lossy-conversion warning shown before opening/saving a DOCX. */
export const DOCX_LOSSY_WARNING =
  'DOCX editing is lossy: formatting, images, fonts, and layout are not preserved. Only extracted text is round-tripped.';

/** Maximum characters per regenerated paragraph line. */
const MAX_CHARS_PER_LINE = 100;

function splitIntoLines(text: string): string[] {
  const lines: string[] = [];
  for (const hard of text.split('\n')) {
    if (hard.length === 0) {
      lines.push('');
      continue;
    }
    for (let i = 0; i < hard.length; i += MAX_CHARS_PER_LINE) {
      lines.push(hard.slice(i, i + MAX_CHARS_PER_LINE));
    }
  }
  return lines;
}

export const docxHandler: BinaryFormatHandler = {
  id: 'docx',
  name: 'DOCX',
  extensions: ['.docx'],
  filenames: [],
  mimeTypes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  capabilities: {
    read: true,
    write: true,
    validate: false,
    syntaxHighlight: false,
    structuralEdit: false,
  },
  precedence: 40,
  detect: (hint: DetectionHint) => (hint.extension === '.docx' ? 0.95 : 0),

  extract: async (buffer: Uint8Array): Promise<string> => {
    const result = await mammoth.extractRawText({ buffer });
    return result.value ?? '';
  },

  regenerate: async (text: string): Promise<Uint8Array> => {
    const lines = splitIntoLines(text);

    const doc = new Document({
      sections: [
        {
          properties: {},
          children: lines.map((line) =>
            new Paragraph({
              children: [new TextRun({ text: line })],
            })
          ),
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    return Buffer.from(buffer);
  },
};
