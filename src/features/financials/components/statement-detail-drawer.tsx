import React, { useState } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  X,
  Lock,
  History,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ExternalLink,
  Plus,
  Building2,
  Receipt,
  FileDown,
  RotateCcw,
  Send,
  Loader2,
  Info,
} from 'lucide-react';
import { formatAuditMonthLabel, formatPHP } from '../ledger-types';
import { getStatement, getStatementPdfUrl } from '../statement-api';
import {
  extractStatementApiError,
  type Statement,
  type StatementChangedCurrent,
  type StatementDetail,
} from '../statement-types';

interface StatementDetailDrawerProps {
  statementId: number | null;
  onClose: () => void;
  canManageFinancials: boolean;
  canApproveFinancials: boolean;
  isPartner: boolean;
  onEnterMissingCategory: (
    unitId: number,
    auditMonth: string,
    categoryId: number
  ) => void;
  onPostAdjustment: (unitId: number, lockedAuditMonth: string) => void;
  onApproveStatement: (
    statementId: number,
    expectedNetProfit: number
  ) => Promise<StatementDetail>;
  onRequestReopen: (statement: Statement) => void;
  onRetrySend: (auditMonth: string, partnerId?: number) => Promise<void>;
}

function openExternalUrlSafely(url: string, filename?: string): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  if (filename && url.startsWith('blob:')) {
    anchor.title = filename;
  }
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export const StatementDetailDrawer: React.FC<StatementDetailDrawerProps> = ({
  statementId,
  onClose,
  canManageFinancials,
  canApproveFinancials,
  isPartner,
  onEnterMissingCategory,
  onPostAdjustment,
  onApproveStatement,
  onRequestReopen,
  onRetrySend,
}) => {
  const queryClient = useQueryClient();
  const [isApproving, setIsApproving] = useState(false);
  const [isFetchingPdf, setIsFetchingPdf] = useState(false);
  const [isRetryingSend, setIsRetryingSend] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [conflictState, setConflictState] = useState<{
    previousNetProfit: number;
    current: StatementChangedCurrent;
  } | null>(null);
  const [readyPdfLink, setReadyPdfLink] = useState<{
    url: string;
    filename: string;
  } | null>(null);

  const {
    data: response,
    isLoading,
    error: loadError,
    refetch,
  } = useQuery({
    queryKey: ['statement', statementId],
    queryFn: () => getStatement(statementId!),
    enabled: statementId !== null,
    refetchInterval: (query) => {
      const stmt = query.state.data?.data;
      if (stmt && stmt.status !== 'draft' && !stmt.pdf_available) {
        return 2000;
      }
      return false;
    },
  });

  if (statementId === null) return null;

  const detail = response?.data ?? null;
  const breakdown = detail?.breakdown ?? null;

  const statusLabel = detail
    ? detail.status === 'sent'
      ? 'Sent'
      : detail.status === 'approved'
      ? isPartner
        ? 'Ready'
        : 'Approved'
      : 'Draft'
    : 'Loading';

  const statusTone =
    detail?.status === 'sent'
      ? 'text-[var(--sage-text)]'
      : detail?.status === 'approved'
      ? 'text-[var(--brand)]'
      : 'text-[var(--text-secondary)]';

  const missingRequired =
    !isPartner && detail ? detail.missing_required_categories ?? [] : [];
  const hasMissingRequired = missingRequired.length > 0;
  const isLocked = detail
    ? detail.status === 'approved' || detail.status === 'sent'
    : false;
  const isInternal =
    breakdown?.kind === 'internal' || detail?.partner === null;
  const isNegativeRemittance =
    detail?.remittance !== null &&
    detail?.remittance !== undefined &&
    detail.remittance < 0;

  const canApproveNow =
    Boolean(detail) &&
    canApproveFinancials &&
    detail!.status === 'draft' &&
    detail!.month_ended &&
    !hasMissingRequired;

  const handleApproveClick = async () => {
    if (!detail || detail.net_profit === null) return;
    setActionError(null);
    setConflictState(null);
    setIsApproving(true);
    try {
      await onApproveStatement(detail.id, detail.net_profit);
      await refetch();
    } catch (err: unknown) {
      const extracted = extractStatementApiError(
        err,
        'Unable to approve statement.'
      );
      if (extracted.code === 'statement_changed' && extracted.current) {
        // Never retry silently: update screen with server values and require explicit re-confirmation
        setConflictState({
          previousNetProfit: detail.net_profit,
          current: extracted.current,
        });
        await queryClient.invalidateQueries({ queryKey: ['statements'] });
        await refetch();
      } else {
        setActionError(extracted.message);
      }
    } finally {
      setIsApproving(false);
    }
  };

  const handleOpenPdfClick = async () => {
    if (!detail || detail.status === 'draft') return;
    setActionError(null);
    setReadyPdfLink(null);
    setIsFetchingPdf(true);
    try {
      const res = await getStatementPdfUrl(detail.id);
      setReadyPdfLink({ url: res.data.url, filename: res.data.filename });
      openExternalUrlSafely(res.data.url, res.data.filename);
    } catch (err: unknown) {
      const extracted = extractStatementApiError(
        err,
        'Unable to retrieve PDF download link.'
      );
      setActionError(extracted.message);
      if (extracted.code === 'pdf_pending') {
        void refetch();
      }
    } finally {
      setIsFetchingPdf(false);
    }
  };

  const handleRetrySendClick = async () => {
    if (!detail) return;
    setActionError(null);
    setIsRetryingSend(true);
    try {
      await onRetrySend(detail.audit_month, detail.partner?.id);
      await refetch();
    } catch (err: unknown) {
      const extracted = extractStatementApiError(
        err,
        'Failed to retry sending statement.'
      );
      setActionError(extracted.message);
    } finally {
      setIsRetryingSend(false);
    }
  };

  const monthSlug = detail?.audit_month.slice(0, 7) ?? '';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span className="font-mono font-semibold text-[var(--brand-nav-text)]">
                {detail?.unit?.display_code ?? `Statement #${statementId}`}
              </span>
              {breakdown?.unit.property && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{breakdown.unit.property.name}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className={`font-semibold ${statusTone}`}>
                {statusLabel}
              </span>
              {detail?.is_live && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Live Draft
                  </span>
                </>
              )}
            </div>

            <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] tracking-tight mt-0.5 truncate">
              {detail?.unit?.name ?? 'Loading Statement...'}
            </h2>

            {detail && (
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-[var(--text-secondary)] mt-1 tabular-nums">
                <span>{formatAuditMonthLabel(detail.audit_month)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[var(--text-primary)]">
                    {detail.check_ins ?? 0}
                  </strong>{' '}
                  check-in{(detail.check_ins ?? 0) === 1 ? '' : 's'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[var(--text-primary)]">
                    {detail.nights ?? 0}
                  </strong>{' '}
                  night{(detail.nights ?? 0) === 1 ? '' : 's'}
                </span>
                {detail.partner?.name && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Owner: {detail.partner.name}</span>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer shrink-0"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {isLoading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-20 rounded-xl bg-[var(--bg-subtle)]" />
              <div className="h-44 rounded-xl bg-[var(--bg-subtle)]" />
              <div className="h-44 rounded-xl bg-[var(--bg-subtle)]" />
            </div>
          ) : loadError || !detail ? (
            <div className="p-4 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-wash)] text-[var(--danger-text)] flex items-start gap-2.5">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>
                {extractStatementApiError(
                  loadError,
                  'Could not load statement details.'
                ).message}
              </span>
            </div>
          ) : (
            <>
              {/* Optimistic Concurrency Conflict Banner (409 statement_changed) */}
              {conflictState && (
                <div className="p-4 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)] text-[var(--warn-text)] space-y-2">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold block">
                        Statement Numbers Changed During Review
                      </span>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        Net profit updated from{' '}
                        <span className="font-mono font-semibold">
                          {formatPHP(conflictState.previousNetProfit)}
                        </span>{' '}
                        to{' '}
                        <span className="font-mono font-semibold">
                          {formatPHP(conflictState.current.net_profit)}
                        </span>
                        {conflictState.current.remittance !== null && (
                          <>
                            {' '}
                            (remittance now{' '}
                            <span className="font-mono font-semibold">
                              {formatPHP(conflictState.current.remittance)}
                            </span>
                            )
                          </>
                        )}
                        . Please verify the refreshed breakdown below and click Approve again to confirm.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Generic Action Error */}
              {actionError && (
                <div className="p-3.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-wash)] text-[var(--danger-text)] flex items-start gap-2.5">
                  <AlertCircle className="size-4 shrink-0 mt-0.5" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* Staff-only Send Error Banner */}
              {!isPartner && detail.send_error && (
                <div className="p-3.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-wash)] text-[var(--danger-text)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="size-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold block">
                        Email Delivery Failed
                      </span>
                      <span className="text-[11px] opacity-90 block mt-0.5">
                        {detail.send_error}
                      </span>
                    </div>
                  </div>
                  {canApproveFinancials && (
                    <button
                      type="button"
                      onClick={() => void handleRetrySendClick()}
                      disabled={isRetryingSend}
                      className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--danger-border)] text-[var(--danger-text)] font-medium hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      <Send className="size-3.5" />
                      <span>{isRetryingSend ? 'Retrying...' : 'Retry Send'}</span>
                    </button>
                  )}
                </div>
              )}

              {/* PDF Preparing Notice */}
              {isLocked && !detail.pdf_available && (
                <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center gap-2.5">
                  <Loader2 className="size-4 animate-spin text-[var(--brand)] shrink-0" />
                  <span>
                    Preparing PDF statement… download will unlock automatically in a moment.
                  </span>
                </div>
              )}

              {/* Fresh PDF Link Ready Fallback */}
              {readyPdfLink && (
                <div className="p-3 rounded-xl border border-[var(--sage-border)] bg-[var(--sage-wash)]/55 text-[var(--sage-text)] flex items-center justify-between gap-2">
                  <span className="truncate">
                    Opened fresh statement link:{' '}
                    <strong className="font-mono">{readyPdfLink.filename}</strong>
                  </span>
                  <a
                    href={readyPdfLink.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Open Again</span>
                    <ExternalLink className="size-3" />
                  </a>
                </div>
              )}

              {/* Staff-only Reopen Trail */}
              {!isPartner && detail.status === 'draft' && detail.reopen_reason && (
                <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 flex items-start gap-2.5 text-[var(--text-secondary)]">
                  <RotateCcw className="size-4 text-[var(--brand)] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[var(--text-primary)] block">
                      Previously Reopened Draft
                    </span>
                    <span className="text-[11px] block mt-0.5">
                      Reason: “{detail.reopen_reason}”
                    </span>
                  </div>
                </div>
              )}

              {/* Locked Notice & Post Adjustment */}
              {isLocked && !isPartner && (
                <div className="p-3.5 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-[var(--warn-text)]">
                    <Lock className="size-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold block">
                        {statusLabel} Statement — Period Locked
                      </span>
                      <span className="text-[11px] opacity-90 block mt-0.5">
                        {detail.status === 'sent'
                          ? 'Sent statements are permanently locked. Post corrections as adjustments in an open month.'
                          : 'Ledger writes into this unit-month are blocked while approved. Reopen to edit directly or post an adjustment.'}
                      </span>
                    </div>
                  </div>
                  {canManageFinancials && (
                    <button
                      type="button"
                      onClick={() =>
                        onPostAdjustment(detail.unit_id, detail.audit_month)
                      }
                      className="px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--warn-border)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <History className="size-3.5" />
                      <span>Post Adjustment</span>
                    </button>
                  )}
                </div>
              )}

              {/* Staff-only Draft Audit Checklist */}
              {!isPartner && detail.status === 'draft' && (
                <div
                  className={`p-4 rounded-xl border space-y-3 ${
                    !detail.month_ended || hasMissingRequired
                      ? 'border-[var(--warn-border)] bg-[var(--warn-wash)]/55'
                      : 'border-[var(--sage-border)] bg-[var(--sage-wash)]/55'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {!detail.month_ended || hasMissingRequired ? (
                      <AlertTriangle className="size-4 text-[var(--warn-text)] shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="size-4 text-[var(--sage-text)] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <h3
                        className={`font-semibold ${
                          !detail.month_ended || hasMissingRequired
                            ? 'text-[var(--warn-text)]'
                            : 'text-[var(--sage-text)]'
                        }`}
                      >
                        {!detail.month_ended
                          ? 'Audit Month Still Open'
                          : hasMissingRequired
                          ? `${missingRequired.length} Required Monthly ${
                              missingRequired.length === 1 ? 'Entry' : 'Entries'
                            } Missing`
                          : 'Ready for Approval'}
                      </h3>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {!detail.month_ended
                          ? 'Statements cannot be approved until the audit month has ended.'
                          : hasMissingRequired
                          ? 'Approval is blocked until every required utility category has a row (₱0.00 counts).'
                          : 'All required monthly entries are present and figures are ready to freeze.'}
                      </p>
                    </div>
                  </div>

                  {hasMissingRequired && (
                    <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                      {missingRequired.map((cat) => (
                        <div
                          key={cat.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                        >
                          <div>
                            <span className="font-medium text-[var(--text-primary)] block">
                              {cat.name}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)] font-mono">
                              {cat.slug}
                            </span>
                          </div>
                          {canManageFinancials && (
                            <button
                              type="button"
                              onClick={() =>
                                onEnterMissingCategory(
                                  detail.unit_id,
                                  detail.audit_month,
                                  cat.id
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Plus className="size-3" />
                              <span>Enter Amount</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Breakdown Document */}
              {breakdown && (
                <>
                  {/* Income Section */}
                  <section className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
                    <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] flex items-center justify-between">
                      <h3 className="font-semibold text-[var(--text-primary)]">
                        Rental &amp; Other Income
                      </h3>
                      <span className="font-mono font-semibold text-[var(--sage-text)] tabular-nums">
                        {formatPHP(breakdown.gross_income)}
                      </span>
                    </div>

                    <div className="divide-y divide-[var(--border-subtle)]">
                      {breakdown.rental_lines.map((line) => (
                        <div
                          key={line.channel}
                          className="px-4 py-2.5 flex items-center justify-between gap-3"
                        >
                          <span className="text-[var(--text-primary)]">
                            Room Revenue ·{' '}
                            <span className="font-medium">{line.label}</span>
                          </span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {formatPHP(line.amount)}
                          </span>
                        </div>
                      ))}

                      {breakdown.other_income_lines.map((line, idx) => (
                        <div
                          key={`${line.label}-${idx}`}
                          className="px-4 py-2.5 flex items-center justify-between gap-3"
                        >
                          <span className="font-medium text-[var(--text-primary)]">
                            {line.label}
                          </span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {formatPHP(line.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Expense Lines Section */}
                  <section className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
                    <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] flex items-center justify-between">
                      <h3 className="font-semibold text-[var(--text-primary)]">
                        Operating Expenses
                      </h3>
                      <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                        {formatPHP(breakdown.total_expenses)}
                      </span>
                    </div>

                    {breakdown.expense_lines.length === 0 ? (
                      <div className="px-4 py-4 text-[var(--text-muted)] text-center">
                        No operating expenses recorded for this month.
                      </div>
                    ) : (
                      <div className="divide-y divide-[var(--border-subtle)]">
                        {breakdown.expense_lines.map((line) => (
                          <div
                            key={line.statement_line}
                            className="px-4 py-2.5 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-medium text-[var(--text-primary)]">
                                {line.label}
                              </span>
                              <span className="font-mono font-medium tabular-nums text-[var(--text-primary)] shrink-0">
                                {formatPHP(line.amount)}
                              </span>
                            </div>

                            {line.items.length > 0 && (
                              <div className="pl-3 border-l-2 border-[var(--border-subtle)] space-y-1">
                                {line.items.map((item, i) => (
                                  <div
                                    key={`${item.name}-${i}`}
                                    className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]"
                                  >
                                    <span>{item.name}</span>
                                    <span className="font-mono tabular-nums">
                                      {formatPHP(item.amount)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Net Profit & Settlement Waterfall */}
                  <section className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
                    <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] flex items-center justify-between">
                      <h3 className="font-semibold text-[var(--text-primary)]">
                        {isInternal
                          ? 'Profit & Loss Summary'
                          : 'Profit Split & Settlement'}
                      </h3>
                      {isInternal && (
                        <span className="text-[11px] font-medium text-[var(--text-secondary)] inline-flex items-center gap-1">
                          <Building2 className="size-3.5" />
                          <span>KM-Owned (Internal)</span>
                        </span>
                      )}
                    </div>

                    <div className="p-4 space-y-2.5 tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-secondary)]">
                          Net Profit (Gross Income − Total Expenses)
                        </span>
                        <span className="font-mono font-semibold text-[var(--text-primary)]">
                          {formatPHP(breakdown.net_profit)}
                        </span>
                      </div>

                      {isInternal ? (
                        <>
                          <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                            <span className="font-medium text-[var(--text-primary)]">
                              KM Operating Share (100% Company-Owned)
                            </span>
                            <span className="font-mono font-semibold text-[var(--text-primary)]">
                              {formatPHP(breakdown.km_share)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] pt-1">
                            Internal KM-owned units track P&amp;L only — no owner remittance or partner email is issued.
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-[var(--text-secondary)]">
                              KM Share
                            </span>
                            <span className="font-mono text-[var(--text-secondary)]">
                              {formatPHP(breakdown.km_share)}
                            </span>
                          </div>

                          <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-2">
                            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] block">
                              Remittance Breakdown
                            </span>
                            {breakdown.settlement_lines.map((line, idx) => (
                              <div
                                key={`${line.kind}-${idx}`}
                                className="flex items-center justify-between"
                              >
                                <span className="text-[var(--text-secondary)]">
                                  {line.label}
                                </span>
                                <span
                                  className={`font-mono ${
                                    line.kind === 'debit' || line.amount < 0
                                      ? 'text-[var(--danger-text)]'
                                      : line.kind === 'addback' ||
                                        line.kind === 'credit'
                                      ? 'text-[var(--sage-text)]'
                                      : 'text-[var(--text-primary)] font-medium'
                                  }`}
                                >
                                  {line.kind === 'addback' ||
                                  line.kind === 'credit'
                                    ? formatPHP(line.amount, true)
                                    : formatPHP(line.amount)}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div
                            className={`mt-2 pt-3 border-t border-[var(--border-strong)] flex items-center justify-between ${
                              isNegativeRemittance
                                ? 'text-[var(--danger-text)]'
                                : ''
                            }`}
                          >
                            <div>
                              <span className="font-serif text-base font-semibold block">
                                {breakdown.remittance_label ??
                                  (isNegativeRemittance
                                    ? 'Balance due from owner'
                                    : 'Total Amount for Remittance')}
                              </span>
                              {isNegativeRemittance && (
                                <span className="text-[11px] opacity-85 font-normal">
                                  Expenses &amp; owner debits exceeded owner share
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-lg font-semibold tabular-nums">
                              {formatPHP(breakdown.remittance)}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </section>

                  {/* Informational Adjustment Notes */}
                  {breakdown.adjustment_notes.length > 0 && (
                    <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-4 space-y-2">
                      <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                        <Info className="size-3.5 text-[var(--brand)] shrink-0" />
                        <span>Included Post-Approval Adjustment Notes</span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Already included in the totals above (shown for transparency):
                      </p>
                      <div className="space-y-1.5 pt-1">
                        {breakdown.adjustment_notes.map((note, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-3 text-[11px]"
                          >
                            <span className="text-[var(--text-primary)]">
                              {note.label}
                            </span>
                            <span className="font-mono tabular-nums text-[var(--text-secondary)] shrink-0">
                              {formatPHP(note.amount, true)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {detail && (
              <Link
                to={`/financial-ledger?unit_id=${detail.unit_id}&audit_month=${monthSlug}&from=reports`}
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Receipt className="size-3.5 text-[var(--brand)]" />
                <span>Inspect Ledger</span>
                <ExternalLink className="size-3 text-[var(--text-muted)]" />
              </Link>
            )}

            {detail && detail.status !== 'draft' && (
              <button
                type="button"
                onClick={() => void handleOpenPdfClick()}
                disabled={!detail.pdf_available || isFetchingPdf}
                title={
                  detail.pdf_available
                    ? 'Request fresh PDF link and open in new tab'
                    : 'PDF is still being prepared'
                }
                className="px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FileDown className="size-3.5 text-[var(--brand)]" />
                <span>
                  {!detail.pdf_available
                    ? 'Preparing PDF…'
                    : isFetchingPdf
                    ? 'Fetching Link…'
                    : 'Open PDF'}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {detail && canApproveFinancials && detail.status === 'approved' && (
              <button
                type="button"
                onClick={() => onRequestReopen(detail)}
                className="px-3.5 py-2 text-xs font-medium text-[var(--warn-text)] bg-[var(--warn-wash)] border border-[var(--warn-border)] rounded-lg hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <RotateCcw className="size-3.5" />
                <span>Reopen</span>
              </button>
            )}

            {detail && canApproveFinancials && detail.status === 'draft' && (
              <button
                type="button"
                onClick={() => void handleApproveClick()}
                disabled={!canApproveNow || isApproving}
                title={
                  !detail.month_ended
                    ? 'Cannot approve before month ends'
                    : hasMissingRequired
                    ? 'Complete required monthly entries before approving'
                    : 'Approve and lock this statement'
                }
                className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="size-3.5" />
                <span>
                  {isApproving
                    ? 'Approving...'
                    : conflictState
                    ? 'Confirm & Approve'
                    : 'Approve'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer whitespace-nowrap shrink-0"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
