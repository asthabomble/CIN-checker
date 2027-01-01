import { useState } from 'react';
import type {
  IdentifierSegment,
  SegmentStatus,
  ValidationIssue,
  ValidationResult,
} from '../core/types';

interface SegmentBreakdownProps {
  readonly result: ValidationResult;
}

const SEGMENT_STYLES: Readonly<
  Record<SegmentStatus, { box: string; raw: string; badge: string; label: string }>
> = {
  valid: {
    box: 'border-valid-border bg-valid-bg/50',
    raw: 'text-ink',
    badge: 'text-valid',
    label: 'Valid',
  },
  warning: {
    box: 'border-dashed border-warn-border bg-warn-bg/70',
    raw: 'text-warn-ink',
    badge: 'text-warn-ink',
    label: 'Check',
  },
  error: {
    box: 'border-invalid-border bg-invalid-bg/70',
    raw: 'text-invalid',
    badge: 'text-invalid',
    label: 'Error',
  },
  info: {
    box: 'border-line-strong bg-neutral-bg/80',
    raw: 'text-ink',
    badge: 'text-ink-secondary',
    label: 'Note',
  },
};

function formatPositionLabel(segment: IdentifierSegment): string {
  if (segment.key === 'whole') {
    return segment.end === 0 ? 'Empty' : `${segment.end} chars`;
  }
  if (segment.start === segment.end) {
    return `after pos ${segment.start}`;
  }
  const oneBasedStart = segment.start + 1;
  const oneBasedEnd = segment.end;
  return oneBasedStart === oneBasedEnd
    ? `pos ${oneBasedStart}`
    : `pos ${oneBasedStart}–${oneBasedEnd}`;
}

export function SegmentBreakdown({ result }: SegmentBreakdownProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const handleCopySuggestion = async (suggestion: string) => {
    try {
      await navigator.clipboard.writeText(suggestion);
      setCopyState('copied');
      window.setTimeout(() => setCopyState('idle'), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts — keep input unmodified.
      setCopyState('failed');
      window.setTimeout(() => setCopyState('idle'), 2500);
    }
  };

  const hasStructuredSegments =
    result.segments.length > 1 ||
    (result.segments.length === 1 && result.segments[0]?.key !== 'whole');

  return (
    <div className="space-y-3 rounded-lg border border-line bg-card p-3.5 sm:p-4">
      {/* Header + suggested correction copy action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
            {hasStructuredSegments ? 'Segment-by-segment breakdown' : 'Input analysis'}
          </h4>
          <span className="font-mono text-[11px] text-ink-muted">
            {result.normalized.length} char{result.normalized.length === 1 ? '' : 's'}
          </span>
        </div>

        {result.suggestedCorrection && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-ink-secondary">
              Suggested:{' '}
              <code className="rounded border border-line bg-neutral-bg px-1.5 py-0.5 font-mono text-xs font-semibold text-ink">
                {result.suggestedCorrection}
              </code>
            </span>
            <button
              type="button"
              onClick={() => void handleCopySuggestion(result.suggestedCorrection!)}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-[6px] border border-accent bg-card px-2.5 text-[11px] font-medium text-brand transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ring"
            >
              {copyState === 'copied' ? (
                <>
                  <svg className="h-3 w-3 text-valid" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M3.5 8.5 6.5 11.5 12.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="text-valid">Copied</span>
                </>
              ) : copyState === 'failed' ? (
                <span className="text-warn-ink">Copy manually</span>
              ) : (
                <>
                  <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <rect x="5.5" y="5.5" width="7" height="7" rx="1.2" />
                    <path d="M3.5 10.5V4a1.2 1.2 0 0 1 1.2-1.2H10" strokeLinecap="round" />
                  </svg>
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Visual character-position segment strip */}
      <div className="flex flex-wrap gap-2">
        {result.segments.map((segment, index) => {
          const style = SEGMENT_STYLES[segment.status];
          return (
            <div
              key={`${segment.key}-${index}`}
              className={`min-w-[84px] max-w-full rounded-lg border px-2.5 py-2 ${style.box} ${
                segment.key === 'whole' ? 'w-full' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-medium">
                <span className="text-ink-muted">{formatPositionLabel(segment)}</span>
                <span className={`inline-flex items-center gap-0.5 ${style.badge}`}>
                  <SegmentIcon status={segment.status} />
                  <span>{style.label}</span>
                </span>
              </div>
              <p
                className={`mt-1 break-all font-mono text-sm font-semibold tabular-nums ${style.raw}`}
              >
                {segment.raw.length === 0
                  ? '(missing)'
                  : segment.raw.replace(/ /g, '␣')}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-ink-secondary">
                {segment.label}
              </p>
              <p className="mt-0.5 break-words text-[11px] leading-4 text-ink-muted">
                {segment.description.replace(' (Legacy: Orissa)', ' (formerly Orissa)')}
              </p>
            </div>
          );
        })}
      </div>

      {/* Full issues list */}
      {result.issues.length > 0 ? (
        <div className="space-y-1.5 pt-1">
          <h5 className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Validation Messages ({result.issues.length})
          </h5>
          <ul className="space-y-1.5">
            {result.issues.map((issue, idx) => (
              <IssueItem key={`${issue.code}-${idx}`} issue={issue} />
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-xs text-valid">
          All structural checks passed with no warnings or notes.
        </p>
      )}
    </div>
  );
}

function SegmentIcon({ status }: { readonly status: SegmentStatus }) {
  if (status === 'valid') {
    return (
      <svg className="h-3 w-3 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (status === 'error') {
    return (
      <svg className="h-3 w-3 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
        <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" strokeLinecap="round" />
      </svg>
    );
  }
  if (status === 'warning') {
    return (
      <svg className="h-3 w-3 shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M7.1 2.2a1 1 0 0 1 1.8 0l5.3 9.7a1 1 0 0 1-.9 1.5H2.7a1 1 0 0 1-.9-1.5l5.3-9.7ZM8 5.5a.7.7 0 0 0-.7.7v2.7a.7.7 0 1 0 1.4 0V6.2a.7.7 0 0 0-.7-.7Zm0 6.1a.85.85 0 1 0 0-1.7.85.85 0 0 0 0 1.7Z" />
      </svg>
    );
  }
  return (
    <svg className="h-3 w-3 shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm0 3a.85.85 0 1 1 0 1.7.85.85 0 0 1 0-1.7Zm.75 6.5h-1.5V7.5h1.5V11Z" />
    </svg>
  );
}

function IssueItem({ issue }: { readonly issue: ValidationIssue }) {
  const isError = issue.severity === 'error';
  const isWarning = issue.severity === 'warning';
  const containerClass = isError
    ? 'border-l-2 border-invalid bg-invalid-bg/70 text-invalid'
    : isWarning
      ? 'border-l-2 border-warn-icon bg-warn-bg/80 text-warn-ink'
      : 'border-l-2 border-line-strong bg-neutral-bg/80 text-ink-secondary';
  const label = isError ? 'Error' : isWarning ? 'Warning' : 'Note';

  return (
    <li className={`break-words rounded-r-md px-3 py-2 text-xs leading-5 ${containerClass}`}>
      <span className="font-semibold">{label}:</span>{' '}
      {issue.message.replace(' (Legacy: Orissa)', ' (formerly Orissa)')}
      {issue.hint && (
        <span className="mt-0.5 block text-[11px] opacity-90">{issue.hint}</span>
      )}
    </li>
  );
}
