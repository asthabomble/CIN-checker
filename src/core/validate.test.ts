import { describe, expect, it } from 'vitest';
import { COMPANY_TYPES, STATE_CODES } from './codes';
import { validateBatch, validateIdentifier } from './validate';

const REF_YEAR = 2027;

describe('reference code provenance', () => {
  it('includes source notes, traceable URLs, and verification flags on every entry', () => {
    for (const entry of STATE_CODES.values()) {
      expect(entry.sourceNote.trim().length).toBeGreaterThan(0);
      expect(entry.sourceUrl).toMatch(/^https:\/\//);
      expect(entry.needsMcaVerification).toBe(true);
      if (entry.status === 'historical') {
        expect(entry.currentEquivalent).toBeDefined();
      }
    }

    for (const entry of COMPANY_TYPES.values()) {
      expect(entry.sourceNote.trim().length).toBeGreaterThan(0);
      expect(entry.sourceUrl).toMatch(/^https:\/\//);
      expect(entry.needsMcaVerification).toBe(true);
    }
  });

  it('excludes uncorroborated aliases from accepted maps', () => {
    for (const unverifiedState of ['AD', 'BH', 'CG', 'ME', 'MI', 'DC', 'MR', 'UW', 'WR', 'UK']) {
      expect(STATE_CODES.has(unverifiedState)).toBe(false);
    }

    for (const unverifiedType of ['GAC', 'NDH', 'PLN']) {
      expect(COMPANY_TYPES.has(unverifiedType)).toBe(false);
    }
  });

  it('maps PN to Maharashtra (RoC Pune), TZ to Tamil Nadu (RoC Coimbatore), and CT to Chhattisgarh', () => {
    expect(STATE_CODES.get('PN')?.name).toBe('Maharashtra');
    expect(STATE_CODES.get('PN')?.rocNote).toBe('RoC Pune');
    expect(STATE_CODES.get('TZ')?.name).toBe('Tamil Nadu');
    expect(STATE_CODES.get('TZ')?.rocNote).toBe('RoC Coimbatore');
    expect(STATE_CODES.get('CT')?.name).toBe('Chhattisgarh');
  });
});

describe('required sample identifiers', () => {
  it('validates and decodes L17110MH1973PLC019786 preserving leading zeros', () => {
    const result = validateIdentifier('L17110MH1973PLC019786', 1, {
      referenceYear: REF_YEAR,
    });

    expect(result.status).toBe('valid');
    expect(result.identifierType).toBe('cin');
    expect(result.issues).toHaveLength(0);
    expect(result.fields.listingStatus).toMatchObject({
      kind: 'decoded',
      value: 'L',
      detail: 'Listed',
    });
    expect(result.fields.industryCode).toMatchObject({
      kind: 'decoded',
      value: '17110',
    });
    expect(result.fields.state).toMatchObject({
      kind: 'decoded',
      value: 'MH',
      detail: 'Maharashtra (RoC Mumbai)',
    });
    expect(result.fields.incorporationYear).toMatchObject({
      kind: 'decoded',
      value: '1973',
    });
    expect(result.fields.companyType).toMatchObject({
      kind: 'decoded',
      value: 'PLC',
      detail: 'Public Limited Company',
    });
    // Leading zero must remain intact.
    expect(result.fields.registrationNumber).toMatchObject({
      kind: 'decoded',
      value: '019786',
    });
    expect(result.segments).toHaveLength(6);
    expect(result.segments.every((s) => s.status === 'valid')).toBe(true);
  });

  it('validates AAA-1234 and separates not-applicable vs not-decodable fields', () => {
    const result = validateIdentifier('AAA-1234', 1, {
      referenceYear: REF_YEAR,
    });

    expect(result.status).toBe('valid');
    expect(result.identifierType).toBe('llpin');
    expect(result.issues).toHaveLength(0);
    expect(result.fields.listingStatus.kind).toBe('not-applicable');
    expect(result.fields.industryCode.kind).toBe('not-decodable');
    expect(result.fields.state.kind).toBe('not-decodable');
    expect(result.fields.incorporationYear.kind).toBe('not-decodable');
    expect(result.fields.companyType).toMatchObject({
      kind: 'decoded',
      value: 'LLP',
    });
    expect(result.fields.prefix).toMatchObject({
      kind: 'decoded',
      value: 'AAA',
    });
    expect(result.fields.registrationNumber).toMatchObject({
      kind: 'decoded',
      value: '1234',
    });
    expect(result.segments.map((s) => s.raw)).toEqual(['AAA', '-', '1234']);
  });

  it('rejects ABC123 with a helpful message and without fabricating a suggestion', () => {
    const result = validateIdentifier('ABC123', 1, {
      referenceYear: REF_YEAR,
    });

    expect(result.status).toBe('invalid');
    expect(result.identifierType).toBe('unknown');
    expect(result.suggestedCorrection).toBeUndefined();
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]?.code).toBe('UNKNOWN_FORMAT');
    expect(result.issues[0]?.hint).toMatch(/incomplete or malformed LLPIN/i);
  });
});

