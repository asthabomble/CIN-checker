import { Fragment, useDeferredValue, useMemo, useState } from 'react';
import type {
  BatchSummary,
  FieldValue,
  IdentifierType,
  ValidationIssue,
  ValidationResult,
  ValidationStatus,
} from '../core/types';
import { downloadCsv } from '../utils/exportCsv';
import { SegmentBreakdown } from './SegmentBreakdown';
import type { ResultFilter } from './SummaryBar';

interface ResultsTableProps {
  readonly results: readonly ValidationResult[];
  readonly summary: BatchSummary;
  readonly activeFilter: ResultFilter;
  readonly onFilterChange: (filter: ResultFilter) => void;
  readonly page: number;
  readonly onPageChange: (page: number) => void;
  readonly isOutdated: boolean;
}

const PAGE_SIZE_OPTIONS = [50, 100, 250] as const;

const ENTITY_TYPE_LABELS: Readonly<Record<IdentifierType, string>> = {
  cin: 'CIN',
  llpin: 'LLPIN',
  fcrn: 'FCRN',
  unknown: 'Unknown',
};

function matchesFilter(row: ValidationResult, filter: ResultFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'valid':
      return row.status === 'valid';
    case 'valid-unrecognised-code':
      return row.status === 'valid-unrecognised-code';
    case 'invalid':
      return row.status === 'invalid';
    case 'unsupported':
      return row.status === 'unsupported';
    case 'cin':
      return row.identifierType === 'cin';
    case 'llpin':
      return row.identifierType === 'llpin';
    case 'warnings':
      return row.issues.some((issue) => issue.severity === 'warning');
    case 'duplicates':
      return row.isDuplicate;
  }
}

function getSearchableText(row: ValidationResult): string {
  const parts: string[] = [row.raw, row.normalized, ENTITY_TYPE_LABELS[row.identifierType]];

  if (row.suggestedCorrection) parts.push(row.suggestedCorrection);
  if (row.fields.listingStatus.kind === 'decoded') {
    parts.push(row.fields.listingStatus.value, row.fields.listingStatus.detail ?? '');
  }
  if (row.fields.state.kind === 'decoded') {
    parts.push(row.fields.state.value, row.fields.state.detail ?? '');
  }
  if (row.fields.companyType.kind === 'decoded') {
    parts.push(row.fields.companyType.value, row.fields.companyType.detail ?? '');
  }
  if (row.fields.incorporationYear.kind === 'decoded') {
    parts.push(row.fields.incorporationYear.value);
  }
  if (row.fields.industryCode.kind === 'decoded') {
    parts.push(row.fields.industryCode.value);
  }
  if (row.fields.registrationNumber.kind === 'decoded') {
    parts.push(row.fields.registrationNumber.value);
  }
  for (const issue of row.issues) {
    parts.push(issue.message, issue.hint ?? '', issue.code);
  }

  return parts.join(' ').toLowerCase();
}

function pickPrimaryIssue(issues: readonly ValidationIssue[]): ValidationIssue | null {
  if (issues.length === 0) return null;
  const err = issues.find((i) => i.severity === 'error');
  if (err) return err;
  const warn = issues.find((i) => i.severity === 'warning');
  if (warn) return warn;
  return issues[0] ?? null;
}

function formatStateDisplay(detail?: string): string | undefined {
  if (!detail) return undefined;
  return detail.replace(' (Legacy: Orissa)', ' (formerly Orissa)');
}

function formatIssueMessage(message: string): string {
  return message.replace(' (Legacy: Orissa)', ' (formerly Orissa)');
}

