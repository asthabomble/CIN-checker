import { useState } from 'react';
import { OFFICIAL_REFERENCE_URLS } from './core/codes';
import type { BatchResult } from './core/types';
import { validateBatch } from './core/validate';
import { InputPanel } from './components/InputPanel';
import { ResultsTable } from './components/ResultsTable';
import { SummaryBar, type ResultFilter } from './components/SummaryBar';
import { SAMPLE_INPUT_TEXT } from './data/sampleInputs';

export function App() {
  const [input, setInput] = useState<string>('');
  const [batch, setBatch] = useState<BatchResult | null>(null);
  const [lastValidatedInput, setLastValidatedInput] = useState<string | null>(null);
  const [validationRunId, setValidationRunId] = useState<number>(0);
  const [isInputCollapsed, setIsInputCollapsed] = useState<boolean>(false);
  const [activeFilter, setActiveFilter] = useState<ResultFilter>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [emptyError, setEmptyError] = useState<string | null>(null);

  const isOutdated = batch !== null && input !== lastValidatedInput;

  const handleFilterChange = (nextFilter: ResultFilter) => {
    setActiveFilter(nextFilter);
    setCurrentPage(1);
  };

  const runValidation = (rawText: string) => {
    if (rawText.trim().length === 0) {
      setEmptyError(
        'Enter at least one CIN or LLPIN to validate, or click "Load sample data".',
      );
      return;
    }

    setEmptyError(null);
    const nextBatch = validateBatch(rawText);
    setBatch(nextBatch);
    setLastValidatedInput(rawText);
    setActiveFilter('all');
    setCurrentPage(1);
    setValidationRunId((id) => id + 1);
  };

  const handleInputChange = (nextValue: string) => {
    setInput(nextValue);
    if (emptyError && nextValue.trim().length > 0) {
      setEmptyError(null);
    }
  };

  const handleLoadSample = () => {
    setInput(SAMPLE_INPUT_TEXT);
    setEmptyError(null);
    setIsInputCollapsed(false);
  };

  const handleTrySampleAndValidate = () => {
    setInput(SAMPLE_INPUT_TEXT);
    setEmptyError(null);
    setIsInputCollapsed(false);
    runValidation(SAMPLE_INPUT_TEXT);
  };

  const handleClear = () => {
    setInput('');
    setBatch(null);
    setLastValidatedInput(null);
    setIsInputCollapsed(false);
    setActiveFilter('all');
    setCurrentPage(1);
    setEmptyError(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      {/* Solid sticky header */}
      <header className="sticky top-0 z-20 border-b border-line bg-card">
        <div className="mx-auto flex h-[60px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] bg-brand-soft text-accent"
              aria-hidden="true"
            >
              <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none">
                <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
                <rect x="11" y="2.5" width="6.5" height="6.5" rx="1.5" fill="currentColor" opacity="0.45" />
                <rect x="2.5" y="11" width="6.5" height="6.5" rx="1.5" fill="currentColor" opacity="0.45" />
                <path
                  d="M11.75 14.5 13.75 16.5 17.5 12"
                  stroke="#864d94"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="truncate text-sm font-semibold tracking-tight text-ink">
              CIN &amp; LLPIN Checker
            </span>
            <span className="hidden rounded-full bg-neutral-bg px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary sm:inline-flex">
              Format Validator
            </span>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-ink-muted">
            <svg
              className="h-3.5 w-3.5 text-brand"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              aria-hidden="true"
            >
              <rect x="4" y="9" width="12" height="8" rx="2" />
              <path d="M7 9V6.5a3 3 0 0 1 6 0V9" strokeLinecap="round" />
            </svg>
            <span className="hidden sm:inline">Processed locally</span>
            <span className="sm:hidden">Local</span>
          </span>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        {/* Intro */}
        <section className="max-w-3xl space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[28px] sm:leading-9">
            CIN &amp; LLPIN Format Checker
          </h1>
          <p className="text-sm leading-6 text-ink-secondary sm:text-[15px]">
            Validate and decode Indian Corporate Identification Numbers (CIN) and LLP
            Identification Numbers (LLPIN) in bulk. Designed for Chartered Accountants,
            lawyers, and business owners to catch formatting issues quickly.
          </p>
        </section>

        {/* Input panel */}
        <InputPanel
          value={input}
          onChange={handleInputChange}
          onValidate={() => runValidation(input)}
          onLoadSample={handleLoadSample}
          onClear={handleClear}
          isCollapsed={isInputCollapsed}
          onToggleCollapse={() => setIsInputCollapsed((prev) => !prev)}
          canCollapse={batch !== null}
          isOutdated={isOutdated}
          emptyError={emptyError}
        />

        {/* Concise privacy & format-only disclaimer */}
        <div className="flex items-start gap-2.5 rounded-lg border border-line bg-surface-subtle px-3.5 py-2.5 text-xs leading-5 text-ink-muted">
          <svg
            className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z"
              clipRule="evenodd"
            />
          </svg>
          <p>
            <strong className="font-medium text-ink-secondary">Format check only:</strong>{' '}
            &ldquo;Valid format&rdquo; confirms structural syntax, not live registration or
            active status on MCA. All checks run locally in your browser. State and company
            type mappings are compiled from public references pending verification against
            official{' '}
            <a
              href={OFFICIAL_REFERENCE_URLS.dataGovIn}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-brand underline decoration-accent/40 underline-offset-2 hover:text-brand-hover"
            >
              data.gov.in
            </a>{' '}
            MCA records.
          </p>
        </div>

        {/* Outdated results banner */}
        {isOutdated && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warn-border bg-warn-bg px-4 py-2.5 text-xs text-warn-ink"
          >
            <div className="flex items-center gap-2 font-medium">
              <svg
                className="h-4 w-4 shrink-0 text-warn-icon"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
                  clipRule="evenodd"
                />
              </svg>
              <span>
                Input has changed since your last check. Displayed results are outdated until
                you validate again.
              </span>
            </div>
            {!isInputCollapsed && (
              <button
                type="button"
                onClick={() => runValidation(input)}
                className="inline-flex min-h-[32px] items-center rounded-[6px] bg-warn-ink px-3 text-xs font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-warn-border"
              >
                Re-validate
              </button>
            )}
          </div>
        )}

        {/* Empty state vs validation output */}
        {batch === null ? (
          <EmptyState onTrySample={handleTrySampleAndValidate} />
        ) : (
          <div className={`space-y-5 ${isOutdated ? 'opacity-85' : ''}`}>
            <SummaryBar
              summary={batch.summary}
              activeFilter={activeFilter}
              onSelectFilter={handleFilterChange}
            />
            <ResultsTable
              key={validationRunId}
              results={batch.results}
              summary={batch.summary}
              activeFilter={activeFilter}
              onFilterChange={handleFilterChange}
              page={currentPage}
              onPageChange={setCurrentPage}
              isOutdated={isOutdated}
            />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t border-line bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs leading-5 text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-1">
            <p className="font-medium text-ink-secondary">
              Independent CIN &amp; LLPIN Format Checker (assessment project — not an
              official FileSure or MCA service).
            </p>
            <p>
              No data leaves your browser. Foreign identifiers (FCRN/FLLPIN) and live
              company master data lookups are outside the current scope.
            </p>
          </div>
          <a
            href={OFFICIAL_REFERENCE_URLS.mcaPortal}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1 font-medium text-brand hover:text-brand-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring"
          >
            <span>Verify on MCA Portal</span>
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M6 3.5h6.5V10M12.5 3.5 5 11" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>
      </footer>
    </div>
  );
}

function EmptyState({ onTrySample }: { readonly onTrySample: () => void }) {
  const cinSegments = [
    { raw: 'L', label: 'Listing', note: 'L / U' },
    { raw: '17110', label: 'Industry', note: '5 digits' },
    { raw: 'MH', label: 'State / RoC', note: '2 letters' },
    { raw: '1973', label: 'Year', note: 'YYYY' },
    { raw: 'PLC', label: 'Type', note: '3 letters' },
    { raw: '019786', label: 'Reg. No.', note: '6 digits' },
  ];

  const llpinSegments = [
    { raw: 'AAA', label: 'Prefix', note: '3 letters' },
    { raw: '-', label: 'Hyphen', note: 'Required' },
    { raw: '1234', label: 'Serial', note: '4 digits' },
  ];

  return (
    <section
      aria-labelledby="empty-state-heading"
      className="rounded-[14px] border border-line bg-card p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="empty-state-heading" className="text-base font-semibold text-ink">
            Identifier Format Guide
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Paste one or more identifiers above to decode their structure, or run a sample
            batch to see valid, historical, warning, duplicate, and invalid examples.
          </p>
        </div>
        <button
          type="button"
          onClick={onTrySample}
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-[7px] border border-accent bg-brand-soft px-4 text-sm font-medium text-brand transition-colors hover:bg-brand-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring"
        >
          Try sample batch
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* CIN anatomy */}
        <div className="rounded-xl border border-line bg-surface-subtle p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">CIN — 21 characters</h3>
            <span className="rounded bg-neutral-bg px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
              Companies
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {cinSegments.map((seg) => (
              <div
                key={seg.label}
                className="rounded-lg border border-line bg-card px-2.5 py-2 text-center"
              >
                <span className="block font-mono text-xs font-semibold text-ink">
                  {seg.raw}
                </span>
                <span className="mt-0.5 block text-[10px] font-medium text-ink-secondary">
                  {seg.label}
                </span>
                <span className="block text-[10px] text-ink-subtle">{seg.note}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs leading-5 text-ink-muted">
            All 6 segments are encoded in the CIN. Industry codes reflect the NIC version
            used at incorporation and are not updated retroactively.
          </p>
        </div>

        {/* LLPIN anatomy */}
        <div className="rounded-xl border border-line bg-surface-subtle p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">LLPIN — 8 characters</h3>
            <span className="rounded bg-neutral-bg px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
              LLPs
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {llpinSegments.map((seg) => (
              <div
                key={seg.label}
                className="rounded-lg border border-line bg-card px-3 py-2 text-center"
              >
                <span className="block font-mono text-xs font-semibold text-ink">
                  {seg.raw}
                </span>
                <span className="mt-0.5 block text-[10px] font-medium text-ink-secondary">
                  {seg.label}
                </span>
                <span className="block text-[10px] text-ink-subtle">{seg.note}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs leading-5 text-ink-muted">
            The hyphen is mandatory. Listing status is not applicable to LLPs; state,
            incorporation year, and industry cannot be decoded from an LLPIN.
          </p>
        </div>
      </div>
    </section>
  );
}
