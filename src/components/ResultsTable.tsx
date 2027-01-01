import { Fragment, useState } from 'react';
import type {
  FieldValue,
  IdentifierType,
  ValidationIssue,
  ValidationResult,
  ValidationStatus,
} from '../core/types';

interface ResultsTableProps {
  readonly results: readonly ValidationResult[];
}

const PAGE_SIZE_OPTIONS = [50, 100, 250] as const;

const ENTITY_TYPE_LABELS: Readonly<Record<IdentifierType, string>> = {
  cin: 'CIN',
  llpin: 'LLPIN',
  fcrn: 'FCRN',
  unknown: 'Unknown',
};

export function ResultsTable({ results }: ResultsTableProps) {
  const [pageSize, setPageSize] = useState<number>(50);
  const [page, setPage] = useState<number>(1);

  const totalPages = Math.max(1, Math.ceil(results.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, results.length);
  const visibleRows = results.slice(startIndex, endIndex);

  const handlePageSizeChange = (nextSize: number) => {
    setPageSize(nextSize);
    setPage(1);
  };

  return (
    <section
      aria-labelledby="results-heading"
      className="overflow-hidden rounded-[14px] border border-line bg-card shadow-[0_1px_3px_rgba(16,24,40,0.04)]"
    >
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-subtle px-4 py-3 sm:px-5">
        <div className="flex items-baseline gap-2.5">
          <h2 id="results-heading" className="text-sm font-semibold text-ink">
            Validation Results
          </h2>
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            Showing {startIndex + 1}–{endIndex} of {results.length.toLocaleString('en-IN')}
          </span>
        </div>
        <p className="text-xs text-ink-muted">
          Industry code reflects classification at incorporation (NIC version not encoded).
        </p>
      </div>

      {/* Desktop table (>= 1024px) */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full border-collapse text-left text-[13px]">
          <caption className="sr-only">
            Validated CIN and LLPIN identifiers with decoded fields and validation messages
          </caption>
          <thead>
            <tr className="border-b border-line bg-surface-subtle text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              <th scope="col" className="w-12 py-2.5 pl-5 pr-2">
                Line
              </th>
              <th scope="col" className="px-3 py-2.5">
                Identifier
              </th>
              <th scope="col" className="px-3 py-2.5">
                Validity
              </th>
              <th scope="col" className="px-3 py-2.5">
                Type
              </th>
              <th scope="col" className="px-3 py-2.5">
                Listing Status
              </th>
              <th scope="col" className="px-3 py-2.5">
                State / RoC
              </th>
              <th scope="col" className="px-3 py-2.5">
                Year
              </th>
              <th scope="col" className="py-2.5 pl-3 pr-5">
                Company Type
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visibleRows.map((row) => (
              <Fragment key={`${row.lineNumber}-${row.raw}`}>
                <tr className="align-top transition-colors hover:bg-surface-subtle/60">
                  <td className="py-3 pl-5 pr-2 font-mono text-xs tabular-nums text-ink-muted">
                    {row.lineNumber}
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-mono text-[13px] font-medium text-ink">
                      {row.raw.length > 0 ? row.raw.trim() : row.normalized}
                    </div>
                    {(row.wasTrimmed || row.wasUppercased) && (
                      <div className="mt-0.5 text-[11px] text-ink-muted">
                        Normalized:{' '}
                        <span className="font-mono text-ink-secondary">{row.normalized}</span>
                      </div>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {row.isDuplicate && row.firstSeenLine !== undefined && (
                        <DuplicateBadge firstSeenLine={row.firstSeenLine} />
                      )}
                      {row.identifierType === 'cin' &&
                        row.fields.industryCode.kind === 'decoded' && (
                          <span className="font-mono text-[11px] text-ink-muted">
                            NIC: {row.fields.industryCode.value}
                          </span>
                        )}
                      {row.fields.registrationNumber.kind === 'decoded' && (
                        <span className="font-mono text-[11px] text-ink-muted">
                          {row.identifierType === 'llpin' ? 'Serial' : 'Reg'}:{' '}
                          {row.fields.registrationNumber.value}
                        </span>
                      )}
                      {row.identifierType === 'llpin' && (
                        <span className="text-[11px] italic text-ink-muted">
                          Industry: Cannot be decoded
                        </span>
                      )}
                    </div>
                    {row.suggestedCorrection && (
                      <p className="mt-1.5 text-xs text-ink-secondary">
                        Suggested correction:{' '}
                        <code className="rounded border border-line bg-neutral-bg px-1.5 py-0.5 font-mono text-[12px] font-medium text-ink">
                          {row.suggestedCorrection}
                        </code>
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="px-3 py-3">
                    <EntityPill type={row.identifierType} />
                  </td>
                  <td className="px-3 py-3">
                    <FieldCell field={row.fields.listingStatus} showCode={false} />
                  </td>
                  <td className="px-3 py-3">
                    <FieldCell field={row.fields.state} showCode />
                  </td>
                  <td className="px-3 py-3">
                    <FieldCell field={row.fields.incorporationYear} showCode={false} mono />
                  </td>
                  <td className="py-3 pl-3 pr-5">
                    <FieldCell field={row.fields.companyType} showCode />
                  </td>
                </tr>
                {row.issues.length > 0 && (
                  <tr className="bg-surface-subtle/50">
                    <td />
                    <td colSpan={7} className="pb-3 pl-3 pr-5 pt-0.5">
                      <IssuesList issues={row.issues} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile & tablet cards (< 1024px) */}
      <ul className="divide-y divide-line lg:hidden">
        {visibleRows.map((row) => (
          <li key={`${row.lineNumber}-${row.raw}`} className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs tabular-nums text-ink-muted">
                  Line {row.lineNumber}
                </span>
                <EntityPill type={row.identifierType} />
                {row.isDuplicate && row.firstSeenLine !== undefined && (
                  <DuplicateBadge firstSeenLine={row.firstSeenLine} />
                )}
              </div>
              <StatusBadge status={row.status} />
            </div>

            <div>
              <p className="break-all font-mono text-sm font-medium text-ink">
                {row.raw.length > 0 ? row.raw.trim() : row.normalized}
              </p>
              {(row.wasTrimmed || row.wasUppercased) && (
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Normalized: <span className="font-mono text-ink-secondary">{row.normalized}</span>
                </p>
              )}
              {row.suggestedCorrection && (
                <p className="mt-1.5 text-xs text-ink-secondary">
                  Suggested correction:{' '}
                  <code className="rounded border border-line bg-neutral-bg px-1.5 py-0.5 font-mono text-[12px] font-medium text-ink">
                    {row.suggestedCorrection}
                  </code>
                </p>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-lg border border-line bg-surface-subtle/60 p-3 text-xs">
              <MobileField label="Listing Status" field={row.fields.listingStatus} showCode={false} />
              <MobileField label="Year" field={row.fields.incorporationYear} showCode={false} mono />
              <MobileField label="State / RoC" field={row.fields.state} showCode />
              <MobileField label="Company Type" field={row.fields.companyType} showCode />
              <MobileField label="Industry (NIC)" field={row.fields.industryCode} showCode={false} mono />
              <MobileField
                label={row.identifierType === 'llpin' ? 'Serial No.' : 'Registration No.'}
                field={row.fields.registrationNumber}
                showCode={false}
                mono
              />
            </dl>

            {row.issues.length > 0 && <IssuesList issues={row.issues} />}
          </li>
        ))}
      </ul>

      {/* Pagination controls */}
      <div className="flex flex-col gap-3 border-t border-line bg-surface-subtle px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-2 text-ink-muted">
          <label htmlFor="page-size-select">Rows per page:</label>
          <select
            id="page-size-select"
            value={pageSize}
            onChange={(e) => handlePageSizeChange(Number(e.target.value))}
            className="min-h-[34px] rounded-[6px] border border-line-strong bg-card px-2 py-1 text-xs font-medium text-ink focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-brand-ring"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <span className="font-mono tabular-nums text-ink-muted">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="inline-flex min-h-[36px] items-center justify-center rounded-[6px] border border-line bg-card px-3 font-medium text-ink transition-colors hover:bg-neutral-bg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring disabled:cursor-not-allowed disabled:opacity-45"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="inline-flex min-h-[36px] items-center justify-center rounded-[6px] border border-line bg-card px-3 font-medium text-ink transition-colors hover:bg-neutral-bg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring disabled:cursor-not-allowed disabled:opacity-45"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function StatusBadge({ status }: { readonly status: ValidationStatus }) {
  switch (status) {
    case 'valid':
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-valid-border bg-valid-bg px-2.5 py-0.5 text-[11px] font-medium text-valid">
          <svg className="h-3 w-3 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3.5 8.5 6.5 11.5 12.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Valid format
        </span>
      );
    case 'valid-unrecognised-code':
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-warn-border bg-warn-bg px-2.5 py-0.5 text-[11px] font-medium text-warn-ink">
          <svg className="h-3 w-3 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="8" cy="8" r="6" />
            <path d="M6.4 6.3a1.7 1.7 0 1 1 2.4 1.5c-.5.2-.8.6-.8 1.2" strokeLinecap="round" />
            <circle cx="8" cy="11.3" r="0.6" fill="currentColor" stroke="none" />
          </svg>
          Unrecognised code
        </span>
      );
    case 'invalid':
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-invalid-border bg-invalid-bg px-2.5 py-0.5 text-[11px] font-medium text-invalid">
          <svg className="h-3 w-3 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" strokeLinecap="round" />
          </svg>
          Invalid
        </span>
      );
    case 'unsupported':
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-line-strong bg-neutral-bg px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary">
          <svg className="h-3 w-3 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="8" cy="8" r="6" />
            <path d="M4 12 12 4" strokeLinecap="round" />
          </svg>
          Unsupported
        </span>
      );
  }
}

function EntityPill({ type }: { readonly type: IdentifierType }) {
  return (
    <span className="inline-flex items-center rounded bg-neutral-bg px-2 py-0.5 font-mono text-[11px] font-medium text-ink-secondary">
      {ENTITY_TYPE_LABELS[type]}
    </span>
  );
}

function DuplicateBadge({ firstSeenLine }: { readonly firstSeenLine: number }) {
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-neutral-bg px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
      Duplicate · Line {firstSeenLine}
    </span>
  );
}

function FieldCell({
  field,
  showCode,
  mono = false,
}: {
  readonly field: FieldValue;
  readonly showCode: boolean;
  readonly mono?: boolean;
}) {
  if (field.kind === 'not-applicable') {
    return (
      <span className="text-xs italic text-ink-muted" title={field.reason}>
        Not applicable
      </span>
    );
  }
  if (field.kind === 'not-decodable') {
    return (
      <span className="text-xs italic text-ink-muted" title={field.reason}>
        Cannot be decoded
      </span>
    );
  }
  if (field.kind === 'unavailable') {
    return (
      <span className="text-xs italic text-ink-subtle" title={field.reason}>
        Unavailable
      </span>
    );
  }

  if (showCode) {
    return (
      <div className="space-y-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-xs font-semibold text-ink">{field.value}</span>
          {field.verificationStatus === 'historical' && (
            <span className="rounded bg-neutral-bg px-1.5 py-0.25 text-[10px] font-medium text-ink-muted">
              Legacy
            </span>
          )}
          {field.verificationStatus === 'provisional' && (
            <span className="rounded border border-dashed border-warn-border bg-warn-bg px-1.5 py-0.25 text-[10px] font-medium text-warn-ink">
              Provisional
            </span>
          )}
        </div>
        {field.detail && <div className="text-xs leading-4 text-ink-secondary">{field.detail}</div>}
      </div>
    );
  }

  const label =
    field.detail && (field.value === 'L' || field.value === 'U') ? field.detail : field.value;

  return (
    <span className={`${mono ? 'font-mono tabular-nums' : ''} text-xs font-medium text-ink`}>
      {label}
    </span>
  );
}

function MobileField({
  label,
  field,
  showCode,
  mono = false,
}: {
  readonly label: string;
  readonly field: FieldValue;
  readonly showCode: boolean;
  readonly mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-[11px] font-medium text-ink-muted">{label}</dt>
      <dd className="mt-0.5">
        <FieldCell field={field} showCode={showCode} mono={mono} />
      </dd>
    </div>
  );
}

function IssuesList({ issues }: { readonly issues: readonly ValidationIssue[] }) {
  return (
    <ul className="space-y-1.5">
      {issues.map((issue, idx) => {
        const isError = issue.severity === 'error';
        const isWarning = issue.severity === 'warning';
        const containerClass = isError
          ? 'border-l-2 border-invalid bg-invalid-bg/70 text-invalid'
          : isWarning
            ? 'border-l-2 border-warn-icon bg-warn-bg/80 text-warn-ink'
            : 'border-l-2 border-line-strong bg-neutral-bg/80 text-ink-secondary';
        const label = isError ? 'Error' : isWarning ? 'Warning' : 'Note';

        return (
          <li
            key={`${issue.code}-${idx}`}
            className={`rounded-r-md px-3 py-1.5 text-xs leading-5 ${containerClass}`}
          >
            <span className="font-semibold">{label}:</span> {issue.message}
            {issue.hint && (
              <span className="mt-0.5 block text-[11px] opacity-90">{issue.hint}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
