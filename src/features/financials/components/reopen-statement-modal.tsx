import React, { useState } from 'react';
import { X, RotateCcw, AlertCircle, AlertTriangle } from 'lucide-react';
import { formatAuditMonthLabel } from '../ledger-types';
import {
  extractStatementApiError,
  type Statement,
} from '../statement-types';

interface ReopenStatementModalProps {
  statement: Statement | null;
  onClose: () => void;
  onConfirm: (statementId: number, reason: string) => Promise<void>;
}

export const ReopenStatementModal: React.FC<ReopenStatementModalProps> = ({
  statement,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!statement) return null;

  const trimmed = reason.trim();
  const isLengthValid = trimmed.length >= 5 && trimmed.length <= 255;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isLengthValid) {
      setError('Please enter a reason between 5 and 255 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onConfirm(statement.id, trimmed);
      onClose();
    } catch (err: unknown) {
      const extracted = extractStatementApiError(
        err,
        'Unable to reopen statement.'
      );
      setError(extracted.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-8 rounded-lg bg-[var(--warn-wash)] text-[var(--warn-text)] border border-[var(--warn-border)] flex items-center justify-center shrink-0">
              <RotateCcw className="size-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] truncate">
                Reopen Statement
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                {statement.unit?.display_code} ·{' '}
                {formatAuditMonthLabel(statement.audit_month)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="size-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div className="p-3 rounded-lg border border-[var(--warn-border)] bg-[var(--warn-wash)] text-[var(--warn-text)] flex items-start gap-2 text-[11px]">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <span>
              Reopening unlocks this unit-month for ledger edits and reverts the statement back to <strong>Draft</strong>. Statements already emailed cannot be reopened.
            </span>
          </div>

          {error && (
            <div className="p-3 rounded-lg border bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)] flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-[var(--text-primary)]">
                Reopen Reason <span className="text-[var(--danger-text)]">*</span>
              </label>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {trimmed.length}/255
              </span>
            </div>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError(null);
              }}
              placeholder="e.g. Late Meralco bill revision received from building admin"
              maxLength={255}
              className="w-full p-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] resize-none"
              required
            />
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              Minimum 5 characters. Logged in the statement audit trail.
            </p>
          </div>

          <div className="pt-1 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !isLengthValid}
              className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="size-3.5" />
              <span>{isSubmitting ? 'Reopening...' : 'Reopen Draft'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