describe('normalization', () => {
  it('trims whitespace, uppercases letters, and preserves raw input', () => {
    const raw = '  l17110mh1973plc019786  ';
    const result = validateIdentifier(raw, 4, { referenceYear: REF_YEAR });

    expect(result.raw).toBe(raw);
    expect(result.normalized).toBe('L17110MH1973PLC019786');
    expect(result.lineNumber).toBe(4);
    expect(result.wasTrimmed).toBe(true);
    expect(result.wasUppercased).toBe(true);
    expect(result.status).toBe('valid');
  });

  it('flags invisible zero-width characters as an error', () => {
    const result = validateIdentifier('AAA-\u200B1234', 1, {
      referenceYear: REF_YEAR,
    });

    expect(result.status).toBe('invalid');
    expect(result.issues.some((i) => i.code === 'INVISIBLE_CHARACTERS')).toBe(true);
  });
});

describe('CIN validation — valid, historical, and contextual notes', () => {
  it('accepts regional RoC codes PN, TZ, and CT', () => {
    const pune = validateIdentifier('U67190PN2021PTC206097', 1, { referenceYear: REF_YEAR });
    const coimbatore = validateIdentifier('U74940TZ1999PTC009000', 1, { referenceYear: REF_YEAR });
    const chhattisgarh = validateIdentifier('U62010CT2024PTC017102', 1, { referenceYear: REF_YEAR });

    expect(pune.status).toBe('valid');
    expect(pune.fields.state).toMatchObject({ kind: 'decoded', detail: 'Maharashtra (RoC Pune)' });
    expect(coimbatore.status).toBe('valid');
    expect(coimbatore.fields.state).toMatchObject({ kind: 'decoded', detail: 'Tamil Nadu (RoC Coimbatore)' });
    expect(chhattisgarh.status).toBe('valid');
    expect(chhattisgarh.fields.state).toMatchObject({ kind: 'decoded', detail: 'Chhattisgarh (RoC Bilaspur)' });
  });

  it('accepts historical state codes OR, UR, TG with an informational note', () => {
    const cases = [
      { cin: 'L70102OR1984PLC001377', current: 'OD' },
      { cin: 'U51909UR2007PTC033480', current: 'UT' },
      { cin: 'U72200TG2014PLC095923', current: 'TS' },
    ];

    for (const c of cases) {
      const r = validateIdentifier(c.cin, 1, { referenceYear: REF_YEAR });
      expect(r.status).toBe('valid');
      const issue = r.issues.find((i) => i.code === 'CIN_LEGACY_STATE_CODE');
      expect(issue?.severity).toBe('info');
      expect(issue?.message).toContain(c.current);
    }
  });

  it('accepts provisional UT code LA with an informational note', () => {
    const r = validateIdentifier('U01403LA2023PTC000101', 1, { referenceYear: REF_YEAR });
    expect(r.status).toBe('valid');
    expect(r.issues.some((i) => i.code === 'CIN_PROVISIONAL_STATE_CODE')).toBe(true);
  });

  it('accepts 1800s historical companies (1857, 1863) and preserves leading zeros', () => {
    const jhunjhunu = validateIdentifier('U74999RJ1857PLC000649', 1, { referenceYear: REF_YEAR });
    const bbtc = validateIdentifier('L99999MH1863PLC000002', 1, { referenceYear: REF_YEAR });

    expect(jhunjhunu.status).toBe('valid');
    expect(jhunjhunu.fields.registrationNumber).toMatchObject({ kind: 'decoded', value: '000649' });
    expect(jhunjhunu.issues.some((i) => i.code === 'CIN_PRE_1956_YEAR')).toBe(true);

    expect(bbtc.status).toBe('valid');
    expect(bbtc.fields.registrationNumber).toMatchObject({ kind: 'decoded', value: '000002' });
    expect(bbtc.issues.some((i) => i.code === 'CIN_PLACEHOLDER_INDUSTRY')).toBe(true);
    expect(bbtc.issues.some((i) => i.code === 'CIN_PRE_1956_YEAR')).toBe(true);
  });

  it('does NOT reject pre-1850 years as an invented MCA rule', () => {
    const r = validateIdentifier('U72900MH1799PTC000001', 1, { referenceYear: REF_YEAR });
    expect(r.status).toBe('valid');
    const info = r.issues.find((i) => i.code === 'CIN_PRE_1850_YEAR');
    expect(info?.severity).toBe('info');
    expect(info?.message).toMatch(/no published MCA minimum-year rule/i);
  });

  it('rejects year 0000 as invalid since it cannot represent a calendar year', () => {
    const r = validateIdentifier('U72900MH0000PTC000001', 1, { referenceYear: REF_YEAR });
    expect(r.status).toBe('invalid');
    expect(r.fields.incorporationYear.kind).toBe('unavailable');
    expect(r.issues.some((i) => i.code === 'CIN_INVALID_YEAR' && i.severity === 'error')).toBe(true);
  });

  it('accepts placeholder industry codes 00000 and 99999 with info note', () => {
    for (const code of ['00000', '99999']) {
      const r = validateIdentifier(`U${code}MH2020PTC123456`, 1, { referenceYear: REF_YEAR });
      expect(r.status).toBe('valid');
      expect(r.issues.some((i) => i.code === 'CIN_PLACEHOLDER_INDUSTRY')).toBe(true);
    }
  });

  it('accepts rare documented company types with informational note', () => {
    for (const code of ['FLC', 'GAP', 'GAT', 'ULL', 'ULT']) {
      const r = validateIdentifier(`U72900MH2020${code}123456`, 1, { referenceYear: REF_YEAR });
      expect(r.status).toBe('valid');
      expect(r.issues.some((i) => i.code === 'CIN_RARE_COMPANY_TYPE' && i.severity === 'info')).toBe(true);
    }
  });

  it('emits contextual warnings (not errors) for L+PTC and pre-2014 OPC', () => {
    const listedPtc = validateIdentifier('L72900MH2020PTC123456', 1, { referenceYear: REF_YEAR });
    expect(listedPtc.status).toBe('valid');
    expect(listedPtc.issues.some((i) => i.code === 'CIN_UNUSUAL_LISTED_PRIVATE' && i.severity === 'warning')).toBe(true);

    const earlyOpc = validateIdentifier('U72900DL2010OPC123456', 1, { referenceYear: REF_YEAR });
    expect(earlyOpc.status).toBe('valid');
    expect(earlyOpc.issues.some((i) => i.code === 'CIN_OPC_PRE_2014' && i.severity === 'warning')).toBe(true);
  });
});

