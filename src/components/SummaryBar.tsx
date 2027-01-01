import type { BatchSummary } from '../core/types';

export type ResultFilter =
  | 'all'
  | 'valid'
  | 'valid-unrecognised-code'
  | 'invalid'
  | 'unsupported'
  | 'cin'
  | 'llpin'
  | 'warnings'
  | 'duplicates';

interface SummaryBarProps {
  readonly summary: BatchSummary;
  readonly activeFilter: ResultFilter;
  readonly onSelectFilter: (filter: ResultFilter) => void;
}

export function SummaryBar({ summary, activeFilter, onSelectFilter }: SummaryBarProps) {
  const announcement = [
    `Validated ${summary.total} identifier${summary.total === 1 ? '' : 's'}:`,
    `${summary.valid} valid format`,
    `${summary.unrecognisedCode} unrecognised code`,
    `${summary.invalid} invalid`,
    `${summary.unsupported} unsupported`,
    `${summary.withWarnings} with warnings`,
    `${summary.duplicates} duplicates.`,
  ].join(' ');

  const handleToggle = (target: ResultFilter) => {
    if (target === 'all') {
      onSelectFilter('all');
      return;
    }
    onSelectFilter(activeFilter === target ? 'all' : target);
  };

  return (
    <section aria-labelledby="summary-heading" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="summary-heading" className="text-sm font-semibold text-ink">
          Validation Summary{' '}
          <span className="font-normal text-ink-muted">— click any metric to filter</span>
        </h2>
        <p className="text-xs font-medium text-ink-secondary">
          {summary.emptyLines > 0
            ? `${summary.totalLines.toLocaleString('en-IN')} input line${summary.totalLines === 1 ? '' : 's'} · ${summary.emptyLines.toLocaleString('en-IN')} empty skipped`
            : `${summary.totalLines.toLocaleString('en-IN')} input line${summary.totalLines === 1 ? '' : 's'}`}
        </p>
      </div>

      {/* Screen-reader live announcement */}
      <p className="sr-only" aria-live="polite" role="status">
        {announcement}
      </p>

      {/* Primary mutually-exclusive outcome counts */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatTile
          label="Total Checked"
          value={summary.total}
          detail="Show all results"
          tone="neutral"
          isActive={activeFilter === 'all'}
          onClick={() => handleToggle('all')}
        />
        <StatTile
          label="Valid Format"
          value={summary.valid}
          detail={`${summary.validCin.toLocaleString('en-IN')} CIN · ${summary.validLlpin.toLocaleString('en-IN')} LLPIN`}
          tone="valid"
          isActive={activeFilter === 'valid'}
          onClick={() => handleToggle('valid')}
        />
        <StatTile
          label="Unrecognised Code"
          value={summary.unrecognisedCode}
          detail="Format OK, verify on MCA"
          tone="unrecognised"
          isActive={activeFilter === 'valid-unrecognised-code'}
          onClick={() => handleToggle('valid-unrecognised-code')}
        />
        <StatTile
          label="Invalid"
          value={summary.invalid}
          detail="Format or syntax errors"
          tone="invalid"
          isActive={activeFilter === 'invalid'}
          onClick={() => handleToggle('invalid')}
        />
        <StatTile
          label="Unsupported"
          value={summary.unsupported}
          detail="FCRN (out of scope)"
          tone="muted"
          isActive={activeFilter === 'unsupported'}
          onClick={() => handleToggle('unsupported')}
        />
      </div>

      {/* Orthogonal / overlapping flags clearly separated & clickable */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-line bg-surface-subtle px-4 py-2 text-xs">
        <span className="font-medium text-ink-secondary">
          Overlapping flags{' '}
          <span className="hidden font-normal text-ink-muted sm:inline">
            (counted inside the totals above):
          </span>
        </span>
        <button
          type="button"
          onClick={() => handleToggle('warnings')}
          aria-pressed={activeFilter === 'warnings'}
          className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring ${
            activeFilter === 'warnings'
              ? 'border-warn-ink bg-warn-bg text-warn-ink ring-1 ring-warn-ink/30'
              : 'border-warn-border bg-card text-warn-ink hover:bg-warn-bg'
          }`}
        >
          <svg
            className="h-3.5 w-3.5 shrink-0"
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
            Warnings:{' '}
            <strong className="font-mono font-semibold tabular-nums">
              {summary.withWarnings.toLocaleString('en-IN')}
            </strong>
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleToggle('duplicates')}
          aria-pressed={activeFilter === 'duplicates'}
          className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring ${
            activeFilter === 'duplicates'
              ? 'border-accent bg-brand-soft text-brand ring-1 ring-accent/30'
              : 'border-line-strong bg-card text-ink-secondary hover:bg-neutral-bg hover:text-ink'
          }`}
        >
          <svg
            className="h-3.5 w-3.5 shrink-0"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <rect x="7" y="7" width="9" height="9" rx="1.5" />
            <path d="M4 13V5a1.5 1.5 0 0 1 1.5-1.5H13" strokeLinecap="round" />
          </svg>
          <span>
            Duplicates:{' '}
            <strong className="font-mono font-semibold tabular-nums">
              {summary.duplicates.toLocaleString('en-IN')}
            </strong>
          </span>
        </button>
      </div>
    </section>
  );
}

type TileTone = 'neutral' | 'valid' | 'unrecognised' | 'invalid' | 'muted';

interface StatTileProps {
  readonly label: string;
  readonly value: number;
  readonly detail: string;
  readonly tone: TileTone;
  readonly isActive: boolean;
  readonly onClick: () => void;
}

const TONE_CLASSES: Readonly<
  Record<TileTone, { base: string; active: string; value: string; dot: string }>
> = {
  neutral: {
    base: 'border-line bg-card hover:border-line-strong hover:bg-surface-subtle',
    active: 'border-accent bg-brand-soft/60 ring-2 ring-brand-ring',
    value: 'text-ink',
    dot: 'bg-ink-secondary',
  },
  valid: {
    base: 'border-valid-border bg-valid-bg/50 hover:bg-valid-bg',
    active: 'border-valid bg-valid-bg ring-2 ring-valid-border',
    value: 'text-valid',
    dot: 'bg-valid',
  },
  unrecognised: {
    base: 'border-dashed border-warn-border bg-warn-bg/50 hover:bg-warn-bg',
    active: 'border-solid border-warn-ink bg-warn-bg ring-2 ring-warn-border',
    value: 'text-warn-ink',
    dot: 'bg-warn-icon',
  },
  invalid: {
    base: 'border-invalid-border bg-invalid-bg/50 hover:bg-invalid-bg',
    active: 'border-invalid bg-invalid-bg ring-2 ring-invalid-border',
    value: 'text-invalid',
    dot: 'bg-invalid',
  },
  muted: {
    base: 'border-line bg-neutral-bg/60 hover:bg-neutral-bg',
    active: 'border-ink-secondary bg-neutral-bg ring-2 ring-line-strong',
    value: 'text-ink-secondary',
    dot: 'bg-ink-muted',
  },
};

function StatTile({ label, value, detail, tone, isActive, onClick }: StatTileProps) {
  const styles = TONE_CLASSES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isActive}
      className={`w-full rounded-xl border px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring ${
        isActive ? styles.active : styles.base
      }`}
    >
      <div className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
        <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} aria-hidden="true" />
        <span>{label}</span>
      </div>
      <p
        className={`mt-1 font-mono text-[28px] font-bold leading-9 tracking-tight tabular-nums ${styles.value}`}
      >
        {value.toLocaleString('en-IN')}
      </p>
      <p className="mt-0.5 text-[11px] leading-4 text-ink-secondary">{detail}</p>
    </button>
  );
}
