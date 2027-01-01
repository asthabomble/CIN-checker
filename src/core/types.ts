/**
 * Verification level for reference-table entries (state/RoC and company type codes).
 * Distinguishes directly corroborated codes from legacy, secondary-source, and provisional codes.
 */
export type VerificationStatus =
  | 'confirmed'
  | 'historical'
  | 'documented'
  | 'provisional';

export type IdentifierType = 'cin' | 'llpin' | 'fcrn' | 'unknown';

/**
 * Overall validation outcome for a single input line.
 *
 * - `valid`: Structurally valid and all reference codes are recognised (may still carry warnings/info).
 * - `valid-unrecognised-code`: Structurally valid 21-character CIN whose state or company type code
 *   is absent from the local reference table (kept separate so incomplete tables do not falsely
 *   reject genuine entities as malformed).
 * - `invalid`: Structural/syntax error (wrong length, invalid character, missing hyphen, future year, etc.).
 * - `unsupported`: Reliably detected identifier outside the current checker scope (e.g., FCRN).
 */
export type ValidationStatus =
  | 'valid'
  | 'valid-unrecognised-code'
  | 'invalid'
  | 'unsupported';

export type IssueSeverity = 'error' | 'warning' | 'info';

export type SegmentKey =
  | 'listingStatus'
  | 'industryCode'
  | 'stateCode'
  | 'incorporationYear'
  | 'companyType'
  | 'registrationNumber'
  | 'llpinPrefix'
  | 'llpinSeparator'
  | 'llpinSerial'
  | 'whole';

export type SegmentStatus = 'valid' | 'warning' | 'error' | 'info';

export interface IdentifierSegment {
  readonly key: SegmentKey;
  readonly label: string;
  readonly raw: string;
  /** 0-based start index within the normalized identifier string. */
  readonly start: number;
  /** 0-based exclusive end index within the normalized identifier string. */
  readonly end: number;
  readonly status: SegmentStatus;
  readonly description: string;
}

export interface ValidationIssue {
  readonly code: string;
  readonly severity: IssueSeverity;
  readonly field: SegmentKey;
  readonly message: string;
  readonly hint?: string;
  /** 0-based start index within normalized string, when tied to a specific slice. */
  readonly start?: number;
  /** 0-based exclusive end index within normalized string. */
  readonly end?: number;
}

/**
 * Explicitly distinguishes decoded values from fields that are not applicable to an entity type
 * versus fields that exist legally but cannot be decoded without external MCA Master Data.
 */
export type FieldValue =
  | {
      readonly kind: 'decoded';
      readonly value: string;
      readonly detail?: string;
      readonly verificationStatus?: VerificationStatus;
    }
  | {
      readonly kind: 'not-applicable';
      readonly reason: string;
    }
  | {
      readonly kind: 'not-decodable';
      readonly reason: string;
    }
  | {
      readonly kind: 'unavailable';
      readonly reason: string;
    };

export interface DecodedFields {
  readonly listingStatus: FieldValue;
  readonly industryCode: FieldValue;
  readonly state: FieldValue;
  readonly incorporationYear: FieldValue;
  readonly companyType: FieldValue;
  readonly registrationNumber: FieldValue;
  /** Sequential 3-letter prefix (populated for LLPIN only). */
  readonly prefix?: FieldValue;
}

export interface ValidationResult {
  readonly lineNumber: number;
  readonly raw: string;
  readonly normalized: string;
  readonly wasTrimmed: boolean;
  readonly wasUppercased: boolean;
  readonly identifierType: IdentifierType;
  readonly status: ValidationStatus;
  readonly isDuplicate: boolean;
  readonly firstSeenLine?: number;
  readonly suggestedCorrection?: string;
  readonly fields: DecodedFields;
  readonly segments: readonly IdentifierSegment[];
  readonly issues: readonly ValidationIssue[];
}

export interface BatchSummary {
  /** Total physical lines in input (including empty lines). */
  readonly totalLines: number;
  /** Empty / whitespace-only lines skipped during validation. */
  readonly emptyLines: number;
  /** Non-empty entries evaluated (equals valid + unrecognisedCode + invalid + unsupported). */
  readonly total: number;
  readonly valid: number;
  readonly validCin: number;
  readonly validLlpin: number;
  readonly unrecognisedCode: number;
  readonly invalid: number;
  readonly unsupported: number;
  /** Count of 2nd+ duplicate occurrences (orthogonal to status). */
  readonly duplicates: number;
  /** Count of rows carrying at least one `warning` issue (orthogonal to status). */
  readonly withWarnings: number;
}

export interface BatchResult {
  readonly results: readonly ValidationResult[];
  readonly summary: BatchSummary;
}

export interface ValidateOptions {
  /** Override current calendar year for deterministic testing. */
  readonly referenceYear?: number;
}
