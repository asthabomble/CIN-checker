import type { BatchSummary } from '../core/types';

interface SummaryBarProps {
  readonly summary: BatchSummary;
}

export function SummaryBar({ summary }: SummaryBarProps) {
  const announcement = [
    `Validated ${summary.total} identifier${summary.total === 1 ? '' : 's'}:`,
    `${summary.valid} valid format`,
    `${summary.unrecognisedCode} unrecognised code`,
    `${summary.invalid} invalid`,
    `${summary.unsupported} unsupported`,
    `${summary.withWarnings} with warnings`,
    `${summary.duplicates} duplicates.`,
  ].join(' ');

  return (
    <section aria-labelledby="summary-heading" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="summary-heading" className="text-sm font-semibold text-ink">
          Validation Summary
        </h2>
        <p className="text-xs text-ink-muted">
          {summary.emptyLines > 0
            ? `${summary.totalLines} input line${summary.totalLines === 1 ? '' : 's'} · ${summary.emptyLines} empty skipped`
            : `${summary.totalLines} input line${summary.totalLines === 1 ? '' : 's'}`}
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
          detail="Unique + duplicate entries"
          tone="neutral"
        />
        <StatTile
          label="Valid Format"
          value={summary.valid}
          detail={`${summary.validCin} CIN · ${summary.validLlpin} LLPIN`}
          tone="valid"
        />
        <StatTile
          label="Unrecognised Code"
          value={summary.unrecognisedCode}
          detail="Format OK, verify on MCA"
          tone="unrecognised"
        />
        <StatTile
          label="Invalid"
          value={summary.invalid}
          detail="Format or syntax errors"
          tone="invalid"
        />
        <StatTile
          label="Unsupported"
          value={summary.unsupported}
          detail="FCRN (out of scope)"
          tone="muted"
        />
      </div>

      {/* Orthogonal / overlapping flags clearly separated */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-line bg-surface-subtle px-4 py-2.5 text-xs">
        <span className="text-ink-muted">
          Overlapping flags{' '}
          <span className="hidden sm:inline">(counted inside the totals above):</span>
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-warn-ink">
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
            Warnings: <strong className="font-mono tabular-nums">{summary.withWarnings}</strong>
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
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
            Duplicates: <strong className="font-mono tabular-nums">{summary.duplicates}</strong>
          </span>
        </span>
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
}

const TONE_CLASSES: Readonly<Record<TileTone, { container: string; value: string; dot: string }>> = {
  neutral: {
    container: 'border-line bg-card',
    value: 'text-ink',
    dot: 'bg-ink-muted',
  },
  valid: {
    container: 'border-valid-border bg-valid-bg/60',
    value: 'text-valid',
    dot: 'bg-valid',
  },
  unrecognised: {
    container: 'border-dashed border-warn-border bg-warn-bg/60',
    value: 'text-warn-ink',
    dot: 'bg-warn-icon',
  },
  invalid: {
    container: 'border-invalid-border bg-invalid-bg/60',
    value: 'text-invalid',
    dot: 'bg-invalid',
  },
  muted: {
    container: 'border-line bg-neutral-bg/70',
    value: 'text-ink-secondary',
    dot: 'bg-ink-muted',
  },
};

function StatTile({ label, value, detail, tone }: StatTileProps) {
  const styles = TONE_CLASSES[tone];
  return (
    <div className={`rounded-xl border px-3.5 py-3 ${styles.container}`}>
      <div className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
        <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} aria-hidden="true" />
        <span>{label}</span>
      </div>
      <p className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${styles.value}`}>
        {value.toLocaleString('en-IN')}
      </p>
      <p className="mt-0.5 text-[11px] leading-4 text-ink-muted">{detail}</p>
    </div>
  );
}
