import {
  COMPANY_TYPES,
  LISTING_STATUS_LABELS,
  STATE_CODE_HINTS,
  STATE_CODES,
} from './codes';
import type {
  BatchResult,
  BatchSummary,
  DecodedFields,
  FieldValue,
  IdentifierSegment,
  IdentifierType,
  SegmentStatus,
  ValidateOptions,
  ValidationIssue,
  ValidationResult,
  ValidationStatus,
} from './types';

const CIN_LENGTH = 21;
const FIVE_DIGITS = /^[0-9]{5}$/;
const FOUR_DIGITS = /^[0-9]{4}$/;
const SIX_DIGITS = /^[0-9]{6}$/;
const TWO_LETTERS = /^[A-Z]{2}$/;
const THREE_LETTERS = /^[A-Z]{3}$/;

/** Heuristic match for Foreign Company Registration Numbers (e.g., F04662). */
const FCRN_PATTERN = /^F[0-9]{5,6}$/;

/** Standard domestic LLPIN: 3 uppercase ASCII letters, hyphen, 4 ASCII digits. */
const LLPIN_VALID_PATTERN = /^[A-Z]{3}-[0-9]{4}$/;
const LLPIN_MISSING_HYPHEN_PATTERN = /^([A-Z]{3})([0-9]{4})$/;
const LLPIN_WRONG_SEPARATOR_PATTERN = /^([A-Z]{3})([\s\-\u2010-\u2015\u2212_./]+)([0-9]{4})$/;
const LLPIN_SEPARATED_CANDIDATE = /^([A-Z0-9]{2,4})([\s\-\u2010-\u2015\u2212_./]+)([A-Z0-9]{3,5})$/;
const LLPIN_COMPACT_CANDIDATE = /^(?:[A-Z0-9]{3}[0-9]{4}|[A-Z]{3}[A-Z0-9]{4}|[A-Z]{3}[0-9]{5})$/;

const SEP_SPLIT_PATTERN = /[\s\-\u2010-\u2015\u2212_./]+/;
const INVISIBLE_CHAR_PATTERN = /[\u200B-\u200D\uFEFF\u00A0]/;
const NON_ALNUM_PATTERN = /[^A-Z0-9]/;
const HAS_DIGIT_PATTERN = /[0-9]/;
const ALPHA_NUM_LOOSE_PATTERN = /^[A-Z0-9\s\-_./,;\u2010-\u2015\u2212]+$/;

interface NormalizedLine {
  readonly lineNumber: number;
  readonly raw: string;
  readonly normalized: string;
  readonly wasTrimmed: boolean;
  readonly wasUppercased: boolean;
  readonly hasInvisibleChars: boolean;
}

export function normalizeLine(raw: string, lineNumber: number): NormalizedLine {
  const trimmed = raw.trim();
  const normalized = trimmed.toUpperCase();
  return {
    lineNumber,
    raw,
    normalized,
    wasTrimmed: trimmed.length !== raw.length,
    wasUppercased: normalized !== trimmed,
    hasInvisibleChars: INVISIBLE_CHAR_PATTERN.test(raw),
  };
}

export function detectIdentifierType(normalized: string): IdentifierType {
  if (FCRN_PATTERN.test(normalized)) {
    return 'fcrn';
  }

  if (
    LLPIN_VALID_PATTERN.test(normalized) ||
    LLPIN_MISSING_HYPHEN_PATTERN.test(normalized) ||
    LLPIN_WRONG_SEPARATOR_PATTERN.test(normalized) ||
    LLPIN_SEPARATED_CANDIDATE.test(normalized) ||
    LLPIN_COMPACT_CANDIDATE.test(normalized)
  ) {
    return 'llpin';
  }

  if (normalized.length === CIN_LENGTH) {
    return 'cin';
  }

  if (
    (normalized.startsWith('L') || normalized.startsWith('U')) &&
    normalized.length >= 10 &&
    HAS_DIGIT_PATTERN.test(normalized.slice(1, 6)) &&
    ALPHA_NUM_LOOSE_PATTERN.test(normalized)
  ) {
    return 'cin';
  }

  if (
    normalized.length >= 15 &&
    normalized.length <= 25 &&
    HAS_DIGIT_PATTERN.test(normalized) &&
    ALPHA_NUM_LOOSE_PATTERN.test(normalized)
  ) {
    return 'cin';
  }

  return 'unknown';
}

function emptyCinFields(reason: string): DecodedFields {
  const unavailable: FieldValue = { kind: 'unavailable', reason };
  return {
    listingStatus: unavailable,
    industryCode: unavailable,
    state: unavailable,
    incorporationYear: unavailable,
    companyType: unavailable,
    registrationNumber: unavailable,
  };
}

