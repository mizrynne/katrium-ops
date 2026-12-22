import React, { useState } from 'react';
import { Link } from 'react-router';
import {
  X,
  Lock,
  History,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Plus,
  Building2,
  Receipt,
} from 'lucide-react';
import {
  STATEMENT_STATUS_LABELS,
  extractFinancialApiError,
  formatAuditMonthLabel,
  formatPHP,
  type UnitFinancialSummary,
} from '../ledger-types';

interface UnitStatementDrawerProps {
  summary: UnitFinancialSummary | null;
  onClose: () => void;
  canWrite: boolean;
  isPartner: boolean;
  onEnterMissingCategory: (
    unitId: number,
    auditMonth: string,
    categoryId: number
  ) => void;
  onPostAdjustment: (unitId: number, lockedAuditMonth: string) => void;
  onApproveStatement?: (unitId: number, auditMonth: string) => Promise<void>;
}

export const UnitStatementDrawer: React.FC<UnitStatementDrawerProps> = ({
  summary,
  onClose,
  canWrite,
  isPartner,
  onEnterMissingCategory,
  onPostAdjustment,
  onApproveStatement,
}) => {
  const [isApproving, setIsApproving] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);

  if (!summary) return null;

  const missingRequired = !isPartner
    ? summary.missing_required_categories ?? []
    : [];
  const hasMissingRequired = missingRequired.length > 0;
  const isKmOwned = summary.unit.partner_id === null;
  const isNegativeRemittance =
    summary.remittance !== null && summary.remittance < 0;

  const statusLabel = summary.statement_status
    ? STATEMENT_STATUS_LABELS[summary.statement_status]
    : 'Draft';

  const statusTone =
    summary.statement_status === 'sent'
      ? 'text-[var(--sage-text)]'
      : summary.statement_status === 'approved'
      ? 'text-[var(--brand)]'
      : 'text-[var(--text-secondary)]';

  const handleApprove = async () => {
    if (!onApproveStatement || hasMissingRequired || summary.is_locked) return;
    setApproveError(null);
    setIsApproving(true);
    try {
      await onApproveStatement(summary.unit.id, summary.audit_month);
    } catch (err: unknown) {
      const extracted = extractFinancialApiError(
        err,
        'Unable to approve statement.'
      );
      setApproveError(extracted.message);
    } finally {
      setIsApproving(false);
    }
  };

  const monthSlug = summary.audit_month.slice(0, 7);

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
                {summary.unit.display_code}
              </span>
              <span aria-hidden="true">·</span>
              <span>{summary.unit.property?.name || 'Property'}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-semibold ${statusTone}`}>{statusLabel}</span>
            </div>
            <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] tracking-tight mt-0.5 truncate">
              {summary.unit.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-[var(--text-secondary)] mt-1 tabular-nums">
              <span>{formatAuditMonthLabel(summary.audit_month)}</span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[var(--text-primary)]">
                  {summary.check_ins}
                </strong>{' '}
                check-in{summary.check_ins === 1 ? '' : 's'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[var(--text-primary)]">
                  {summary.nights}
                </strong>{' '}
                night{summary.nights === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer shrink-0"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Scrollable Statement Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {/* Locked Statement Notice */}
          {summary.is_locked && (
            <div className="p-3.5 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-[var(--warn-text)]">
                <Lock className="size-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold block">
                    {statusLabel} Statement — Period Locked
                  </span>
                  <span className="text-[11px] opacity-90 block mt-0.5">
                    Direct ledger writes into this unit-month are blocked. Corrections must be posted as an adjustment in a later open month.
                  </span>
                </div>
              </div>
              {canWrite && (
                <button
                  type="button"
                  onClick={() =>
                    onPostAdjustment(summary.unit.id, summary.audit_month)
                  }
                  className="px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--warn-border)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <History className="size-3.5" />
                  <span>Post Adjustment</span>
                </button>
              )}
            </div>
          )}

          {/* Staff-only Missing Required Entries To-Do */}
          {!isPartner && !summary.is_locked && (
            <div
              className={`p-4 rounded-xl border space-y-3 ${
                hasMissingRequired
                  ? 'border-[var(--warn-border)] bg-[var(--warn-wash)]/55'
                  : 'border-[var(--sage-border)] bg-[var(--sage-wash)]/55'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {hasMissingRequired ? (
                    <AlertTriangle className="size-4 text-[var(--warn-text)] shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="size-4 text-[var(--sage-text)] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <h3
                      className={`font-semibold ${
                        hasMissingRequired
                          ? 'text-[var(--warn-text)]'
                          : 'text-[var(--sage-text)]'
                      }`}
                    >
                      {hasMissingRequired
                        ? `${missingRequired.length} Required Monthly ${
                            missingRequired.length === 1 ? 'Entry' : 'Entries'
                          } Missing`
                        : 'All Required Monthly Entries Logged'}
                    </h3>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {hasMissingRequired
                        ? 'Statement approval is blocked until each required category has a row (₱0.00 counts as entered).'
                        : 'Monthly utility requirements are complete. This draft statement is ready for approval.'}
                    </p>
                  </div>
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
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() =>
                            onEnterMissingCategory(
                              summary.unit.id,
                              summary.audit_month,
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

              {approveError && (
                <p className="text-[11px] text-[var(--danger-text)]">
                  {approveError}
                </p>
              )}
            </div>
          )}

          {/* Operating Income */}
          <section className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
            <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h3 className="font-semibold text-[var(--text-primary)]">
                Operating Income
              </h3>
              <span className="font-mono font-semibold text-[var(--sage-text)] tabular-nums">
                {formatPHP(summary.income.total)}
              </span>
            </div>

            {summary.income.lines.length === 0 ? (
              <div className="px-4 py-4 text-[var(--text-muted)] text-center">
                No operating income posted for this month.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {summary.income.lines.map((line) => (
                  <div key={line.category_id} className="px-4 py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-medium text-[var(--text-primary)]">
                          {line.name}
                        </span>
                        <span className="ml-2 text-[11px] text-[var(--text-muted)] tabular-nums">
                          ({line.rows} row{line.rows === 1 ? '' : 's'})
                        </span>
                      </div>
                      <span className="font-mono font-medium text-[var(--text-primary)] tabular-nums shrink-0">
                        {formatPHP(line.amount)}
                      </span>
                    </div>

                    {line.channels && line.channels.length > 0 && (
                      <div className="pl-3 border-l-2 border-[var(--border-subtle)] space-y-1">
                        {line.channels.map((ch) => (
                          <div
                            key={ch.channel}
                            className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]"
                          >
                            <span className="capitalize">
                              {ch.channel === 'unassigned'
                                ? 'Unassigned / Non-booking'
                                : ch.channel}
                            </span>
                            <span className="font-mono tabular-nums">
                              {formatPHP(ch.amount)}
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

          {/* Operating Expenses */}
          <section className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
            <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h3 className="font-semibold text-[var(--text-primary)]">
                Operating Expenses
              </h3>
              <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {formatPHP(summary.expenses.total)}
              </span>
            </div>

            {summary.expenses.lines.length === 0 ? (
              <div className="px-4 py-4 text-[var(--text-muted)] text-center">
                No operating expenses posted for this month.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {summary.expenses.lines.map((line) => (
                  <div
                    key={line.category_id}
                    className="px-4 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-[var(--text-primary)]">
                        {line.name}
                      </span>
                      <span className="ml-2 text-[11px] text-[var(--text-muted)] tabular-nums">
                        ({line.rows} row{line.rows === 1 ? '' : 's'})
                      </span>
                    </div>
                    <span className="font-mono font-medium text-[var(--text-primary)] tabular-nums shrink-0">
                      {formatPHP(line.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Remittance Waterfall */}
          <section className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
            <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h3 className="font-semibold text-[var(--text-primary)]">
                Profit Split &amp; Remittance Waterfall
              </h3>
              {isKmOwned && (
                <span className="text-[11px] font-medium text-[var(--text-secondary)] inline-flex items-center gap-1">
                  <Building2 className="size-3.5" />
                  <span>KM-Owned Unit</span>
                </span>
              )}
            </div>

            <div className="p-4 space-y-2.5 tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">
                  Net Profit (Income − Operating Expenses)
                </span>
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {formatPHP(summary.net_profit)}
                </span>
              </div>

              {isKmOwned ? (
                <>
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)]">
                      Owner Share
                    </span>
                    <span className="font-mono text-[var(--text-muted)]">—</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[var(--text-primary)]">
                      KM Share (100% Company-Owned)
                    </span>
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      {formatPHP(summary.km_share)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2.5 border-t border-[var(--border-strong)]">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Owner Remittance
                    </span>
                    <span className="font-mono text-[var(--text-muted)]">
                      — (KM-owned)
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)]">
                      Owner Share ({summary.partner_share_percent ?? 0}%)
                    </span>
                    <span className="font-mono font-medium text-[var(--text-primary)]">
                      {formatPHP(summary.partner_share)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-secondary)]">KM Share</span>
                    <span className="font-mono text-[var(--text-secondary)]">
                      {formatPHP(summary.km_share)}
                    </span>
                  </div>

                  {/* Settlement Adjustments */}
                  <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-2">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] block">
                      Owner Settlement Steps
                    </span>

                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-secondary)]">
                        + Prorated Dues Addbacks
                      </span>
                      <span className="font-mono text-[var(--sage-text)]">
                        {formatPHP(summary.settlement.addbacks, true)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-secondary)]">
                        + Owner Settlement Credits
                      </span>
                      <span className="font-mono text-[var(--sage-text)]">
                        {formatPHP(summary.settlement.credits, true)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-secondary)]">
                        − Owner Settlement Debits
                      </span>
                      <span className="font-mono text-[var(--danger-text)]">
                        {summary.settlement.debits > 0
                          ? `-${formatPHP(summary.settlement.debits)}`
                          : formatPHP(0)}
                      </span>
                    </div>

                    {summary.settlement.lines.length > 0 && (
                      <div className="mt-2 pl-3 border-l-2 border-[var(--border-subtle)] space-y-1.5">
                        {summary.settlement.lines.map((line) => (
                          <div
                            key={line.category_id}
                            className="flex items-center justify-between text-[11px]"
                          >
                            <span className="text-[var(--text-secondary)]">
                              {line.name}{' '}
                              <span className="text-[var(--text-muted)]">
                                ({line.direction === 'credit' ? 'Credit' : 'Debit'} ·{' '}
                                {line.rows} row{line.rows === 1 ? '' : 's'})
                              </span>
                            </span>
                            <span
                              className={`font-mono ${
                                line.direction === 'credit'
                                  ? 'text-[var(--sage-text)]'
                                  : 'text-[var(--danger-text)]'
                              }`}
                            >
                              {line.direction === 'credit'
                                ? formatPHP(line.amount, true)
                                : `-${formatPHP(line.amount)}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Final Remittance */}
                  <div
                    className={`mt-2 pt-3 border-t border-[var(--border-strong)] flex items-center justify-between ${
                      isNegativeRemittance ? 'text-[var(--danger-text)]' : ''
                    }`}
                  >
                    <div>
                      <span className="font-serif text-base font-semibold block">
                        {isNegativeRemittance
                          ? 'Balance due from owner'
                          : 'Net Remittance to Owner'}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] font-normal">
                        {isNegativeRemittance
                          ? 'Expenses & debits exceeded owner share for this month'
                          : 'Owner Share + Addbacks + Credits − Debits'}
                      </span>
                    </div>
                    <span className="font-mono text-lg font-semibold tabular-nums">
                      {formatPHP(summary.remittance)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <Link
            to={`/financial-ledger?unit_id=${summary.unit.id}&audit_month=${monthSlug}&from=reports`}
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Receipt className="size-3.5 text-[var(--brand)]" />
            <span>Inspect Ledger Entries</span>
            <ExternalLink className="size-3 text-[var(--text-muted)]" />
          </Link>

          <div className="flex items-center gap-2">
            {canWrite && !summary.is_locked && onApproveStatement && (
              <button
                type="button"
                onClick={handleApprove}
                disabled={hasMissingRequired || isApproving}
                title={
                  hasMissingRequired
                    ? 'Enter all required monthly entries before approving'
                    : 'Approve and lock this monthly statement'
                }
                className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="size-3.5" />
                <span>{isApproving ? 'Approving...' : 'Approve'}</span>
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