export function ResultsTable({
  results,
  summary,
  activeFilter,
  onFilterChange,
  page,
  onPageChange,
  isOutdated,
}: ResultsTableProps) {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const deferredQuery = useDeferredValue(searchQuery.trim().toLowerCase());
  const [pageSize, setPageSize] = useState<number>(50);

  // Auto-expand when only a single identifier is validated.
  const [expandedLines, setExpandedLines] = useState<ReadonlySet<number>>(() => {
    const onlyRow = results.length === 1 ? results[0] : undefined;
    return onlyRow ? new Set([onlyRow.lineNumber]) : new Set();
  });

  // Precompute lowercase searchable text once per validation run (avoids re-parsing during typing).
  const searchableIndex = useMemo(() => {
    return results.map((row) => ({
      row,
      haystack: getSearchableText(row),
    }));
  }, [results]);

  const entityCounts = useMemo(() => {
    let cin = 0;
    let llpin = 0;
    for (const row of results) {
      if (row.identifierType === 'cin') cin++;
      if (row.identifierType === 'llpin') llpin++;
    }
    return { cin, llpin };
  }, [results]);

  const filteredResults = useMemo(() => {
    return searchableIndex
      .filter(({ row, haystack }) => {
        if (!matchesFilter(row, activeFilter)) return false;
        if (deferredQuery.length > 0 && !haystack.includes(deferredQuery)) return false;
        return true;
      })
      .map(({ row }) => row);
  }, [searchableIndex, activeFilter, deferredQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredResults.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = filteredResults.length === 0 ? 0 : (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredResults.length);
  const visibleRows = filteredResults.slice(startIndex, endIndex);

  const hasActiveCriteria = activeFilter !== 'all' || searchQuery.trim().length > 0;

  const filterPills: readonly { id: ResultFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: summary.total },
    { id: 'valid', label: 'Valid format', count: summary.valid },
    { id: 'cin', label: 'CIN', count: entityCounts.cin },
    { id: 'llpin', label: 'LLPIN', count: entityCounts.llpin },
    { id: 'valid-unrecognised-code', label: 'Unrecognised', count: summary.unrecognisedCode },
    { id: 'invalid', label: 'Invalid', count: summary.invalid },
    { id: 'unsupported', label: 'Unsupported', count: summary.unsupported },
    { id: 'warnings', label: 'Warnings', count: summary.withWarnings },
    { id: 'duplicates', label: 'Duplicates', count: summary.duplicates },
  ];

  const handleSearchChange = (nextQuery: string) => {
    setSearchQuery(nextQuery);
    onPageChange(1);
  };

  const handleSelectFilter = (nextFilter: ResultFilter) => {
    onFilterChange(nextFilter);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    onFilterChange('all');
  };

  const handlePageSizeChange = (nextSize: number) => {
    setPageSize(nextSize);
    onPageChange(1);
  };

  const toggleRow = (lineNumber: number) => {
    setExpandedLines((prev) => {
      const next = new Set(prev);
      if (next.has(lineNumber)) {
        next.delete(lineNumber);
      } else {
        next.add(lineNumber);
      }
      return next;
    });
  };

  const handleExport = () => {
    if (isOutdated || filteredResults.length === 0) return;
    downloadCsv(filteredResults);
  };

  return (
    <section
      aria-labelledby="results-heading"
      className="overflow-hidden rounded-[14px] border border-line bg-card shadow-[0_1px_3px_rgba(16,24,40,0.04)]"
    >
      {/* Toolbar: heading, search, export */}
      <div className="space-y-3 border-b border-line bg-surface-subtle px-4 py-3.5 sm:px-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h2 id="results-heading" className="text-sm font-semibold text-ink">
              Validation Results
            </h2>
            <span className="font-mono text-xs tabular-nums text-ink-secondary">
              {filteredResults.length === 0
                ? '0 matching results'
                : `Showing ${startIndex + 1}–${endIndex} of ${filteredResults.length.toLocaleString('en-IN')}`}
              {filteredResults.length !== results.length
                ? ` (filtered from ${results.length.toLocaleString('en-IN')})`
                : ''}
            </span>
          </div>

          <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:w-64 sm:flex-none">
              <label htmlFor="results-search" className="sr-only">
                Search results
              </label>
              <svg
                className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                aria-hidden="true"
              >
                <circle cx="9" cy="9" r="5.5" />
                <path d="M13.5 13.5 17 17" strokeLinecap="round" />
              </svg>
              <input
                id="results-search"
                type="search"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search ID, state, type, error…"
                className="min-h-[38px] w-full rounded-[7px] border border-line-strong bg-card pl-8 pr-3 text-xs text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-brand-ring sm:min-h-[34px]"
              />
            </div>

            <button
              type="button"
              onClick={handleExport}
              disabled={isOutdated || filteredResults.length === 0}
              title={
                isOutdated
                  ? 'Re-validate modified input before exporting CSV.'
                  : 'Exports all currently filtered results across every page.'
              }
              className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-[7px] border border-accent bg-card px-3 text-xs font-medium text-brand transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring disabled:cursor-not-allowed disabled:border-line disabled:text-ink-subtle disabled:hover:bg-card sm:min-h-[34px]"
            >
              <svg
                className="h-3.5 w-3.5 shrink-0"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <path d="M8 2.5v7.5m0 0L5 7m3 3 3-3M3 12.5h10" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>
                Export CSV ({filteredResults.length.toLocaleString('en-IN')})
              </span>
            </button>
          </div>
        </div>

        {/* Filter pill strip (wraps cleanly on tablet/desktop, horizontally scrollable on mobile) */}
        <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {filterPills.map((pill) => {
            const isSelected = activeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => handleSelectFilter(pill.id)}
                aria-pressed={isSelected}
                className={`inline-flex min-h-[30px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring ${
                  isSelected
                    ? 'border-accent bg-brand-soft text-brand'
                    : 'border-line bg-card text-ink-secondary hover:border-line-strong hover:text-ink'
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`font-mono tabular-nums ${
                    isSelected ? 'text-brand' : 'text-ink-muted'
                  }`}
                >
                  {pill.count.toLocaleString('en-IN')}
                </span>
              </button>
            );
          })}

          {hasActiveCriteria && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="ml-1 inline-flex min-h-[30px] shrink-0 items-center whitespace-nowrap rounded-full px-2 text-[11px] font-medium text-brand underline decoration-accent/40 underline-offset-2 hover:text-brand-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring"
            >
              Reset
            </button>
          )}
        </div>

        {/* Subtle CSV / NIC guidance note */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-ink-muted">
          <span>
            {isOutdated
              ? 'CSV export is disabled while input is modified — re-validate to export fresh results.'
              : 'CSV preserves raw leading zeros without Excel formulas. To avoid Excel auto-stripping zeros, import via Data → From Text/CSV (Text type).'}
          </span>
        </div>
      </div>

      {/* Empty match state */}
      {filteredResults.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-semibold text-ink">No matching identifiers found</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Try clearing your search term or switching back to all validation results.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-4 inline-flex min-h-[36px] items-center justify-center rounded-[7px] border border-accent bg-brand-soft px-4 text-xs font-medium text-brand transition-colors hover:bg-brand-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring"
          >
            Reset search &amp; filters
          </button>
        </div>
      ) : (
        <>
          {/* Desktop table (>= 1024px) */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse text-left text-[13px]">
              <caption className="sr-only">
                Validated CIN and LLPIN identifiers with decoded fields and expandable segment breakdown
              </caption>
              <thead>
                <tr className="border-b border-line bg-surface-subtle text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  <th scope="col" className="w-12 py-2.5 pl-5 pr-2">
                    Line
                  </th>
                  <th scope="col" className="min-w-[230px] max-w-[300px] px-3 py-2.5">
                    Identifier
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2.5">
                    Validity
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2.5">
                    Type
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2.5">
                    Listing Status
                  </th>
                  <th scope="col" className="min-w-[165px] px-3 py-2.5">
                    State / RoC
                  </th>
                  <th scope="col" className="min-w-[132px] whitespace-nowrap px-3 py-2.5">
                    Year
                  </th>
                  <th scope="col" className="min-w-[155px] px-3 py-2.5">
                    Company Type
                  </th>
                  <th scope="col" className="w-24 py-2.5 pl-2 pr-4 text-right">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleRows.map((row) => {
                  const isExpanded = expandedLines.has(row.lineNumber);
                  const panelId = `breakdown-desktop-${row.lineNumber}`;
                  const primaryIssue = pickPrimaryIssue(row.issues);
                  const extraIssueCount = row.issues.length - 1;

                  return (
                    <Fragment key={`${row.lineNumber}-${row.raw}`}>
                      <tr
                        className={`align-top transition-colors ${
                          isExpanded ? 'bg-brand-soft/25' : 'hover:bg-surface-subtle/60'
                        }`}
                      >
                        <td className="py-3 pl-5 pr-2 font-mono text-xs tabular-nums text-ink-muted">
                          {row.lineNumber}
                        </td>
                        <td className="max-w-[300px] px-3 py-3">
                          <div className="break-all font-mono text-[13px] font-medium text-ink">
                            {row.raw.length > 0 ? row.raw.trim() : row.normalized}
                          </div>
                          {(row.wasTrimmed || row.wasUppercased) && (
                            <div className="mt-0.5 break-all text-[11px] text-ink-muted">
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
                                <span className="font-mono text-[11px] text-ink-secondary">
                                  NIC: {row.fields.industryCode.value}
                                </span>
                              )}
                            {row.fields.registrationNumber.kind === 'decoded' && (
                              <span className="font-mono text-[11px] text-ink-secondary">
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
                            <p className="mt-1 text-[11px] text-ink-secondary">
                              Suggested:{' '}
                              <code className="rounded border border-line bg-neutral-bg px-1 py-0.5 font-mono text-[11px] font-semibold text-ink">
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
                          <FieldCell field={row.fields.state} showCode isState />
                        </td>
                        <td className="px-3 py-3">
                          <FieldCell field={row.fields.incorporationYear} showCode={false} mono />
                        </td>
                        <td className="px-3 py-3">
                          <FieldCell field={row.fields.companyType} showCode />
                        </td>
                        <td className="py-3 pl-2 pr-4 text-right">
                          <button
                            type="button"
                            onClick={() => toggleRow(row.lineNumber)}
                            aria-expanded={isExpanded}
                            aria-controls={panelId}
                            className="inline-flex min-h-[30px] items-center gap-1 whitespace-nowrap rounded-[6px] border border-line bg-card px-2 text-[11px] font-medium text-ink-secondary transition-colors hover:border-accent hover:bg-brand-soft hover:text-brand focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring"
                          >
                            <span>{isExpanded ? 'Hide' : 'Inspect'}</span>
                            <svg
                              className={`h-3 w-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                              viewBox="0 0 16 16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              aria-hidden="true"
                            >
                              <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </button>
                        </td>
                      </tr>

                      {/* Compact preview row when collapsed and issues exist */}
                      {!isExpanded && primaryIssue && (
                        <tr className="bg-surface-subtle/50">
                          <td />
                          <td colSpan={8} className="pb-2.5 pl-3 pr-4 pt-0.5">
                            <CompactIssuePreview
                              issue={primaryIssue}
                              extraCount={extraIssueCount}
                              errorCount={
                                row.issues.filter((i) => i.severity === 'error').length
                              }
                              onExpand={() => toggleRow(row.lineNumber)}
                            />
                          </td>
                        </tr>
                      )}

                      {/* Expanded visual segment breakdown */}
                      {isExpanded && (
                        <tr id={panelId} className="bg-surface-subtle/70">
                          <td />
                          <td colSpan={8} className="pb-4 pl-3 pr-4 pt-1">
                            <SegmentBreakdown result={row} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile & tablet cards (< 1024px) */}
          <ul className="divide-y divide-line lg:hidden">
            {visibleRows.map((row) => {
              const isExpanded = expandedLines.has(row.lineNumber);
              const panelId = `breakdown-mobile-${row.lineNumber}`;
              const primaryIssue = pickPrimaryIssue(row.issues);
              const extraIssueCount = row.issues.length - 1;

              return (
                <li key={`${row.lineNumber}-${row.raw}`} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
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

                  <div className="min-w-0">
                    <p className="break-all font-mono text-sm font-medium text-ink">
                      {row.raw.length > 0 ? row.raw.trim() : row.normalized}
                    </p>
                    {(row.wasTrimmed || row.wasUppercased) && (
                      <p className="mt-0.5 break-all text-[11px] text-ink-muted">
                        Normalized:{' '}
                        <span className="font-mono text-ink-secondary">{row.normalized}</span>
                      </p>
                    )}
                    {row.suggestedCorrection && (
                      <p className="mt-1 text-xs text-ink-secondary">
                        Suggested:{' '}
                        <code className="rounded border border-line bg-neutral-bg px-1.5 py-0.5 font-mono text-xs font-semibold text-ink">
                          {row.suggestedCorrection}
                        </code>
                      </p>
                    )}
                  </div>

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-lg border border-line bg-surface-subtle/60 p-3 text-xs">
                    <MobileField label="Listing Status" field={row.fields.listingStatus} showCode={false} />
                    <MobileField label="Year" field={row.fields.incorporationYear} showCode={false} mono />
                    <MobileField label="State / RoC" field={row.fields.state} showCode isState />
                    <MobileField label="Company Type" field={row.fields.companyType} showCode />
                    <MobileField label="Industry (NIC)" field={row.fields.industryCode} showCode={false} mono />
                    <MobileField
                      label={row.identifierType === 'llpin' ? 'Serial No.' : 'Registration No.'}
                      field={row.fields.registrationNumber}
                      showCode={false}
                      mono
                    />
                  </dl>

                  {!isExpanded && primaryIssue && (
                    <CompactIssuePreview
                      issue={primaryIssue}
                      extraCount={extraIssueCount}
                      errorCount={row.issues.filter((i) => i.severity === 'error').length}
                      onExpand={() => toggleRow(row.lineNumber)}
                    />
                  )}

                  {isExpanded && (
                    <div id={panelId}>
                      <SegmentBreakdown result={row} />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleRow(row.lineNumber)}
                    aria-expanded={isExpanded}
                    aria-controls={panelId}
                    className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-[7px] border border-line bg-card px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-accent hover:bg-brand-soft hover:text-brand focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring"
                  >
                    <span>{isExpanded ? 'Hide breakdown' : 'Show segment breakdown'}</span>
                    <svg
                      className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      aria-hidden="true"
                    >
                      <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Pagination controls */}
          <div className="flex flex-col gap-3 border-t border-line bg-surface-subtle px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex items-center gap-2 text-ink-secondary">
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
              <span className="font-mono tabular-nums text-ink-secondary">
                Page {safePage} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPageChange(Math.max(1, safePage - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex min-h-[36px] items-center justify-center rounded-[6px] border border-line bg-card px-3 font-medium text-ink transition-colors hover:bg-neutral-bg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex min-h-[36px] items-center justify-center rounded-[6px] border border-line bg-card px-3 font-medium text-ink transition-colors hover:bg-neutral-bg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </>
      )}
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
  isState = false,
}: {
  readonly field: FieldValue;
  readonly showCode: boolean;
  readonly mono?: boolean;
  readonly isState?: boolean;
}) {
  if (field.kind === 'not-applicable') {
    return (
      <span className="whitespace-nowrap text-xs italic text-ink-muted" title={field.reason}>
        Not applicable
      </span>
    );
  }
  if (field.kind === 'not-decodable') {
    return (
      <span className="whitespace-nowrap text-xs italic text-ink-muted" title={field.reason}>
        Cannot be decoded
      </span>
    );
  }
  if (field.kind === 'unavailable') {
    return (
      <span className="whitespace-nowrap text-xs italic text-ink-subtle" title={field.reason}>
        Unavailable
      </span>
    );
  }

  if (showCode) {
    const displayDetail = isState ? formatStateDisplay(field.detail) : field.detail;
    return (
      <div className="space-y-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-xs font-semibold text-ink">{field.value}</span>
          {field.verificationStatus === 'historical' && (
            <span className="rounded bg-neutral-bg px-1.5 py-0.5 text-[10px] font-medium text-ink-secondary">
              Legacy
            </span>
          )}
          {field.verificationStatus === 'provisional' && (
            <span className="rounded border border-dashed border-warn-border bg-warn-bg px-1.5 py-0.5 text-[10px] font-medium text-warn-ink">
              Provisional
            </span>
          )}
        </div>
        {displayDetail && (
          <div className="text-xs leading-4 text-ink-secondary">{displayDetail}</div>
        )}
      </div>
    );
  }

  const label =
    field.detail && (field.value === 'L' || field.value === 'U') ? field.detail : field.value;

  return (
    <span
      className={`${mono ? 'font-mono tabular-nums' : ''} whitespace-nowrap text-xs font-medium text-ink`}
    >
      {label}
    </span>
  );
}

function MobileField({
  label,
  field,
  showCode,
  mono = false,
  isState = false,
}: {
  readonly label: string;
  readonly field: FieldValue;
  readonly showCode: boolean;
  readonly mono?: boolean;
  readonly isState?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium text-ink-muted">{label}</dt>
      <dd className="mt-0.5">
        <FieldCell field={field} showCode={showCode} mono={mono} isState={isState} />
      </dd>
    </div>
  );
}

function CompactIssuePreview({
  issue,
  extraCount,
  errorCount,
  onExpand,
}: {
  readonly issue: ValidationIssue;
  readonly extraCount: number;
  readonly errorCount: number;
  readonly onExpand: () => void;
}) {
  const isError = issue.severity === 'error';
  const isWarning = issue.severity === 'warning';
  const containerClass = isError
    ? 'border-l-2 border-invalid bg-invalid-bg/70 text-invalid'
    : isWarning
      ? 'border-l-2 border-warn-icon bg-warn-bg/80 text-warn-ink'
      : 'border-l-2 border-line-strong bg-neutral-bg/80 text-ink-secondary';
  const label = isError ? 'Error' : isWarning ? 'Warning' : 'Note';

  const moreErrors = Math.max(0, errorCount - (isError ? 1 : 0));
  const moreLabel =
    moreErrors > 0 && moreErrors === extraCount
      ? `+${moreErrors} more error${moreErrors === 1 ? '' : 's'}`
      : `+${extraCount} more message${extraCount === 1 ? '' : 's'}`;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-r-md px-3 py-1.5 text-xs leading-5 ${containerClass}`}
    >
      <p className="min-w-0 break-words">
        <span className="font-semibold">{label}:</span> {formatIssueMessage(issue.message)}
      </p>
      {extraCount > 0 && (
        <button
          type="button"
          onClick={onExpand}
          className="shrink-0 rounded-full border border-current/25 bg-card/80 px-2 py-0.5 text-[11px] font-medium transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring"
        >
          {moreLabel}
        </button>
      )}
    </div>
  );
}