function llpinBaseFields(registrationNumber: FieldValue, prefix: FieldValue): DecodedFields {
  return {
    listingStatus: {
      kind: 'not-applicable',
      reason: 'LLPs cannot list equity shares on Indian stock exchanges.',
    },
    industryCode: {
      kind: 'not-decodable',
      reason:
        "Not encoded in an LLPIN. An LLP's industry / NIC classification requires MCA Master Data lookup.",
    },
    state: {
      kind: 'not-decodable',
      reason: 'Not encoded in an LLPIN. Requires MCA Master Data lookup.',
    },
    incorporationYear: {
      kind: 'not-decodable',
      reason: 'Not encoded in an LLPIN. Requires MCA Master Data lookup.',
    },
    companyType: {
      kind: 'decoded',
      value: 'LLP',
      detail: 'Limited Liability Partnership',
      verificationStatus: 'confirmed',
    },
    registrationNumber,
    prefix,
  };
}

function findOffendingChars(value: string, allowed: RegExp): string {
  const bad: string[] = [];
  for (const ch of value) {
    if (!allowed.test(ch) && !bad.includes(ch)) {
      bad.push(ch);
    }
  }
  return bad.map((c) => (c === ' ' ? 'space' : `'${c}'`)).join(', ');
}

function buildInvisibleIssue(line: NormalizedLine): ValidationIssue | null {
  if (!line.hasInvisibleChars) return null;
  return {
    code: 'INVISIBLE_CHARACTERS',
    severity: 'error',
    field: 'whole',
    message:
      'Contains invisible whitespace or control characters (such as non-breaking spaces or zero-width characters).',
    hint: 'Re-type or clean the entry before re-validating.',
  };
}

