import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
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
  FileBarChart2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { RowActionMenu, type RowActionItem } from '@/components/ui/row-action-menu';
import {
  formatAuditMonthLabel,
  formatPHP,
  type LedgerRow,
  type StoreLedgerBody,
  type UpdateLedgerBody,
} from '../ledger-types';
import type { TransactionCategory } from '../types';
import {
  createLedgerEntry,
  listLedger,
  updateLedgerEntry,
  voidLedgerEntry,
} from '../ledger-api';
import { getStatement, getStatementPdfUrl } from '../statement-api';
import {
  extractStatementApiError,
  type Statement,
  type StatementChangedCurrent,
  type StatementDetail,
} from '../statement-types';
import { FINANCIAL_LABELS } from '../terminology';
import {
  InlineLedgerRowEditor,
  InlineMissingBillForm,
} from './statement-inline-editors';

interface StatementPreviewPaneProps {
  statementId: number | null;
  categories: TransactionCategory[];
  canManageFinancials: boolean;
  canApproveFinancials: boolean;
  isPartner: boolean;
  onPostAdjustment: (unitId: number, lockedAuditMonth: string) => void;
  onApproveStatement: (
    statementId: number,
    expectedNetProfit: number
  ) => Promise<StatementDetail>;
  onRequestReopen: (statement: Statement) => void;
  onSendToOwner: (statement: StatementDetail) => void;
  onRetrySend: (auditMonth: string, partnerId?: number) => Promise<void>;
  onNotify?: (type: 'success' | 'error', message: string) => void;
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

export const StatementPreviewPane: React.FC<StatementPreviewPaneProps> = ({
  statementId,
  categories,
  canManageFinancials,
  canApproveFinancials,
  isPartner,
  onPostAdjustment,
  onApproveStatement,
  onRequestReopen,
  onSendToOwner,
  onRetrySend,
  onNotify,
}) => {
  const navigate = useNavigate();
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

  // Inline missing-bill & accordion line expansion state
  const [enteringMissingCatId, setEnteringMissingCatId] = useState<
    number | null
  >(null);
  const [expandedLineKeys, setExpandedLineKeys] = useState<Set<string>>(
    () => new Set()
  );

  const toggleLineKey = (key: string) => {
    setExpandedLineKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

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

  const detail = response?.data ?? null;
  const monthSlug = detail?.audit_month.slice(0, 7) ?? '';

  // Load underlying unit-month ledger rows so statement lines expand inline
  const { data: unitLedgerData } = useQuery({
    queryKey: ['ledger', 'statement-preview', detail?.unit_id, monthSlug],
    queryFn: () =>
      listLedger({
        unit_id: detail!.unit_id,
        audit_month: monthSlug,
        per_page: 200,
      }),
    enabled: Boolean(detail?.unit_id && monthSlug),
  });

  const unitLedgerRows: LedgerRow[] = useMemo(
    () => (unitLedgerData?.data ?? []).filter((r) => !r.is_voided),
    [unitLedgerData?.data]
  );

  const categoryById = useMemo(() => {
    const map = new Map<number, TransactionCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const invalidateAllFinancials = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['statements'] }),
      queryClient.invalidateQueries({ queryKey: ['statement'] }),
      queryClient.invalidateQueries({ queryKey: ['ledger'] }),
      queryClient.invalidateQueries({ queryKey: ['financial-summary'] }),
    ]);
  };

  const handleSaveMissingBill = async (
    payload: StoreLedgerBody,
    categoryName: string
  ) => {
    const res = await createLedgerEntry(payload);
    setEnteringMissingCatId(null);
    await invalidateAllFinancials();
    onNotify?.(
      'success',
      `Saved ${categoryName} (${formatPHP(res.data.amount)}). Statement totals updated.`
    );
  };

  const handleSaveLedgerRow = async (id: number, payload: UpdateLedgerBody) => {
    const res = await updateLedgerEntry(id, payload);
    await invalidateAllFinancials();
    onNotify?.(
      'success',
      `Updated ${res.data.category?.name ?? 'entry'} (${formatPHP(res.data.amount)}). Statement totals updated.`
    );
  };

  const handleVoidLedgerRow = async (id: number, reason?: string) => {
    await voidLedgerEntry(id, reason);
    await invalidateAllFinancials();
    onNotify?.('success', 'Entry voided. Statement totals updated.');
  };

  if (statementId === null) {
    return (
      <div className="h-full flex items-center justify-center p-8 text-center">
        <div className="max-w-xs space-y-2">
          <FileBarChart2 className="size-8 mx-auto text-[var(--text-muted)]" />
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Select a unit to preview
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Choose a unit from the list on the left to inspect its monthly statement breakdown, enter missing bills, download the PDF, or approve it.
          </p>
        </div>
      </div>
    );
  }

  const breakdown = detail?.breakdown ?? null;
  const bookedNights = breakdown?.nights ?? detail?.nights ?? 0;

  const statusLabel = detail
    ? detail.status === 'sent'
      ? 'Sent'
      : detail.status === 'approved'
      ? isPartner
        ? 'Ready'
        : 'Approved'
      : 'Draft'
    : 'Loading';

  const statusBadgeClass =
    detail?.status === 'sent'
      ? 'bg-[var(--sage-wash)] text-[var(--sage-text)] border-[var(--sage-border)]'
      : detail?.status === 'approved'
      ? 'bg-[var(--brand-nav-bg)] text-[var(--brand-nav-text)] border-[var(--brand-nav-border)]'
      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]';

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

  // Match statement line items to underlying ledger rows
  const rowsForRentalChannel = (channel: string): LedgerRow[] =>
    unitLedgerRows.filter((row) => {
      if (row.treatment !== 'operating' || row.type !== 'income') return false;
      const sl =
        row.category?.statement_line ??
        categoryById.get(row.category_id)?.statement_line;
      if (sl !== 'room_revenue') return false;
      return (row.channel || 'direct') === channel;
    });

  const rowsForOtherIncome = (label: string): LedgerRow[] =>
    unitLedgerRows.filter((row) => {
      if (row.treatment !== 'operating' || row.type !== 'income') return false;
      const cat = categoryById.get(row.category_id);
      const sl = row.category?.statement_line ?? cat?.statement_line;
      if (sl === 'room_revenue') return false;
      const catName = row.category?.name ?? cat?.name;
      return catName === label;
    });

  const rowsForExpenseLine = (statementLine: string): LedgerRow[] =>
    unitLedgerRows.filter((row) => {
      if (row.treatment !== 'operating' || row.type !== 'expense') return false;
      const cat = categoryById.get(row.category_id);
      const sl =
        row.category?.statement_line ||
        cat?.statement_line ||
        row.category?.slug ||
        cat?.slug;
      return sl === statementLine;
    });

  const rowsForSettlementLine = (line: {
    kind: 'net_share' | 'addback' | 'credit' | 'debit';
    label: string;
  }): LedgerRow[] => {
    if (line.kind === 'addback') {
      return unitLedgerRows.filter((row) => {
        if (row.treatment !== 'operating' || row.type !== 'expense') return false;
        return Boolean(categoryById.get(row.category_id)?.owner_addback);
      });
    }
    if (line.kind === 'credit') {
      return unitLedgerRows.filter((row) => {
        if (row.treatment !== 'owner_settlement' || row.type !== 'income')
          return false;
        const catName =
          row.category?.name ?? categoryById.get(row.category_id)?.name;
        const rowLabel = row.description?.trim() || catName;
        return rowLabel === line.label;
      });
    }
    if (line.kind === 'debit') {
      return unitLedgerRows.filter((row) => {
        if (row.treatment !== 'owner_settlement' || row.type !== 'expense')
          return false;
        const catName =
          row.category?.name ?? categoryById.get(row.category_id)?.name;
        const rowLabel = row.description?.trim() || catName;
        return rowLabel === line.label;
      });
    }
    return [];
  };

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

  const handleDownloadPdfClick = async () => {
    if (!detail || detail.status === 'draft' || !detail.pdf_available) return;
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

  const secondaryActions: RowActionItem[] = [];
  if (detail) {
    if (canApproveFinancials && detail.status === 'draft') {
      secondaryActions.push({
        label: isApproving
          ? 'Approving...'
          : conflictState
          ? 'Confirm & Approve'
          : 'Approve',
        icon: <CheckCircle2 className="size-3.5" />,
        disabled: !canApproveNow || isApproving,
        disabledTitle: !detail.month_ended
          ? `Cannot approve before ${FINANCIAL_LABELS.auditMonth.toLowerCase()} ends`
          : hasMissingRequired
          ? 'Enter missing monthly bills before approving'
          : 'Not eligible for approval',
        onClick: () => void handleApproveClick(),
      });
    }

    if (canApproveFinancials && detail.status === 'approved') {
      secondaryActions.push({
        label: 'Reopen Draft',
        icon: <RotateCcw className="size-3.5" />,
        tone: 'warn',
        onClick: () => onRequestReopen(detail),
      });
    }

    if (canManageFinancials && !isPartner && isLocked) {
      secondaryActions.push({
        label: 'Post Adjustment',
        icon: <History className="size-3.5" />,
        onClick: () => onPostAdjustment(detail.unit_id, detail.audit_month),
      });
    }

    secondaryActions.push({
      label: 'Open Full Ledger',
      icon: <Receipt className="size-3.5" />,
      onClick: () =>
        navigate(
          `/financial-ledger?unit_id=${detail.unit_id}&audit_month=${monthSlug}&from=reports`
        ),
    });
  }

  const showSendToOwnerButton =
    Boolean(detail) &&
    !isPartner &&
    canApproveFinancials &&
    !isInternal &&
    Boolean(detail?.partner?.name);

  const extraSettlementLines =
    breakdown?.settlement_lines.filter((line) => line.kind !== 'net_share') ??
    [];

  const pdfButtonDisabled =
    !detail ||
    detail.status === 'draft' ||
    !detail.pdf_available ||
    isFetchingPdf;

  const pdfButtonTitle = !detail
    ? 'Loading statement...'
    : detail.status === 'draft'
    ? 'Approve this statement to unlock the PDF download'
    : !detail.pdf_available
    ? 'Preparing printable PDF...'
    : 'Download statement PDF';

  const kmSharePercent =
    breakdown?.partner_share_percent !== null &&
    breakdown?.partner_share_percent !== undefined
      ? 100 - breakdown.partner_share_percent
      : null;

  const renderExpandableLine = (params: {
    lineKey: string;
    label: React.ReactNode;
    amount: number;
    amountClassName?: string;
    subItems?: { name: string; amount: number }[];
    matchedRows: LedgerRow[];
    formatSigned?: boolean;
  }) => {
    const {
      lineKey,
      label,
      amount,
      amountClassName = 'text-[var(--text-primary)]',
      subItems = [],
      matchedRows,
      formatSigned = false,
    } = params;
    const isExpanded = expandedLineKeys.has(lineKey);
    const hasRows = matchedRows.length > 0;

    return (
      <div key={lineKey} className="py-1">
        <button
          type="button"
          onClick={() => hasRows && toggleLineKey(lineKey)}
          className={`w-full py-1.5 px-2 -mx-2 rounded-lg flex items-center justify-between gap-3 text-left transition-colors ${
            hasRows
              ? 'hover:bg-[var(--bg-hover)] cursor-pointer'
              : 'cursor-default'
          } ${isExpanded ? 'bg-[var(--bg-subtle)]/70' : ''}`}
          aria-expanded={hasRows ? isExpanded : undefined}
        >
          <span className="flex items-center gap-1.5 min-w-0 text-[var(--text-primary)]">
            {hasRows ? (
              isExpanded ? (
                <ChevronDown className="size-3.5 text-[var(--brand)] shrink-0" />
              ) : (
                <ChevronRight className="size-3.5 text-[var(--text-muted)] shrink-0" />
              )
            ) : (
              <span className="size-3.5 shrink-0" />
            )}
            <span className="truncate">{label}</span>
            {hasRows && matchedRows.length > 1 && (
              <span className="text-[10px] text-[var(--text-muted)] font-mono shrink-0">
                ({matchedRows.length})
              </span>
            )}
          </span>
          <span
            className={`font-mono tabular-nums shrink-0 ${amountClassName}`}
          >
            {formatSigned ? formatPHP(amount, true) : formatPHP(amount)}
          </span>
        </button>

        {!isExpanded && subItems.length > 0 && (
          <div className="ml-5 pl-3 border-l-2 border-[var(--border-subtle)] space-y-1 pb-1">
            {subItems.map((item, i) => (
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

        {isExpanded && hasRows && (
          <div className="mt-1.5 mb-2 ml-3 pl-3 border-l-2 border-[var(--brand-nav-border)] space-y-2">
            {matchedRows.map((row) => (
              <InlineLedgerRowEditor
                key={`${row.id}-${row.amount}-${row.description ?? ''}-${row.transaction_date}-${row.quantity}`}
                row={row}
                isPeriodLocked={isLocked}
                canWrite={canManageFinancials && !isPartner}
                bookedNights={bookedNights}
                onSave={handleSaveLedgerRow}
                onVoid={handleVoidLedgerRow}
                onCancel={
                  matchedRows.length === 1
                    ? () => toggleLineKey(lineKey)
                    : undefined
                }
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Compact Top Action Bar */}
      <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0 flex items-center gap-2">
          <span className="font-mono text-xs font-semibold text-[var(--brand-nav-text)] whitespace-nowrap">
            {detail?.unit?.display_code ?? `Statement #${statementId}`}
          </span>
          {detail && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium whitespace-nowrap ${statusBadgeClass}`}
            >
              {isLocked && <Lock className="size-3" />}
              <span>{statusLabel}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* 1) Download PDF */}
          <button
            type="button"
            onClick={() => void handleDownloadPdfClick()}
            disabled={pdfButtonDisabled}
            title={pdfButtonTitle}
            className="h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {detail && isLocked && !detail.pdf_available ? (
              <Loader2 className="size-3.5 animate-spin text-[var(--brand)]" />
            ) : (
              <FileDown className="size-3.5 text-[var(--brand)]" />
            )}
            <span>
              {detail && isLocked && !detail.pdf_available
                ? 'Preparing PDF…'
                : isFetchingPdf
                ? 'Fetching PDF…'
                : 'Download PDF'}
            </span>
          </button>

          {/* 2) Send to <Owner Name> */}
          {showSendToOwnerButton && detail?.partner?.name && (
            <button
              type="button"
              onClick={() => {
                if (detail.send_error) {
                  void handleRetrySendClick();
                } else {
                  onSendToOwner(detail);
                }
              }}
              disabled={detail.status === 'draft' || isRetryingSend}
              title={
                detail.status === 'draft'
                  ? 'Approve this statement before sending to the owner'
                  : `Send statement to ${detail.partner.name}`
              }
              className="h-8 px-3 rounded-lg bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              <Send className="size-3.5" />
              <span>
                {isRetryingSend
                  ? 'Sending...'
                  : `Send to ${detail.partner.name}`}
              </span>
            </button>
          )}

          {/* 3) Compact overflow menu */}
          {secondaryActions.length > 0 && (
            <div className="border border-[var(--border-strong)] rounded-lg bg-[var(--bg-surface)]">
              <RowActionMenu
                items={secondaryActions}
                label="Statement actions"
              />
            </div>
          )}
        </div>
      </div>

      {/* Scrollable Printable Paper Preview */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[var(--bg-subtle)]/45 space-y-4">
        {isLoading ? (
          <div className="max-w-2xl mx-auto rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 space-y-4 animate-pulse">
            <div className="h-16 rounded-lg bg-[var(--bg-subtle)]" />
            <div className="h-36 rounded-lg bg-[var(--bg-subtle)]" />
            <div className="h-36 rounded-lg bg-[var(--bg-subtle)]" />
          </div>
        ) : loadError || !detail ? (
          <div className="max-w-2xl mx-auto p-4 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-wash)] text-[var(--danger-text)] flex items-start gap-2.5 text-xs">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>
              {extractStatementApiError(
                loadError,
                'Could not load statement details.'
              ).message}
            </span>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto space-y-3.5 text-xs">
            {/* Conflict Banner (409 statement_changed) */}
            {conflictState && (
              <div className="p-4 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)] text-[var(--warn-text)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block">
                      Statement Numbers Changed During Review
                    </span>
                    <p className="text-[11px] opacity-90 mt-0.5">
                      Net profit updated from{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {formatPHP(conflictState.previousNetProfit)}
                      </span>{' '}
                      to{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {formatPHP(conflictState.current.net_profit)}
                      </span>
                      . Please review the updated figures below before confirming approval.
                    </p>
                  </div>
                </div>
                {canApproveNow && (
                  <button
                    type="button"
                    onClick={() => void handleApproveClick()}
                    disabled={isApproving}
                    className="px-3 py-1.5 rounded-lg bg-[var(--cta)] text-[var(--cta-fg)] font-medium hover:bg-[var(--cta-hover)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="size-3.5" />
                    <span>
                      {isApproving ? 'Approving...' : 'Confirm & Approve'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Action Error */}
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

            {/* Fresh PDF Link Fallback */}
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
              <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-start gap-2.5 text-[var(--text-secondary)]">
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

            {/* Missing Monthly Bill Inline Entry / Open Audit Month Callout */}
            {!isPartner &&
              detail.status === 'draft' &&
              (!detail.month_ended || hasMissingRequired) && (
                <div className="p-4 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)]/70 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="size-4 text-[var(--warn-text)] shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-semibold text-[var(--warn-text)]">
                        {!detail.month_ended
                          ? `${FINANCIAL_LABELS.auditMonth} Still Open`
                          : `Missing Monthly ${
                              missingRequired.length === 1 ? 'Bill' : 'Bills'
                            } (${missingRequired.length})`}
                      </h3>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {!detail.month_ended
                          ? 'Figures update live as bookings and entries arrive. Statements can be approved once this audit month ends.'
                          : 'Enter each required bill right below before approving (₱0.00 requires a short reason note).'}
                      </p>
                    </div>
                  </div>

                  {hasMissingRequired && (
                    <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                      {missingRequired.map((cat) => {
                        const isEnteringThis = enteringMissingCatId === cat.id;
                        return (
                          <div key={cat.id} className="px-3.5 py-2.5">
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-medium text-[var(--text-primary)]">
                                {cat.name}
                              </span>
                              {canManageFinancials && !isEnteringThis && (
                                <button
                                  type="button"
                                  onClick={() => setEnteringMissingCatId(cat.id)}
                                  className="px-2.5 py-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Plus className="size-3" />
                                  <span>Enter</span>
                                </button>
                              )}
                            </div>

                            {isEnteringThis && canManageFinancials && (
                              <InlineMissingBillForm
                                unitId={detail.unit_id}
                                auditMonth={detail.audit_month}
                                category={cat}
                                bookedNights={bookedNights}
                                onSave={(payload) =>
                                  handleSaveMissingBill(payload, cat.name)
                                }
                                onCancel={() => setEnteringMissingCatId(null)}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

            {/* Printable Statement Sheet */}
            {breakdown && (
              <article className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] overflow-hidden">
                {/* Sheet Header */}
                <header className="px-6 py-5 border-b border-[var(--border-strong)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)] block">
                      {isInternal
                        ? 'Internal Profit & Loss'
                        : 'Owner Statement of Account'}
                    </span>
                    <div className="flex flex-wrap items-baseline gap-2 mt-1">
                      <span className="font-mono text-xs font-semibold text-[var(--brand-nav-text)] whitespace-nowrap">
                        {breakdown.unit.display_code}
                      </span>
                      <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] tracking-tight">
                        {breakdown.unit.name}
                      </h2>
                    </div>
                    {breakdown.unit.property && (
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {breakdown.unit.property.name}
                      </p>
                    )}
                  </div>

                  <div className="sm:text-right text-xs space-y-1 shrink-0 tabular-nums">
                    <div className="font-medium text-[var(--text-primary)]">
                      {formatAuditMonthLabel(detail.audit_month)}
                    </div>
                    <div className="text-[var(--text-secondary)]">
                      {breakdown.partner?.name ? (
                        <span>Owner: {breakdown.partner.name}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="size-3" />
                          <span>KM-owned</span>
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {breakdown.check_ins} check-in
                      {breakdown.check_ins === 1 ? '' : 's'} · {breakdown.nights}{' '}
                      night{breakdown.nights === 1 ? '' : 's'}
                    </div>
                  </div>
                </header>

                {/* Sheet Body */}
                <div className="p-6 space-y-6">
                  {unitLedgerRows.length > 0 && !isPartner && (
                    <p className="text-[11px] text-[var(--text-muted)] -mt-2">
                      Click any line item below to view or edit its underlying transactions in place.
                    </p>
                  )}

                  {/* Income */}
                  <section>
                    <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        {FINANCIAL_LABELS.moneyIn}
                      </h3>
                      <span className="font-mono font-semibold text-[var(--sage-text)] tabular-nums">
                        {formatPHP(breakdown.gross_income)}
                      </span>
                    </div>

                    <div className="divide-y divide-[var(--border-subtle)]/70">
                      {breakdown.rental_lines.map((line) =>
                        renderExpandableLine({
                          lineKey: `rental:${line.channel}`,
                          label: (
                            <>
                              Room Revenue ·{' '}
                              <span className="font-medium">{line.label}</span>
                            </>
                          ),
                          amount: line.amount,
                          matchedRows: rowsForRentalChannel(line.channel),
                        })
                      )}

                      {breakdown.other_income_lines.map((line, idx) =>
                        renderExpandableLine({
                          lineKey: `other:${line.label}:${idx}`,
                          label: line.label,
                          amount: line.amount,
                          matchedRows: rowsForOtherIncome(line.label),
                        })
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between font-semibold text-[var(--text-primary)] tabular-nums">
                      <span>Gross Income</span>
                      <span className="font-mono text-[var(--sage-text)]">
                        {formatPHP(breakdown.gross_income)}
                      </span>
                    </div>
                  </section>

                  {/* Expenses */}
                  <section>
                    <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        {FINANCIAL_LABELS.moneyOut}
                      </h3>
                      <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                        {formatPHP(breakdown.total_expenses)}
                      </span>
                    </div>

                    {breakdown.expense_lines.length === 0 ? (
                      <div className="py-4 text-[var(--text-muted)] text-center">
                        No operating expenses recorded for this audit month.
                      </div>
                    ) : (
                      <div className="divide-y divide-[var(--border-subtle)]/70">
                        {breakdown.expense_lines.map((line) =>
                          renderExpandableLine({
                            lineKey: `expense:${line.statement_line}`,
                            label: line.label,
                            amount: line.amount,
                            subItems: line.items,
                            matchedRows: rowsForExpenseLine(line.statement_line),
                          })
                        )}
                      </div>
                    )}

                    <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between font-semibold text-[var(--text-primary)] tabular-nums">
                      <span>Total Expenses</span>
                      <span className="font-mono">
                        {formatPHP(breakdown.total_expenses)}
                      </span>
                    </div>
                  </section>

                  {/* Net Profit Box */}
                  <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-4 space-y-2.5 tabular-nums">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-serif text-base font-semibold text-[var(--text-primary)] block">
                          Net Profit
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Gross Income minus Total Expenses
                        </span>
                      </div>
                      <span
                        className={`font-mono text-base font-semibold ${
                          breakdown.net_profit < 0
                            ? 'text-[var(--danger-text)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {formatPHP(breakdown.net_profit)}
                      </span>
                    </div>

                    {isInternal ? (
                      <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                        <span className="text-[var(--text-secondary)]">
                          KM Operating Share (100% KM-Owned)
                        </span>
                        <span className="font-mono font-semibold text-[var(--text-primary)]">
                          {formatPHP(breakdown.km_share)}
                        </span>
                      </div>
                    ) : (
                      <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[var(--text-primary)] font-medium">
                            Owner Share ({breakdown.partner_share_percent ?? 0}%)
                          </span>
                          <span className="font-mono font-medium text-[var(--text-primary)]">
                            {formatPHP(breakdown.partner_share)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[var(--text-secondary)]">
                          <span>
                            KM Share
                            {kmSharePercent !== null
                              ? ` (${kmSharePercent}%)`
                              : ''}
                          </span>
                          <span className="font-mono">
                            {formatPHP(breakdown.km_share)}
                          </span>
                        </div>
                      </div>
                    )}
                  </section>

                  {/* Co-Owned Owner Settlement & Final Remittance */}
                  {!isInternal && (
                    <section className="space-y-3 tabular-nums">
                      {extraSettlementLines.length > 0 && (
                        <div>
                          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] pb-2 border-b border-[var(--border-subtle)]">
                            {FINANCIAL_LABELS.partnerPayout} Adjustments &amp; Add-Backs
                          </h3>
                          <div className="divide-y divide-[var(--border-subtle)]/70">
                            {extraSettlementLines.map((line, idx) =>
                              renderExpandableLine({
                                lineKey: `settlement:${line.kind}:${line.label}:${idx}`,
                                label: line.label,
                                amount: line.amount,
                                amountClassName:
                                  line.kind === 'debit' || line.amount < 0
                                    ? 'text-[var(--danger-text)]'
                                    : 'text-[var(--sage-text)]',
                                formatSigned:
                                  line.kind === 'addback' ||
                                  line.kind === 'credit',
                                matchedRows: rowsForSettlementLine(line),
                              })
                            )}
                          </div>
                        </div>
                      )}

                      <div
                        className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
                          isNegativeRemittance
                            ? 'bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)]'
                            : 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)]'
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
                            <span className="text-[11px] opacity-90 block mt-0.5">
                              Expenses and owner deductions exceeded the owner share.
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-lg font-semibold shrink-0">
                          {formatPHP(breakdown.remittance)}
                        </span>
                      </div>
                    </section>
                  )}

                  {/* Included Post-Approval Adjustment Notes */}
                  {breakdown.adjustment_notes.length > 0 && (
                    <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/45 p-3.5 space-y-1.5">
                      <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                        <Info className="size-3.5 text-[var(--brand)] shrink-0" />
                        <span>Post-Approval Adjustment Notes</span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Already included in the totals above:
                      </p>
                      <div className="space-y-1 pt-0.5">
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
                </div>
              </article>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