describe('CIN validation — unrecognised codes vs structural errors', () => {
  it('distinguishes unknown state/type codes from malformed syntax', () => {
    const unknownState = validateIdentifier('U72900XX2020PTC123456', 1, { referenceYear: REF_YEAR });
    expect(unknownState.status).toBe('valid-unrecognised-code');
    expect(unknownState.issues.some((i) => i.code === 'CIN_UNRECOGNISED_STATE_CODE')).toBe(true);

    const unknownType = validateIdentifier('U72900MH2020XYZ123456', 1, { referenceYear: REF_YEAR });
    expect(unknownType.status).toBe('valid-unrecognised-code');
    expect(unknownType.issues.some((i) => i.code === 'CIN_UNRECOGNISED_COMPANY_TYPE')).toBe(true);
  });

  it('provides hints for commonly confused GST/vehicle state codes', () => {
    const cg = validateIdentifier('U72900CG2020PTC123456', 1, { referenceYear: REF_YEAR });
    expect(cg.status).toBe('valid-unrecognised-code');
    expect(cg.issues[0]?.hint).toContain("'CT'");

    const bh = validateIdentifier('U72900BH2020PTC123456', 1, { referenceYear: REF_YEAR });
    expect(bh.status).toBe('valid-unrecognised-code');
    expect(bh.issues[0]?.hint).toContain("'BR'");
  });

  it('reports length delta for too-short and too-long CINs', () => {
    const short = validateIdentifier('U72900MH2020PTC12345', 1, { referenceYear: REF_YEAR });
    expect(short.status).toBe('invalid');
    expect(short.issues[0]?.code).toBe('CIN_INVALID_LENGTH');
    expect(short.issues[0]?.message).toContain('missing 1 character');

    const long = validateIdentifier('U72900MH2020PTC1234567', 1, { referenceYear: REF_YEAR });
    expect(long.status).toBe('invalid');
    expect(long.issues[0]?.message).toContain('1 extra character');
  });

  it('reports EVERY simultaneous error on a malformed 21-character CIN', () => {
    const bad = validateIdentifier('X729O0992099P1C12345A', 1, { referenceYear: REF_YEAR });
    expect(bad.status).toBe('invalid');
    const codes = bad.issues.map((i) => i.code);
    expect(codes).toContain('CIN_INVALID_LISTING_STATUS');
    expect(codes).toContain('CIN_INVALID_INDUSTRY_CODE');
    expect(codes).toContain('CIN_INVALID_STATE_FORMAT');
    expect(codes).toContain('CIN_FUTURE_YEAR');
    expect(codes).toContain('CIN_INVALID_COMPANY_TYPE_FORMAT');
    expect(codes).toContain('CIN_INVALID_REG_NUMBER');
    expect(bad.segments.every((s) => s.status === 'error')).toBe(true);
  });

  it('rejects a future incorporation year deterministically', () => {
    const future = validateIdentifier('U72900MH2028PTC123456', 1, { referenceYear: REF_YEAR });
    expect(future.status).toBe('invalid');
    expect(future.issues.some((i) => i.code === 'CIN_FUTURE_YEAR')).toBe(true);
  });
});