function parseCin(line: NormalizedLine, currentYear: number): ValidationResult {
  const value = line.normalized;
  const issues: ValidationIssue[] = [];
  const invisibleIssue = buildInvisibleIssue(line);
  if (invisibleIssue) issues.push(invisibleIssue);

  if (value.length !== CIN_LENGTH) {
    const diff = CIN_LENGTH - value.length;
    const deltaNote =
      diff > 0
        ? `missing ${diff} character${diff === 1 ? '' : 's'}`
        : `${Math.abs(diff)} extra character${Math.abs(diff) === 1 ? '' : 's'}`;

    issues.push({
      code: 'CIN_INVALID_LENGTH',
      severity: 'error',
      field: 'whole',
      message: `Invalid CIN length: expected ${CIN_LENGTH} characters, got ${value.length} (${deltaNote}).`,
      start: 0,
      end: value.length,
    });

    if (NON_ALNUM_PATTERN.test(value)) {
      issues.push({
        code: 'CIN_INVALID_CHARACTERS',
        severity: 'error',
        field: 'whole',
        message: `CIN must contain only ASCII letters and digits. Unexpected character(s): ${findOffendingChars(value, /[A-Z0-9]/)}.`,
        start: 0,
        end: value.length,
      });
    }

    const firstChar = value.slice(0, 1);
    if (firstChar.length === 1 && firstChar !== 'L' && firstChar !== 'U') {
      issues.push({
        code: 'CIN_INVALID_LISTING_STATUS',
        severity: 'error',
        field: 'listingStatus',
        message: `Invalid listing status '${firstChar}' at position 1. Expected 'L' (Listed) or 'U' (Unlisted).`,
        start: 0,
        end: 1,
      });
    }

    return {
      lineNumber: line.lineNumber,
      raw: line.raw,
      normalized: value,
      wasTrimmed: line.wasTrimmed,
      wasUppercased: line.wasUppercased,
      identifierType: 'cin',
      status: 'invalid',
      isDuplicate: false,
      fields: emptyCinFields(
        `Cannot slice CIN segments because length is ${value.length} instead of ${CIN_LENGTH}.`,
      ),
      segments: [
        {
          key: 'whole',
          label: 'CIN Input',
          raw: value,
          start: 0,
          end: value.length,
          status: 'error',
          description: `Expected ${CIN_LENGTH} characters, received ${value.length}.`,
        },
      ],
      issues,
    };
  }

  // Exact 21-character slice checks — validate every segment independently.
  const listingRaw = value.slice(0, 1);
  const industryRaw = value.slice(1, 6);
  const stateRaw = value.slice(6, 8);
  const yearRaw = value.slice(8, 12);
  const typeRaw = value.slice(12, 15);
  const regRaw = value.slice(15, 21);

  let hasStructuralError = invisibleIssue !== null;
  let hasUnrecognisedCode = false;

  // 1. Listing Status (pos 1)
  let listingField: FieldValue;
  let listingStatus: SegmentStatus = 'valid';
  let listingDesc: string;

  if (listingRaw === 'L' || listingRaw === 'U') {
    const label = LISTING_STATUS_LABELS[listingRaw];
    listingField = {
      kind: 'decoded',
      value: listingRaw,
      detail: label,
      verificationStatus: 'confirmed',
    };
    listingDesc = `${label} company`;
  } else {
    hasStructuralError = true;
    listingStatus = 'error';
    listingDesc = `Invalid listing status '${listingRaw}' (expected L or U)`;
    listingField = {
      kind: 'unavailable',
      reason: `Invalid listing status '${listingRaw}'.`,
    };
    issues.push({
      code: 'CIN_INVALID_LISTING_STATUS',
      severity: 'error',
      field: 'listingStatus',
      message: `Invalid listing status '${listingRaw}' at position 1. Expected 'L' (Listed) or 'U' (Unlisted).`,
      start: 0,
      end: 1,
    });
  }

  // 2. Industry / NIC Code (pos 2–6)
  let industryField: FieldValue;
  let industryStatus: SegmentStatus = 'valid';
  let industryDesc: string;

  if (FIVE_DIGITS.test(industryRaw)) {
    industryField = {
      kind: 'decoded',
      value: industryRaw,
      detail: '5-digit NIC code (reflects classification at incorporation)',
    };
    industryDesc = `Industry code ${industryRaw} (NIC version not encoded)`;

    if (industryRaw === '00000' || industryRaw === '99999') {
      industryStatus = 'info';
      issues.push({
        code: 'CIN_PLACEHOLDER_INDUSTRY',
        severity: 'info',
        field: 'industryCode',
        message: `Industry code '${industryRaw}' is a legacy/miscellaneous placeholder commonly found on older or migrated CINs.`,
        start: 1,
        end: 6,
      });
    }
  } else {
    hasStructuralError = true;
    industryStatus = 'error';
    industryDesc = `Expected 5 digits, got '${industryRaw}'`;
    industryField = {
      kind: 'unavailable',
      reason: `Invalid industry code '${industryRaw}' (must be 5 digits).`,
    };
    issues.push({
      code: 'CIN_INVALID_INDUSTRY_CODE',
      severity: 'error',
      field: 'industryCode',
      message: `Invalid industry code '${industryRaw}' at positions 2–6. Must contain 5 digits (0–9); unexpected: ${findOffendingChars(industryRaw, /[0-9]/)}.`,
      start: 1,
      end: 6,
    });
  }

  // 3. State / RoC Code (pos 7–8)
  let stateField: FieldValue;
  let stateStatus: SegmentStatus = 'valid';
  let stateDesc: string;

  if (!TWO_LETTERS.test(stateRaw)) {
    hasStructuralError = true;
    stateStatus = 'error';
    stateDesc = `Expected 2 letters, got '${stateRaw}'`;
    stateField = {
      kind: 'unavailable',
      reason: `Invalid state/RoC code format '${stateRaw}' (must be 2 uppercase letters).`,
    };
    issues.push({
      code: 'CIN_INVALID_STATE_FORMAT',
      severity: 'error',
      field: 'stateCode',
      message: `Invalid state/RoC code format '${stateRaw}' at positions 7–8. Must contain 2 letters (A–Z).`,
      start: 6,
      end: 8,
    });
  } else {
    const entry = STATE_CODES.get(stateRaw);
    if (entry) {
      const detail = entry.rocNote ? `${entry.name} (${entry.rocNote})` : entry.name;
      stateField = {
        kind: 'decoded',
        value: stateRaw,
        detail,
        verificationStatus: entry.status,
      };
      stateDesc = detail;

      if (entry.status === 'historical' && entry.currentEquivalent) {
        stateStatus = 'info';
        issues.push({
          code: 'CIN_LEGACY_STATE_CODE',
          severity: 'info',
          field: 'stateCode',
          message: `State code '${stateRaw}' is a historical MCA code for ${entry.name}. Newer incorporations generally use '${entry.currentEquivalent}'.`,
          start: 6,
          end: 8,
        });
      } else if (entry.status === 'provisional') {
        stateStatus = 'info';
        issues.push({
          code: 'CIN_PROVISIONAL_STATE_CODE',
          severity: 'info',
          field: 'stateCode',
          message: `State code '${stateRaw}' (${entry.name}) is provisional in our local table; verify against official MCA records.`,
          start: 6,
          end: 8,
        });
      }
    } else {
      hasUnrecognisedCode = true;
      stateStatus = 'warning';
      stateDesc = `Unrecognised state/RoC code '${stateRaw}'`;
      stateField = {
        kind: 'decoded',
        value: stateRaw,
        detail: 'Unrecognised code (not in local reference table)',
      };
      const hint = STATE_CODE_HINTS.get(stateRaw);
      issues.push({
        code: 'CIN_UNRECOGNISED_STATE_CODE',
        severity: 'warning',
        field: 'stateCode',
        message: `State/RoC code '${stateRaw}' at positions 7–8 matches the 2-letter format but is not in our local reference table. Verify on MCA.`,
        hint: hint ? `Did you mean '${hint.suggestedCode}'? ${hint.reason}` : undefined,
        start: 6,
        end: 8,
      });
    }
  }

  // 4. Year of Incorporation (pos 9–12)
  let yearField: FieldValue;
  let yearStatus: SegmentStatus = 'valid';
  let yearDesc: string;
  let parsedYear: number | null = null;

  if (!FOUR_DIGITS.test(yearRaw)) {
    hasStructuralError = true;
    yearStatus = 'error';
    yearDesc = `Expected 4 digits, got '${yearRaw}'`;
    yearField = {
      kind: 'unavailable',
      reason: `Invalid year format '${yearRaw}' (must be 4 digits).`,
    };
    issues.push({
      code: 'CIN_INVALID_YEAR_FORMAT',
      severity: 'error',
      field: 'incorporationYear',
      message: `Invalid incorporation year '${yearRaw}' at positions 9–12. Must contain 4 digits (YYYY).`,
      start: 8,
      end: 12,
    });
  } else {
    parsedYear = Number.parseInt(yearRaw, 10);
    if (parsedYear === 0) {
      hasStructuralError = true;
      yearStatus = 'error';
      yearDesc = "Invalid year '0000'";
      yearField = {
        kind: 'unavailable',
        reason: "Incorporation year '0000' cannot represent a genuine calendar year.",
      };
      issues.push({
        code: 'CIN_INVALID_YEAR',
        severity: 'error',
        field: 'incorporationYear',
        message:
          "Invalid incorporation year '0000' at positions 9–12. Year '0000' cannot represent a genuine calendar year.",
        start: 8,
        end: 12,
      });
    } else if (parsedYear > currentYear) {
      hasStructuralError = true;
      yearStatus = 'error';
      yearDesc = `Future year ${yearRaw} (> ${currentYear})`;
      yearField = {
        kind: 'unavailable',
        reason: `Incorporation year '${yearRaw}' is in the future (current year: ${currentYear}).`,
      };
      issues.push({
        code: 'CIN_FUTURE_YEAR',
        severity: 'error',
        field: 'incorporationYear',
        message: `Incorporation year '${yearRaw}' at positions 9–12 is in the future (cannot exceed ${currentYear}).`,
        start: 8,
        end: 12,
      });
    } else {
      yearField = {
        kind: 'decoded',
        value: yearRaw,
        detail: `Incorporated in ${yearRaw}`,
      };
      yearDesc = `Year ${yearRaw}`;

      if (parsedYear < 1850) {
        yearStatus = 'info';
        issues.push({
          code: 'CIN_PRE_1850_YEAR',
          severity: 'info',
          field: 'incorporationYear',
          message: `Incorporation year ${yearRaw} precedes India's first Joint Stock Companies Act (1850). There is no published MCA minimum-year rule; verify manually on MCA.`,
          start: 8,
          end: 12,
        });
      } else if (parsedYear < 1956) {
        yearStatus = 'info';
        issues.push({
          code: 'CIN_PRE_1956_YEAR',
          severity: 'info',
          field: 'incorporationYear',
          message: `Historical incorporation year ${yearRaw} (prior to the Companies Act, 1956; CINs were introduced around 2000 and assigned retroactively).`,
          start: 8,
          end: 12,
        });
      }
    }
  }

  // 5. Company Type / Class (pos 13–15)
  let typeField: FieldValue;
  let typeStatus: SegmentStatus = 'valid';
  let typeDesc: string;

  if (!THREE_LETTERS.test(typeRaw)) {
    hasStructuralError = true;
    typeStatus = 'error';
    typeDesc = `Expected 3 letters, got '${typeRaw}'`;
    typeField = {
      kind: 'unavailable',
      reason: `Invalid company type format '${typeRaw}' (must be 3 uppercase letters).`,
    };
    issues.push({
      code: 'CIN_INVALID_COMPANY_TYPE_FORMAT',
      severity: 'error',
      field: 'companyType',
      message: `Invalid company type format '${typeRaw}' at positions 13–15. Must contain 3 letters (A–Z).`,
      start: 12,
      end: 15,
    });
  } else {
    const entry = COMPANY_TYPES.get(typeRaw);
    if (entry) {
      typeField = {
        kind: 'decoded',
        value: typeRaw,
        detail: entry.label,
        verificationStatus: entry.status,
      };
      typeDesc = entry.label;

      if (entry.status === 'documented') {
        typeStatus = 'info';
        issues.push({
          code: 'CIN_RARE_COMPANY_TYPE',
          severity: 'info',
          field: 'companyType',
          message: `Company type '${typeRaw}' (${entry.label}) is a rare/legacy code sourced from secondary references. Verify its classification on MCA.`,
          start: 12,
          end: 15,
        });
      }
    } else {
      hasUnrecognisedCode = true;
      typeStatus = 'warning';
      typeDesc = `Unrecognised company type '${typeRaw}'`;
      typeField = {
        kind: 'decoded',
        value: typeRaw,
        detail: 'Unrecognised code (not in local reference table)',
      };
      issues.push({
        code: 'CIN_UNRECOGNISED_COMPANY_TYPE',
        severity: 'warning',
        field: 'companyType',
        message: `Company type code '${typeRaw}' at positions 13–15 matches the 3-letter format but is not in our local reference table. Verify on MCA.`,
        start: 12,
        end: 15,
      });
    }
  }

  // 6. Registration Number (pos 16–21) — keep raw string to preserve leading zeros.
  let regField: FieldValue;
  let regStatus: SegmentStatus = 'valid';
  let regDesc: string;

  if (SIX_DIGITS.test(regRaw)) {
    regField = {
      kind: 'decoded',
      value: regRaw,
      detail: '6-digit RoC registration serial number',
    };
    regDesc = `RoC serial ${regRaw}`;
  } else {
    hasStructuralError = true;
    regStatus = 'error';
    regDesc = `Expected 6 digits, got '${regRaw}'`;
    regField = {
      kind: 'unavailable',
      reason: `Invalid registration number '${regRaw}' (must be 6 digits).`,
    };
    issues.push({
      code: 'CIN_INVALID_REG_NUMBER',
      severity: 'error',
      field: 'registrationNumber',
      message: `Invalid registration number '${regRaw}' at positions 16–21. Must contain 6 digits (0–9); unexpected: ${findOffendingChars(regRaw, /[0-9]/)}.`,
      start: 15,
      end: 21,
    });
  }

  // 7. Cross-field contextual warnings (never reject as invalid)
  if (listingRaw === 'L' && typeRaw === 'PTC') {
    issues.push({
      code: 'CIN_UNUSUAL_LISTED_PRIVATE',
      severity: 'warning',
      field: 'listingStatus',
      message:
        "Unusual combination: Listed ('L') with Private Limited ('PTC'). Private company equity cannot be publicly listed; debt-listed private companies typically retain 'U'. Verify on MCA.",
      start: 0,
      end: 1,
    });
  }

  if (typeRaw === 'OPC' && parsedYear !== null && parsedYear > 0 && parsedYear < 2014) {
    issues.push({
      code: 'CIN_OPC_PRE_2014',
      severity: 'warning',
      field: 'companyType',
      message: `One Person Companies ('OPC') were introduced under the Companies Act, 2013 (effective April 2014), but year is ${yearRaw}. Converted entities may retain an earlier incorporation year — verify on MCA.`,
      start: 12,
      end: 15,
    });
  }

  const status: ValidationStatus = hasStructuralError
    ? 'invalid'
    : hasUnrecognisedCode
      ? 'valid-unrecognised-code'
      : 'valid';

  const segments: readonly IdentifierSegment[] = [
    {
      key: 'listingStatus',
      label: 'Listing Status',
      raw: listingRaw,
      start: 0,
      end: 1,
      status: listingStatus,
      description: listingDesc,
    },
    {
      key: 'industryCode',
      label: 'Industry Code',
      raw: industryRaw,
      start: 1,
      end: 6,
      status: industryStatus,
      description: industryDesc,
    },
    {
      key: 'stateCode',
      label: 'State / RoC',
      raw: stateRaw,
      start: 6,
      end: 8,
      status: stateStatus,
      description: stateDesc,
    },
    {
      key: 'incorporationYear',
      label: 'Year',
      raw: yearRaw,
      start: 8,
      end: 12,
      status: yearStatus,
      description: yearDesc,
    },
    {
      key: 'companyType',
      label: 'Company Type',
      raw: typeRaw,
      start: 12,
      end: 15,
      status: typeStatus,
      description: typeDesc,
    },
    {
      key: 'registrationNumber',
      label: 'Registration No.',
      raw: regRaw,
      start: 15,
      end: 21,
      status: regStatus,
      description: regDesc,
    },
  ];

  return {
    lineNumber: line.lineNumber,
    raw: line.raw,
    normalized: value,
    wasTrimmed: line.wasTrimmed,
    wasUppercased: line.wasUppercased,
    identifierType: 'cin',
    status,
    isDuplicate: false,
    fields: {
      listingStatus: listingField,
      industryCode: industryField,
      state: stateField,
      incorporationYear: yearField,
      companyType: typeField,
      registrationNumber: regField,
    },
    segments,
    issues,
  };
}

