import React, { useState } from 'react';
import { X, Ban, AlertCircle } from 'lucide-react';
import {
  extractFinancialApiError,
  formatPHP,
  type LedgerRow,
} from '../ledger-types';

interface VoidLedgerModalProps {
  row: LedgerRow | null;
  onClose: () => void;
  onConfirmVoid: (id: number, reason?: string) => Promise<void>;
}

export const VoidLedgerModal: React.FC<VoidLedgerModalProps> = ({
  row,
  onClose,
  onConfirmVoid,
}) => {
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!row) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await onConfirmVoid(row.id, reason);
      setReason('');
      onClose();
    } catch (err: unknown) {
      const extracted = extractFinancialApiError(err, 'Failed to void ledger entry.');
      setError(extracted.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between">
          <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
            Void Ledger Entry
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg flex items-start gap-2.5 text-[var(--danger-text)]">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <p className="text-[var(--text-secondary)] leading-relaxed">
            Voiding marks{' '}
            <strong className="text-[var(--text-primary)]">
              {row.category?.name || `Entry #${row.id}`}
            </strong>{' '}
            (<span className="font-mono tabular-nums">{formatPHP(row.amount)}</span>) as voided and excludes it from statement totals. Ledger rows are preserved for audit trails and never deleted.
          </p>

          <div>
            <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
              <span>Void Reason</span>
              <span className="text-[11px] text-[var(--text-muted)] font-normal">
                Optional
              </span>
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Duplicate entry or incorrect receipt"
              className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--danger)] hover:bg-[var(--danger-hover)] rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Ban className="size-3.5" />
              <span>{isSubmitting ? 'Voiding...' : 'Confirm Void'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