describe('LLPIN validation', () => {
  it('marks missing hyphen as invalid and provides a suggested correction', () => {
    const r = validateIdentifier('aaa1234', 1, { referenceYear: REF_YEAR });
    expect(r.status).toBe('invalid');
    expect(r.identifierType).toBe('llpin');
    expect(r.suggestedCorrection).toBe('AAA-1234');
    expect(r.issues.some((i) => i.code === 'LLPIN_MISSING_HYPHEN')).toBe(true);
  });

  it('marks wrong or spaced separators as invalid with suggested correction', () => {
    for (const bad of ['AAA–1234', 'AAA 1234', 'AAA - 1234', 'AAA_1234']) {
      const r = validateIdentifier(bad, 1, { referenceYear: REF_YEAR });
      expect(r.status).toBe('invalid');
      expect(r.suggestedCorrection).toBe('AAA-1234');
      expect(r.issues.some((i) => i.code === 'LLPIN_INVALID_SEPARATOR')).toBe(true);
    }
  });

  it('flags OCR mistakes in prefix/serial without guessing corrections', () => {
    const r = validateIdentifier('1AA-12O4', 1, { referenceYear: REF_YEAR });
    expect(r.status).toBe('invalid');
    expect(r.suggestedCorrection).toBeUndefined();
    const prefixIssue = r.issues.find((i) => i.code === 'LLPIN_INVALID_PREFIX');
    const serialIssue = r.issues.find((i) => i.code === 'LLPIN_INVALID_SERIAL');
    expect(prefixIssue?.hint).toMatch(/'1'/);
    expect(serialIssue?.hint).toMatch(/'O'/);
  });

  it('preserves leading zeros in LLPIN serial numbers', () => {
    const r = validateIdentifier('ACB-0007', 1, { referenceYear: REF_YEAR });
    expect(r.status).toBe('valid');
    expect(r.fields.registrationNumber).toMatchObject({ kind: 'decoded', value: '0007' });
  });

  it('infers LLPIN and reports all errors for wrong separator plus OCR error or extra serial digit', () => {
    const sepAndOcr = validateIdentifier('AAA_12O4', 1, { referenceYear: REF_YEAR });
    expect(sepAndOcr.identifierType).toBe('llpin');
    expect(sepAndOcr.status).toBe('invalid');
    expect(sepAndOcr.suggestedCorrection).toBeUndefined();
    expect(sepAndOcr.issues.map((i) => i.code)).toContain('LLPIN_INVALID_SEPARATOR');
    expect(sepAndOcr.issues.map((i) => i.code)).toContain('LLPIN_INVALID_SERIAL');

    const extraDigit = validateIdentifier('AAA12345', 1, { referenceYear: REF_YEAR });
    expect(extraDigit.identifierType).toBe('llpin');
    expect(extraDigit.status).toBe('invalid');
    expect(extraDigit.issues.map((i) => i.code)).toContain('LLPIN_MISSING_HYPHEN');
    expect(extraDigit.issues.map((i) => i.code)).toContain('LLPIN_INVALID_SERIAL');
  });

  it('infers CIN and reports trailing CSV punctuation specifically', () => {
    const withComma = validateIdentifier('L17110MH1973PLC019786,', 1, { referenceYear: REF_YEAR });
    expect(withComma.identifierType).toBe('cin');
    expect(withComma.status).toBe('invalid');
    expect(withComma.issues.map((i) => i.code)).toContain('CIN_INVALID_LENGTH');
    expect(withComma.issues.map((i) => i.code)).toContain('CIN_INVALID_CHARACTERS');
  });
});

