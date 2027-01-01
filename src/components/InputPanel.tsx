import type { KeyboardEvent } from 'react';

interface InputPanelProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onValidate: () => void;
  readonly onLoadSample: () => void;
  readonly onClear: () => void;
  readonly isCollapsed: boolean;
  readonly onToggleCollapse: () => void;
  readonly canCollapse: boolean;
  readonly isOutdated: boolean;
  readonly emptyError: string | null;
}

function countInputLines(text: string): {
  totalLines: number;
  identifierCount: number;
  emptyCount: number;
} {
  if (text.length === 0) {
    return { totalLines: 0, identifierCount: 0, emptyCount: 0 };
  }
  const lines = text.split(/\r?\n/);
  let identifierCount = 0;
  let emptyCount = 0;
  for (const line of lines) {
    if (line.trim().length === 0) {
      emptyCount++;
    } else {
      identifierCount++;
    }
  }
  return { totalLines: lines.length, identifierCount, emptyCount };
}

export function InputPanel({
  value,
  onChange,
  onValidate,
  onLoadSample,
  onClear,
  isCollapsed,
  onToggleCollapse,
  canCollapse,
  isOutdated,
  emptyError,
}: InputPanelProps) {
  const { identifierCount, emptyCount } = countInputLines(value);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      onValidate();
    }
  };

  if (isCollapsed && canCollapse) {
    return (
      <section
        aria-label="Collapsed identifier input"
        className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line bg-card px-4 py-3 shadow-[0_1px_3px_rgba(16,24,40,0.04)] sm:px-5"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-semibold text-ink">Input identifiers</span>
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            {identifierCount} identifier{identifierCount === 1 ? '' : 's'}
            {emptyCount > 0 ? ` · ${emptyCount} empty skipped` : ''}
          </span>
          {isOutdated && (
            <span className="rounded-full border border-warn-border bg-warn-bg px-2.5 py-0.5 text-[11px] font-medium text-warn-ink">
              Modified since last check
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isOutdated && (
            <button
              type="button"
              onClick={onValidate}
              className="inline-flex min-h-[38px] items-center justify-center rounded-[7px] bg-brand px-3.5 text-sm font-medium text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring"
            >
              Re-validate
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[7px] border border-line bg-card px-3.5 text-sm font-medium text-ink transition-colors hover:bg-neutral-bg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring"
          >
            <span>Edit input</span>
            <svg
              className="h-4 w-4 text-ink-muted"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              aria-hidden="true"
            >
              <path d="M5 7.5 10 12.5 15 7.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="input-panel-label"
      className="rounded-[14px] border border-line bg-card p-4 shadow-[0_1px_3px_rgba(16,24,40,0.04)] sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          id="input-panel-label"
          htmlFor="identifiers-textarea"
          className="text-sm font-semibold text-ink"
        >
          Enter CINs or LLPINs <span className="font-normal text-ink-muted">(one per line)</span>
        </label>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs tabular-nums text-ink-muted" aria-live="polite">
            {identifierCount} identifier{identifierCount === 1 ? '' : 's'}
            {emptyCount > 0 ? ` · ${emptyCount} empty` : ''}
          </span>
          {canCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-neutral-bg hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring"
            >
              <span>Collapse</span>
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                aria-hidden="true"
              >
                <path d="M5 12.5 10 7.5 15 12.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <textarea
        id="identifiers-textarea"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        rows={6}
        spellCheck={false}
        autoCapitalize="characters"
        autoCorrect="off"
        placeholder={'L17110MH1973PLC019786\nAAA-1234\nU67190PN2021PTC206097'}
        aria-describedby="input-format-hint"
        aria-invalid={emptyError ? 'true' : undefined}
        className={`mt-2.5 w-full resize-y rounded-[8px] border bg-card px-3.5 py-3 font-mono text-[13px] leading-6 text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-[3px] ${
          emptyError
            ? 'border-invalid focus:border-invalid focus:ring-invalid-bg'
            : 'border-line-strong focus:border-accent focus:ring-brand-ring'
        }`}
      />

      <p id="input-format-hint" className="mt-2 text-xs leading-5 text-ink-muted">
        Expected formats: 21-character CIN (e.g.{' '}
        <code className="rounded bg-neutral-bg px-1 py-0.5 font-mono text-[11px] text-ink">
          L17110MH1973PLC019786
        </code>
        ) or 8-character LLPIN with hyphen (e.g.{' '}
        <code className="rounded bg-neutral-bg px-1 py-0.5 font-mono text-[11px] text-ink">
          AAA-1234
        </code>
        ). Leading/trailing spaces and lowercase letters are normalized automatically.
      </p>

      {emptyError && (
        <p
          role="alert"
          className="mt-2.5 rounded-lg border border-invalid-border bg-invalid-bg px-3 py-2 text-xs font-medium text-invalid"
        >
          {emptyError}
        </p>
      )}

      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onValidate}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] bg-brand px-4 text-sm font-medium text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring sm:min-h-[38px]"
          >
            Validate identifiers
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-accent bg-card px-4 text-sm font-medium text-brand transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring sm:min-h-[38px]"
          >
            Load sample data
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={value.length === 0 && !canCollapse}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-line bg-card px-4 text-sm font-medium text-ink-secondary transition-colors hover:bg-neutral-bg hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[38px]"
          >
            Clear
          </button>
        </div>

        <p className="hidden text-xs text-ink-muted sm:block">
          Shortcut:{' '}
          <kbd className="rounded border border-line bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
            Ctrl
          </kbd>{' '}
          /{' '}
          <kbd className="rounded border border-line bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
            ⌘
          </kbd>{' '}
          +{' '}
          <kbd className="rounded border border-line bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
            Enter
          </kbd>
        </p>
      </div>
    </section>
  );
}
