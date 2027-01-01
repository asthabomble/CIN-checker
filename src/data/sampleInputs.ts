/**
 * Curated sample batch demonstrating valid CINs/LLPINs, regional RoC codes,
 * historical/legacy entries, duplicates, unrecognised codes, warnings,
 * malformed inputs, an empty line (to prove line-number preservation), and an FCRN.
 */
export const SAMPLE_IDENTIFIERS: readonly string[] = [
  'L17110MH1973PLC019786',
  'U67190PN2021PTC206097',
  'U74940TZ1999PTC009000',
  'U74999RJ1857PLC000649',
  'L70102OR1984PLC001377',
  '',
  '  l17110mh1973plc019786  ',
  'AAA-1234',
  'ACB-0007',
  'U72900CG2020PTC123456',
  'L72900MH2020PTC123456',
  'AAA1234',
  'ABC123',
  'X729O0992099P1C12345A',
  'U72900MH0000PTC000001',
  'F04662',
];

export const SAMPLE_INPUT_TEXT = SAMPLE_IDENTIFIERS.join('\n');
