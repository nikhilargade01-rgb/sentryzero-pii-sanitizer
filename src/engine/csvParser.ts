import type { CsvParseResult } from './types';

/**
 * RFC-4180 compliant CSV parser.
 * Handles quoted fields with commas, escaped quotes (""), CRLF/LF newlines,
 * and embedded line breaks inside quoted fields.
 */
export function parseCsv(input: string): CsvParseResult {
  if (!input || input.trim().length === 0) {
    return { headers: [], rows: [] };
  }

  // Strip UTF-8 BOM if present
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;

  const records: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < text.length && text[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      if (i + 1 < text.length && text[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(currentField);
      records.push(currentRow);
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField);
      records.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  // Flush final field if there is remaining content or trailing comma
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    records.push(currentRow);
  }

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = records[0];
  const colCount = headers.length;
  const rows = records.slice(1).map((row) => {
    if (row.length === colCount) return row;
    if (row.length < colCount) {
      return [...row, ...Array<string>(colCount - row.length).fill('')];
    }
    return row;
  });

  return { headers, rows };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * RFC-4180 compliant CSV serializer.
 */
export function serializeCsv(headers: string[], rows: string[][]): string {
  const lines: string[] = [];
  lines.push(headers.map(escapeCsvCell).join(','));
  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvCell(cell ?? '')).join(','));
  }
  return lines.join('\r\n');
}