function parseLlpin(line: NormalizedLine): ValidationResult {
  const value = line.normalized;
  const issues: ValidationIssue[] = [];
  const invisibleIssue = buildInvisibleIssue(line);
  if (invisibleIssue) issues.push(invisibleIssue);

  // Valid format: AAA-1234
  if (LLPIN_VALID_PATTERN.test(value) && !invisibleIssue) {
    const prefix = value.slice(0, 3);
    const serial = value.slice(4, 8);
    return {
      lineNumber: line.lineNumber,
      raw: line.raw,
      normalized: value,
      wasTrimmed: line.wasTrimmed,
      wasUppercased: line.wasUppercased,
      identifierType: 'llpin',
      status: 'valid',
      isDuplicate: false,
      fields: llpinBaseFields(
        {
          kind: 'decoded',
          value: serial,
          detail: '4-digit sequential serial number',
        },
        {
          kind: 'decoded',
          value: prefix,
          detail: '3-letter sequential MCA prefix',
        },
      ),
      segments: [
        {
          key: 'llpinPrefix',
          label: 'Prefix',
          raw: prefix,
          start: 0,
          end: 3,
          status: 'valid',
          description: `Sequential prefix ${prefix}`,
        },
        {
          key: 'llpinSeparator',
          label: 'Separator',
          raw: '-',
          start: 3,
          end: 4,
          status: 'valid',
          description: 'Mandatory hyphen separator',
        },
        {
          key: 'llpinSerial',
          label: 'Serial No.',
          raw: serial,
          start: 4,
          end: 8,
          status: 'valid',
          description: `4-digit serial ${serial}`,
        },
      ],
      issues,
    };
  }

  // Case 1: Missing hyphen only (e.g., AAA1234)
  const missingHyphenMatch = LLPIN_MISSING_HYPHEN_PATTERN.exec(value);
  if (missingHyphenMatch) {
    const prefix = missingHyphenMatch[1] ?? '';
    const serial = missingHyphenMatch[2] ?? '';
    const suggestion = `${prefix}-${serial}`;
    issues.push({
      code: 'LLPIN_MISSING_HYPHEN',
      severity: 'error',
      field: 'llpinSeparator',
      message: "LLPIN is missing the mandatory hyphen '-' between the 3-letter prefix and 4-digit serial number.",
      hint: `Suggested correction: ${suggestion}`,
      start: 3,
      end: 3,
    });
    return {
      lineNumber: line.lineNumber,
      raw: line.raw,
      normalized: value,
      wasTrimmed: line.wasTrimmed,
      wasUppercased: line.wasUppercased,
      identifierType: 'llpin',
      status: 'invalid',
      isDuplicate: false,
      suggestedCorrection: suggestion,
      fields: llpinBaseFields(
        { kind: 'decoded', value: serial, detail: '4-digit sequential serial number' },
        { kind: 'decoded', value: prefix, detail: '3-letter sequential MCA prefix' },
      ),
      segments: [
        {
          key: 'llpinPrefix',
          label: 'Prefix',
          raw: prefix,
          start: 0,
          end: 3,
          status: 'valid',
          description: `Sequential prefix ${prefix}`,
        },
        {
          key: 'llpinSeparator',
          label: 'Separator',
          raw: '',
          start: 3,
          end: 3,
          status: 'error',
          description: "Missing mandatory '-'",
        },
        {
          key: 'llpinSerial',
          label: 'Serial No.',
          raw: serial,
          start: 3,
          end: 7,
          status: 'valid',
          description: `4-digit serial ${serial}`,
        },
      ],
      issues,
    };
  }

  // Case 2: Wrong or padded separator only (e.g., AAA 1234, AAA–1234, AAA - 1234)
  const wrongSepMatch = LLPIN_WRONG_SEPARATOR_PATTERN.exec(value);
  if (wrongSepMatch) {
    const prefix = wrongSepMatch[1] ?? '';
    const sep = wrongSepMatch[2] ?? '';
    const serial = wrongSepMatch[3] ?? '';
    const suggestion = `${prefix}-${serial}`;
    const sepDisplay = sep.trim().length === 0 ? 'space(s)' : `'${sep}'`;
    issues.push({
      code: 'LLPIN_INVALID_SEPARATOR',
      severity: 'error',
      field: 'llpinSeparator',
      message: `Invalid LLPIN separator ${sepDisplay}. Expected a single ASCII hyphen '-' with no surrounding spaces.`,
      hint: `Suggested correction: ${suggestion}`,
      start: 3,
      end: 3 + sep.length,
    });
    return {
      lineNumber: line.lineNumber,
      raw: line.raw,
      normalized: value,
      wasTrimmed: line.wasTrimmed,
      wasUppercased: line.wasUppercased,
      identifierType: 'llpin',
      status: 'invalid',
      isDuplicate: false,
      suggestedCorrection: suggestion,
      fields: llpinBaseFields(
        { kind: 'decoded', value: serial, detail: '4-digit sequential serial number' },
        { kind: 'decoded', value: prefix, detail: '3-letter sequential MCA prefix' },
      ),
      segments: [
        {
          key: 'llpinPrefix',
          label: 'Prefix',
          raw: prefix,
          start: 0,
          end: 3,
          status: 'valid',
          description: `Sequential prefix ${prefix}`,
        },
        {
          key: 'llpinSeparator',
          label: 'Separator',
          raw: sep,
          start: 3,
          end: 3 + sep.length,
          status: 'error',
          description: `Expected '-', got ${sepDisplay}`,
        },
        {
          key: 'llpinSerial',
          label: 'Serial No.',
          raw: serial,
          start: 3 + sep.length,
          end: value.length,
          status: 'valid',
          description: `4-digit serial ${serial}`,
        },
      ],
      issues,
    };
  }

  // Case 3: General malformed LLPIN (separated or compact) — report every segment error.
  const sepMatch = SEP_SPLIT_PATTERN.exec(value);
  let prefixRaw: string;
  let sepRaw: string;
  let serialRaw: string;
  let sepStart: number;
  let sepEnd: number;

  if (sepMatch && sepMatch.index !== undefined) {
    sepStart = sepMatch.index;
    sepRaw = sepMatch[0];
    sepEnd = sepStart + sepRaw.length;
    prefixRaw = value.slice(0, sepStart);
    serialRaw = value.slice(sepEnd);

    if (sepRaw !== '-') {
      const sepDisplay = sepRaw.trim().length === 0 ? 'space(s)' : `'${sepRaw}'`;
      issues.push({
        code: 'LLPIN_INVALID_SEPARATOR',
        severity: 'error',
        field: 'llpinSeparator',
        message: `Invalid LLPIN separator ${sepDisplay}. Expected a single ASCII hyphen '-' with no surrounding spaces.`,
        start: sepStart,
        end: sepEnd,
      });
    }
  } else {
    prefixRaw = value.slice(0, 3);
    sepRaw = '';
    sepStart = 3;
    sepEnd = 3;
    serialRaw = value.slice(3);
    issues.push({
      code: 'LLPIN_MISSING_HYPHEN',
      severity: 'error',
      field: 'llpinSeparator',
      message: "LLPIN is missing the mandatory hyphen '-' between the 3-letter prefix and 4-digit serial number.",
      start: 3,
      end: 3,
    });
  }

  let prefixStatus: SegmentStatus = 'valid';
  let prefixDesc = `Sequential prefix ${prefixRaw}`;
  if (!THREE_LETTERS.test(prefixRaw)) {
    prefixStatus = 'error';
    prefixDesc = `Expected 3 letters, got '${prefixRaw}'`;
    const ocrHint = /[01]/.test(prefixRaw)
      ? " Check whether '0' should be 'O' or '1' should be 'I'."
      : undefined;
    issues.push({
      code: 'LLPIN_INVALID_PREFIX',
      severity: 'error',
      field: 'llpinPrefix',
      message: `Invalid LLPIN prefix '${prefixRaw}'. Expected exactly 3 uppercase letters (A–Z).`,
      hint: ocrHint,
      start: 0,
      end: sepStart,
    });
  }

  let serialStatus: SegmentStatus = 'valid';
  let serialDesc = `4-digit serial ${serialRaw}`;
  if (!FOUR_DIGITS.test(serialRaw)) {
    serialStatus = 'error';
    serialDesc = `Expected 4 digits, got '${serialRaw}'`;
    const ocrHint = /[OI]/.test(serialRaw)
      ? " Check whether 'O' should be '0' or 'I' should be '1'."
      : undefined;
    issues.push({
      code: 'LLPIN_INVALID_SERIAL',
      severity: 'error',
      field: 'llpinSerial',
      message: `Invalid LLPIN serial number '${serialRaw}'. Expected exactly 4 digits (0–9).`,
      hint: ocrHint,
      start: sepEnd,
      end: value.length,
    });
  }

  const sepStatus: SegmentStatus = sepRaw === '-' ? 'valid' : 'error';
  const sepDesc = sepRaw === '-' ? 'Mandatory hyphen separator' : sepRaw === '' ? "Missing '-'" : `Invalid separator '${sepRaw}'`;

  const prefixField: FieldValue =
    prefixStatus === 'valid'
      ? { kind: 'decoded', value: prefixRaw, detail: '3-letter sequential MCA prefix' }
      : { kind: 'unavailable', reason: `Invalid prefix '${prefixRaw}'.` };

  const serialField: FieldValue =
    serialStatus === 'valid'
      ? { kind: 'decoded', value: serialRaw, detail: '4-digit sequential serial number' }
      : { kind: 'unavailable', reason: `Invalid serial number '${serialRaw}'.` };

  return {
    lineNumber: line.lineNumber,
    raw: line.raw,
    normalized: value,
    wasTrimmed: line.wasTrimmed,
    wasUppercased: line.wasUppercased,
    identifierType: 'llpin',
    status: 'invalid',
    isDuplicate: false,
    fields: llpinBaseFields(serialField, prefixField),
    segments: [
      {
        key: 'llpinPrefix',
        label: 'Prefix',
        raw: prefixRaw,
        start: 0,
        end: sepStart,
        status: prefixStatus,
        description: prefixDesc,
      },
      {
        key: 'llpinSeparator',
        label: 'Separator',
        raw: sepRaw,
        start: sepStart,
        end: sepEnd,
        status: sepStatus,
        description: sepDesc,
      },
      {
        key: 'llpinSerial',
        label: 'Serial No.',
        raw: serialRaw,
        start: sepEnd,
        end: value.length,
        status: serialStatus,
        description: serialDesc,
      },
    ],
    issues,
  };
}