describe('unsupported foreign identifiers', () => {
  it('classifies FCRN-like inputs as unsupported', () => {
    const r1 = validateIdentifier('F04662', 1, { referenceYear: REF_YEAR });
    const r2 = validateIdentifier('f123456', 1, { referenceYear: REF_YEAR });

    expect(r1.status).toBe('unsupported');
    expect(r1.identifierType).toBe('fcrn');
    expect(r1.issues[0]?.code).toBe('UNSUPPORTED_FCRN');

    expect(r2.status).toBe('unsupported');
    expect(r2.identifierType).toBe('fcrn');
  });
});

describe('batch processing', () => {
  it('handles empty input cleanly', () => {
    const batch = validateBatch('', { referenceYear: REF_YEAR });
    expect(batch.results).toHaveLength(0);
    expect(batch.summary).toEqual({
      totalLines: 0,
      emptyLines: 0,
      total: 0,
      valid: 0,
      validCin: 0,
      validLlpin: 0,
      unrecognisedCode: 0,
      invalid: 0,
      unsupported: 0,
      duplicates: 0,
      withWarnings: 0,
    });
  });

  it('skips blank lines, preserves original line numbers, flags duplicates, and totals accurately', () => {
    const input = [
      'L17110MH1973PLC019786',     // 1: valid CIN
      '',                          // 2: empty
      '  l17110mh1973plc019786 ',  // 3: valid CIN (duplicate of line 1)
      'AAA-1234',                  // 4: valid LLPIN
      '   ',                       // 5: whitespace-only
      'ABC123',                    // 6: invalid unknown
      'U72900CG2020PTC123456',     // 7: valid-unrecognised-code (warning)
      'F04662',                    // 8: unsupported FCRN
      'L72900MH2020PTC123456',     // 9: valid CIN with warning (L+PTC)
    ].join('\r\n');

    const { results, summary } = validateBatch(input, { referenceYear: REF_YEAR });

    expect(results.map((r) => r.lineNumber)).toEqual([1, 3, 4, 6, 7, 8, 9]);
    expect(results[1]?.isDuplicate).toBe(true);
    expect(results[1]?.firstSeenLine).toBe(1);
    expect(results[0]?.isDuplicate).toBe(false);

    expect(summary).toEqual({
      totalLines: 9,
      emptyLines: 2,
      total: 7,
      valid: 4,
      validCin: 3,
      validLlpin: 1,
      unrecognisedCode: 1,
      invalid: 1,
      unsupported: 1,
      duplicates: 1,
      withWarnings: 2,
    });

    expect(
      summary.valid + summary.unrecognisedCode + summary.invalid + summary.unsupported,
    ).toBe(summary.total);
  });

  it('measures batch processing performance on 1,000, 5,000, and 10,000 lines', () => {
    const sample = [
      'L17110MH1973PLC019786',
      'AAA-1234',
      'ABC123',
      'U72900CG2020PTC123456',
      'F04662',
    ];

    for (const size of [1000, 5000, 10000]) {
      const lines = Array.from({ length: size }, (_, idx) => sample[idx % sample.length]);
      const payload = lines.join('\n');
      const start = performance.now();
      const batch = validateBatch(payload, { referenceYear: REF_YEAR });
      const elapsedMs = performance.now() - start;

      expect(batch.summary.total).toBe(size);
      expect(elapsedMs).toBeLessThan(2000);
      console.info(`[perf] ${size} lines validated in ${elapsedMs.toFixed(2)} ms`);
    }
  });
});
