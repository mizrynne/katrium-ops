import React from 'react';
import { Link } from 'react-router';
import { X, Edit2, Ban, ExternalLink, Info } from 'lucide-react';
import {
  LEDGER_ORIGIN_LABELS,
  formatAuditMonthLabel,
  formatPHP,
  type LedgerRow,
  type LedgerRowMeta,
} from '../ledger-types';

interface LedgerDetailModalProps {
  row: LedgerRow | null;
  onClose: () => void;
  canWrite: boolean;
  isLocked: boolean;
  isPartner?: boolean;
  onEdit: (row: LedgerRow) => void;
  onVoid: (row: LedgerRow) => void;
  onInspectBooking?: (bookingId: number) => void;
}

function hasPayoutMeta(meta: LedgerRowMeta | null | undefined): boolean {
  if (!meta) return false;
  return (
    meta.price !== undefined ||
    meta.commission !== undefined ||
    meta.price_plus_commission !== undefined ||
    meta.beds24_booking_id !== undefined ||
    meta.beds24_modified_time !== undefined
  );
}

export const LedgerDetailModal: React.FC<LedgerDetailModalProps> = ({
  row,
  onClose,
  canWrite,
  isLocked,
  isPartner = false,
  onEdit,
  onVoid,
  onInspectBooking,
}) => {
  if (!row) return null;

  const canModify = canWrite && !isLocked && !row.is_voided;
  const showPayoutMeta = !isPartner && hasPayoutMeta(row.meta);
  const meta = row.meta;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] truncate">
              {row.category?.name || `Category #${row.category_id}`}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {row.unit?.display_code} · {row.unit?.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-xs">
          <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 flex items-center justify-between">
            <div>
              <span className="text-[11px] text-[var(--text-secondary)] block">
                Total Amount
                {row.origin === 'booking' && row.type === 'income'
                  ? ' (Beds24 Net)'
                  : ''}
              </span>
              <span className="font-serif text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
                {formatPHP(row.amount)}
              </span>
            </div>
            <div className="text-right tabular-nums text-[var(--text-secondary)]">
              <span className="block">
                {row.quantity} × {formatPHP(row.unit_amount)}
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                {row.type === 'income' ? 'Income' : 'Expense'} ·{' '}
                {row.treatment === 'owner_settlement'
                  ? 'Owner Settlement'
                  : 'Operating'}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 border border-[var(--border-subtle)] rounded-xl p-4">
            <div className="flex justify-between gap-4">
              <span className="text-[var(--text-secondary)]">Transaction Date</span>
              <span className="font-mono text-[var(--text-primary)] tabular-nums">
                {row.transaction_date}
              </span>
            </div>

            <div className="flex justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)]">Reporting Month</span>
              <span className="font-medium text-[var(--text-primary)]">
                {formatAuditMonthLabel(row.audit_month)}
              </span>
            </div>

            {row.adjusts_audit_month && (
              <div className="flex justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-[var(--text-secondary)]">Adjusts Original Month</span>
                <Link
                  to={`/reports?audit_month=${row.adjusts_audit_month.slice(0, 7)}`}
                  onClick={onClose}
                  className="font-medium text-[var(--warn-text)] hover:underline inline-flex items-center gap-1"
                >
                  <span>{formatAuditMonthLabel(row.adjusts_audit_month)}</span>
                  <ExternalLink className="size-3" />
                </Link>
              </div>
            )}

            <div className="flex justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)]">Origin</span>
              <span className="text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <span>{LEDGER_ORIGIN_LABELS[row.origin]}</span>
                {row.is_overridden && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--warn-wash)] border border-[var(--warn-border)] text-[var(--warn-text)]">
                    edited
                  </span>
                )}
              </span>
            </div>

            <div className="flex justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)]">Channel</span>
              <span className="text-[var(--text-primary)] capitalize">
                {row.channel || '—'}
              </span>
            </div>

            {row.booking_id && (
              <div className="flex justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-[var(--text-secondary)]">Linked Booking</span>
                {onInspectBooking ? (
                  <button
                    type="button"
                    onClick={() => {
                      const bId = row.booking_id!;
                      onClose();
                      onInspectBooking(bId);
                    }}
                    className="font-mono font-medium text-[var(--brand)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>#{row.booking_id}</span>
                    <ExternalLink className="size-3" />
                  </button>
                ) : (
                  <span className="font-mono text-[var(--text-primary)]">
                    #{row.booking_id}
                  </span>
                )}
              </div>
            )}

            <div className="pt-2 border-t border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)] block mb-1">
                Description
              </span>
              <p className="text-[var(--text-primary)] leading-relaxed">
                {row.description || '—'}
              </p>
            </div>

            {/* Staff-only Beds24 payout details */}
            {showPayoutMeta && meta && (
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
                  <Info className="size-3 text-[var(--brand)]" />
                  <span>Payout Details</span>
                </div>
                <div className="p-3 rounded-lg bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)] space-y-1.5 tabular-nums">
                  {meta.price !== undefined && meta.price !== null && (
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">
                        Beds24 Net (Price)
                      </span>
                      <span className="font-mono font-medium text-[var(--text-primary)]">
                        {formatPHP(meta.price)}
                      </span>
                    </div>
                  )}
                  {meta.commission !== undefined && meta.commission !== null && (
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">
                        Channel Commission
                      </span>
                      <span className="font-mono text-[var(--text-primary)]">
                        {formatPHP(meta.commission)}
                      </span>
                    </div>
                  )}
                  {meta.price_plus_commission !== undefined &&
                    meta.price_plus_commission !== null && (
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">
                          Guest Total (Price + Commission)
                        </span>
                        <span className="font-mono text-[var(--text-primary)]">
                          {formatPHP(meta.price_plus_commission)}
                        </span>
                      </div>
                    )}
                  {meta.beds24_booking_id && (
                    <div className="flex justify-between pt-1 border-t border-[var(--border-subtle)]">
                      <span className="text-[var(--text-secondary)]">
                        Beds24 Booking ID
                      </span>
                      <span className="font-mono text-[var(--text-primary)]">
                        {String(meta.beds24_booking_id)}
                      </span>
                    </div>
                  )}
                  {meta.beds24_modified_time && (
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">
                        Beds24 Modified
                      </span>
                      <span className="font-mono text-[var(--text-muted)]">
                        {String(meta.beds24_modified_time).slice(0, 19).replace('T', ' ')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Staff-only void audit fields (no restore option) */}
            {row.is_voided && row.voided_at !== undefined && (
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1 text-[var(--danger-text)]">
                <span className="font-medium block">
                  Voided on {row.voided_at ? row.voided_at.slice(0, 10) : '—'}
                </span>
                {row.void_reason && (
                  <span className="block text-[11px]">
                    Reason: {row.void_reason}
                  </span>
                )}
                <span className="block text-[11px] text-[var(--text-muted)]">
                  Voided rows cannot be restored. Add a manual entry if needed.
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between gap-2">
          {canModify ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onVoid(row);
              }}
              className="px-3 py-2 text-xs font-medium text-[var(--danger-text)] hover:bg-[var(--danger-wash)] rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Ban className="size-3.5" />
              <span>Void Entry</span>
            </button>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">
              {row.is_voided
                ? 'Voided entry'
                : isLocked
                ? 'Locked reporting month'
                : ''}
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Close
            </button>
            {canModify && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(row);
                }}
                className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Edit2 className="size-3.5" />
                <span>Edit Entry</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