function buildUnsupportedFcrnResult(line: NormalizedLine): ValidationResult {
  const value = line.normalized;
  return {
    lineNumber: line.lineNumber,
    raw: line.raw,
    normalized: value,
    wasTrimmed: line.wasTrimmed,
    wasUppercased: line.wasUppercased,
    identifierType: 'fcrn',
    status: 'unsupported',
    isDuplicate: false,
    fields: emptyCinFields('FCRN decoding is outside the scope of this checker.'),
    segments: [
      {
        key: 'whole',
        label: 'FCRN (Unsupported)',
        raw: value,
        start: 0,
        end: value.length,
        status: 'info',
        description: 'Appears to be a Foreign Company Registration Number (FCRN).',
      },
    ],
    issues: [
      {
        code: 'UNSUPPORTED_FCRN',
        severity: 'info',
        field: 'whole',
        message:
          'Appears to be a Foreign Company Registration Number (FCRN). Foreign entity identifiers (FCRN/FLLPIN) are outside the current scope of this checker.',
        hint: 'Verify FCRN details directly on the official MCA portal.',
        start: 0,
        end: value.length,
      },
    ],
  };
}

function buildUnknownResult(line: NormalizedLine): ValidationResult {
  const value = line.normalized;
  const issues: ValidationIssue[] = [];
  const invisibleIssue = buildInvisibleIssue(line);
  if (invisibleIssue) issues.push(invisibleIssue);

  const looksLikePartialLlpin = /^[A-Z]{2,4}-?[0-9]{1,5}$/.test(value);
  issues.push({
    code: 'UNKNOWN_FORMAT',
    severity: 'error',
    field: 'whole',
    message: `Unrecognised identifier format (${value.length} character${value.length === 1 ? '' : 's'}). Expected a 21-character CIN or an 8-character LLPIN (format: AAA-1234).`,
    hint: looksLikePartialLlpin
      ? 'This resembles an incomplete or malformed LLPIN. A valid LLPIN has exactly 3 letters, a hyphen (-), and 4 digits (e.g. AAA-1234).'
      : 'Example CIN: L17110MH1973PLC019786 · Example LLPIN: AAA-1234',
    start: 0,
    end: value.length,
  });

  return {
    lineNumber: line.lineNumber,
    raw: line.raw,
    normalized: value,
    wasTrimmed: line.wasTrimmed,
    wasUppercased: line.wasUppercased,
    identifierType: 'unknown',
    status: 'invalid',
    isDuplicate: false,
    fields: emptyCinFields('Format does not match CIN or LLPIN.'),
    segments: [
      {
        key: 'whole',
        label: 'Unrecognised Input',
        raw: value,
        start: 0,
        end: value.length,
        status: 'error',
        description: `Does not match 21-character CIN or AAA-1234 LLPIN format.`,
      },
    ],
    issues,
  };
}

