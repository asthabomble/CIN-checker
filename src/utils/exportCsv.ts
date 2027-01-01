import type { FieldValue, IdentifierType, ValidationResult, ValidationStatus } from '../core/types';

/**
 * Standard CSV columns exported for all currently filtered validation results.
 */
export const CSV_HEADERS: readonly string[] = [
  'Line Number',
  'Original Identifier',
  'Normalized Identifier',
  'Validation Status',
  'Entity Type',
  'Listing Status',
  'State / RoC',
  'Incorporation Year',
  'Company Type',
  'Industry Code',
  'Registration Number',
  'Errors',
  'Warnings',
  'Info Notes',
  'Is Duplicate',
  'First Seen Line',
  'Suggested Correction',
];

const FORMULA_TRIGGER_PATTERN = /^[=+\-@\t\r]/;

const STATUS_LABELS: Readonly<Record<ValidationStatus, string>> = {
  valid: 'Valid format',
  'valid-unrecognised-code': 'Valid format - Unrecognised code',
  invalid: 'Invalid',
  unsupported: 'Unsupported',
};

const ENTITY_LABELS: Readonly<Record<IdentifierType, string>> = {
  cin: 'CIN',
  llpin: 'LLPIN',
  fcrn: 'FCRN',
  unknown: 'Unknown',
};

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes spreadsheet formula injection.
 *
 * Leading-zero note:
 * Raw string values (such as "019786", "000002", or "0007") are written verbatim without
 * executable Excel formulas (e.g., we deliberately avoid `="019786"`). When opened directly
 * by double-clicking in Microsoft Excel, Excel may automatically coerce numeric-looking
 * columns and strip leading zeros. To preserve leading zeros in Excel, import via
 * Data -> From Text/CSV and assign the column data type as "Text".
 */
export function escapeCsvCell(rawValue: string | number): string {
  const stringValue = String(rawValue);
  const neutralized = FORMULA_TRIGGER_PATTERN.test(stringValue)
    ? `'${stringValue}`
    : stringValue;

  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }

  return neutralized;
}

function formatStateLabel(field: FieldValue): string {
  if (field.kind === 'not-applicable') return 'Not applicable';
  if (field.kind === 'not-decodable') return 'Cannot be decoded';
  if (field.kind === 'unavailable') return 'Unavailable';
  if (!field.detail) return field.value;
  return `${field.value} - ${field.detail.replace(' (Legacy: Orissa)', ' (formerly Orissa)')}`;
}

function formatPlainField(field: FieldValue, includeCode = false): string {
  if (field.kind === 'not-applicable') return 'Not applicable';
  if (field.kind === 'not-decodable') return 'Cannot be decoded';
  if (field.kind === 'unavailable') return 'Unavailable';
  if (includeCode && field.detail) {
    return `${field.value} - ${field.detail}`;
  }
  if (field.detail && (field.value === 'L' || field.value === 'U')) {
    return field.detail;
  }
  return field.value;
}

function joinIssues(result: ValidationResult, severity: 'error' | 'warning' | 'info'): string {
  return result.issues
    .filter((issue) => issue.severity === severity)
    .map((issue) => (issue.hint ? `${issue.message} ${issue.hint}` : issue.message))
    .join(' | ');
}

/**
 * Builds an RFC 4180 CSV string with a leading UTF-8 BOM for proper Excel character decoding.
 * Preserves raw leading zeros without generating executable spreadsheet formulas.
 */
export function buildCsv(results: readonly ValidationResult[]): string {
  const headerLine = CSV_HEADERS.map(escapeCsvCell).join(',');
  const dataLines = results.map((row) => {
    const cells: readonly (string | number)[] = [
      row.lineNumber,
      row.raw,
      row.normalized,
      STATUS_LABELS[row.status],
      ENTITY_LABELS[row.identifierType],
      formatPlainField(row.fields.listingStatus),
      formatStateLabel(row.fields.state),
      formatPlainField(row.fields.incorporationYear),
      formatPlainField(row.fields.companyType, true),
      formatPlainField(row.fields.industryCode),
      formatPlainField(row.fields.registrationNumber),
      joinIssues(row, 'error'),
      joinIssues(row, 'warning'),
      joinIssues(row, 'info'),
      row.isDuplicate ? 'Yes' : 'No',
      row.firstSeenLine ?? '',
      row.suggestedCorrection ?? '',
    ];
    return cells.map(escapeCsvCell).join(',');
  });

  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}

export function createCsvFilename(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `cin-llpin-validation-${year}-${month}-${day}.csv`;
}

/**
 * Triggers a client-side CSV file download without sending any data to a server.
 */
export function downloadCsv(results: readonly ValidationResult[], filename?: string): void {
  const csvContent = buildCsv(results);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename ?? createCsvFilename();
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
