/**
 * JSONL record-level operations (Phase 5).
 *
 * Safe append / insert / modify / remove of JSONL records that preserve
 * surrounding records, empty lines, and the file's line-ending style. A
 * malformed record never blocks viewing or editing the rest of the file.
 */

export type LineEnding = 'LF' | 'CRLF' | 'CR';

const LINE_SPLIT = /\r\n|\r|\n/;

export function detectLineEnding(text: string): LineEnding {
  if (/\r\n/.test(text)) {
    return 'CRLF';
  }
  if (/\r/.test(text)) {
    return 'CR';
  }
  return 'LF';
}

function splitLines(text: string): string[] {
  return text.split(LINE_SPLIT);
}

function serialize(lines: string[], lineEnding: LineEnding): string {
  const eol =
    lineEnding === 'CRLF' ? '\r\n' : lineEnding === 'CR' ? '\r' : '\n';
  return lines.join(eol);
}

export interface JsonlRecordInfo {
  lineIndex: number;
  line: string;
  valid: boolean;
  error: string | null;
  parsed: unknown;
}

export function parseJsonlRecords(text: string): JsonlRecordInfo[] {
  const lines = splitLines(text);
  const records: JsonlRecordInfo[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (line.trim() === '') {
      records.push({ lineIndex: i, line, valid: true, error: null, parsed: null });
      continue;
    }
    let parsed: unknown;
    let error: string | null = null;
    try {
      parsed = JSON.parse(line);
    } catch (caught) {
      parsed = null;
      error = caught instanceof Error ? caught.message : String(caught);
    }
    records.push({
      lineIndex: i,
      line,
      valid: error === null,
      error,
      parsed,
    });
  }
  return records;
}

export function appendJsonlRecord(text: string, record: unknown): string {
  const lineEnding = detectLineEnding(text);
  const lines = splitLines(text);
  const line = JSON.stringify(record);
  if (text === '') {
    return line;
  }
  const last = lines[lines.length - 1]!;
  if (last === '') {
    // Trailing newline: insert before the trailing empty line so it stays at the end.
    lines.splice(lines.length - 1, 0, line);
  } else {
    lines.push(line);
  }
  return serialize(lines, lineEnding);
}

export function insertJsonlRecord(
  text: string,
  lineIndex: number,
  record: unknown
): string {
  const lineEnding = detectLineEnding(text);
  const lines = splitLines(text);
  const line = JSON.stringify(record);
  if (lineIndex < 0 || lineIndex > lines.length) {
    throw new RangeError(`jsonl line index out of range: ${lineIndex}`);
  }
  lines.splice(lineIndex, 0, line);
  return serialize(lines, lineEnding);
}

export function modifyJsonlRecord(
  text: string,
  lineIndex: number,
  record: unknown
): string {
  const lineEnding = detectLineEnding(text);
  const lines = splitLines(text);
  if (lineIndex < 0 || lineIndex >= lines.length) {
    throw new RangeError(`jsonl line index out of range: ${lineIndex}`);
  }
  lines[lineIndex] = JSON.stringify(record);
  return serialize(lines, lineEnding);
}

export function removeJsonlRecord(text: string, lineIndex: number): string {
  const lineEnding = detectLineEnding(text);
  const lines = splitLines(text);
  if (lineIndex < 0 || lineIndex >= lines.length) {
    throw new RangeError(`jsonl line index out of range: ${lineIndex}`);
  }
  lines.splice(lineIndex, 1);
  return serialize(lines, lineEnding);
}