export function validateIdentifier(
  raw: string,
  lineNumber = 1,
  options: ValidateOptions = {},
): ValidationResult {
  const currentYear = options.referenceYear ?? new Date().getFullYear();
  const line = normalizeLine(raw, lineNumber);
  const type = detectIdentifierType(line.normalized);

  switch (type) {
    case 'fcrn':
      return buildUnsupportedFcrnResult(line);
    case 'cin':
      return parseCin(line, currentYear);
    case 'llpin':
      return parseLlpin(line);
    case 'unknown':
      return buildUnknownResult(line);
  }
}

export function validateBatch(
  input: string,
  options: ValidateOptions = {},
): BatchResult {
  const lines = input.length === 0 ? [] : input.split(/\r?\n/);
  const results: ValidationResult[] = [];
  const firstSeenByNormalized = new Map<string, number>();

  let emptyLines = 0;
  let valid = 0;
  let validCin = 0;
  let validLlpin = 0;
  let unrecognisedCode = 0;
  let invalid = 0;
  let unsupported = 0;
  let duplicates = 0;
  let withWarnings = 0;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i] ?? '';
    const lineNumber = i + 1;

    if (rawLine.trim().length === 0) {
      emptyLines++;
      continue;
    }

    const base = validateIdentifier(rawLine, lineNumber, options);
    const firstSeenLine = firstSeenByNormalized.get(base.normalized);
    const isDuplicate = firstSeenLine !== undefined;

    if (!isDuplicate) {
      firstSeenByNormalized.set(base.normalized, lineNumber);
    } else {
      duplicates++;
    }

    const result: ValidationResult = isDuplicate
      ? { ...base, isDuplicate: true, firstSeenLine }
      : base;

    results.push(result);

    if (result.status === 'valid') {
      valid++;
      if (result.identifierType === 'cin') validCin++;
      if (result.identifierType === 'llpin') validLlpin++;
    } else if (result.status === 'valid-unrecognised-code') {
      unrecognisedCode++;
    } else if (result.status === 'invalid') {
      invalid++;
    } else if (result.status === 'unsupported') {
      unsupported++;
    }

    if (result.issues.some((issue) => issue.severity === 'warning')) {
      withWarnings++;
    }
  }

  const summary: BatchSummary = {
    totalLines: lines.length,
    emptyLines,
    total: results.length,
    valid,
    validCin,
    validLlpin,
    unrecognisedCode,
    invalid,
    unsupported,
    duplicates,
    withWarnings,
  };

  return { results, summary };
}
