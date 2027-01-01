import { describe, expect, it } from 'vitest';
import { validateBatch } from '../core/validate';
import { buildCsv, createCsvFilename, CSV_HEADERS, escapeCsvCell } from './exportCsv';

const REF_YEAR = 2027;

/**
 * Minimal RFC 4180 parser for verifying exported CSV output accurately inside unit tests.
 */
function parseCsv(csvWithBom: string): string[][] {
  const text = csvWithBom.startsWith('\uFEFF') ? csvWithBom.slice(1) : csvWithBom;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && text[i + 1] === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

describe('escapeCsvCell', () => {
  it('escapes commas, double quotes, and newlines per RFC 4180', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('line1\nline2')).toBe('"line1\nline2"');
    expect(escapeCsvCell('plain')).toBe('plain');
  });

  it('neutralizes spreadsheet formula injection triggers with a leading apostrophe', () => {
    expect(escapeCsvCell('=1+1')).toBe("'=1+1");
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell('-cmd|calc')).toBe("'-cmd|calc");
    expect(escapeCsvCell('@IMPORTXML("http://evil")')).toBe('"\'@IMPORTXML(""http://evil"")"');
    expect(escapeCsvCell('\t=1+1')).toBe("'\t=1+1");
    expect(escapeCsvCell('\r=1+1')).toBe('"\'\r=1+1"');
  });

  it('preserves leading zeros as raw text without executable Excel formulas', () => {
    expect(escapeCsvCell('019786')).toBe('019786');
    expect(escapeCsvCell('000002')).toBe('000002');
    expect(escapeCsvCell('0007')).toBe('0007');
    expect(escapeCsvCell('00000')).toBe('00000');
  });
});

describe('buildCsv', () => {
  it('prepends a UTF-8 BOM and exports all expected headers', () => {
    const csv = buildCsv([]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual([...CSV_HEADERS]);
  });

  it('preserves leading zeros, LLPIN distinctions, duplicates, and issues accurately', () => {
    const input = [
      'L17110MH1973PLC019786',
      'L99999MH1863PLC000002',
      '  l17110mh1973plc019786 ',
      'ACB-0007',
      'AAA1234',
      '=HYPERLINK("https://example.com","click")',
      'L17110MH1973PLC019786,',
    ].join('\n');

    const { results } = validateBatch(input, { referenceYear: REF_YEAR });
    const csv = buildCsv(results);
    const rows = parseCsv(csv);

    expect(rows).toHaveLength(results.length + 1);

    // Row 1: L17110MH1973PLC019786 (leading zero preserved, no ="...")
    const r1 = rows[1]!;
    expect(r1[0]).toBe('1');
    expect(r1[3]).toBe('Valid format');
    expect(r1[4]).toBe('CIN');
    expect(r1[5]).toBe('Listed');
    expect(r1[6]).toBe('MH - Maharashtra (RoC Mumbai)');
    expect(r1[7]).toBe('1973');
    expect(r1[8]).toBe('PLC - Public Limited Company');
    expect(r1[9]).toBe('17110');
    expect(r1[10]).toBe('019786');
    expect(r1[14]).toBe('No');
    expect(r1[15]).toBe('');

    // Row 2: 000002 and 99999 preserved raw
    const r2 = rows[2]!;
    expect(r2[9]).toBe('99999');
    expect(r2[10]).toBe('000002');
    expect(r2[13]).toContain('99999');

    // Row 3: duplicate retains original line number and references line 1
    const r3 = rows[3]!;
    expect(r3[0]).toBe('3');
    expect(r3[1]).toBe('  l17110mh1973plc019786 ');
    expect(r3[2]).toBe('L17110MH1973PLC019786');
    expect(r3[14]).toBe('Yes');
    expect(r3[15]).toBe('1');

    // Row 4: LLPIN ACB-0007 preserves 0007 and distinguishes Not applicable vs Cannot be decoded
    const r4 = rows[4]!;
    expect(r4[4]).toBe('LLPIN');
    expect(r4[5]).toBe('Not applicable');
    expect(r4[6]).toBe('Cannot be decoded');
    expect(r4[7]).toBe('Cannot be decoded');
    expect(r4[9]).toBe('Cannot be decoded');
    expect(r4[10]).toBe('0007');

    // Row 5: missing-hyphen LLPIN includes suggested correction
    const r5 = rows[5]!;
    expect(r5[3]).toBe('Invalid');
    expect(r5[11]).toContain('hyphen');
    expect(r5[16]).toBe('AAA-1234');

    // Row 6: formula injection neutralized safely
    const r6 = rows[6]!;
    expect(r6[1]).toBe('\'=HYPERLINK("https://example.com","click")');
    expect(r6[2]).toBe('\'=HYPERLINK("HTTPS://EXAMPLE.COM","CLICK")');

    // Row 7: trailing comma properly escaped without splitting columns
    const r7 = rows[7]!;
    expect(r7).toHaveLength(CSV_HEADERS.length);
    expect(r7[1]).toBe('L17110MH1973PLC019786,');
  });

  it('generates a dated CSV filename', () => {
    expect(createCsvFilename(new Date(2027, 0, 2))).toBe(
      'cin-llpin-validation-2027-01-02.csv',
    );
  });
});
