import React, { useState } from 'react';
import {
  X,
  Send,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Info,
} from 'lucide-react';
import type { UserResource } from '@/features/users/types';
import { formatAuditMonthLabel } from '../ledger-types';
import {
  extractStatementApiError,
  type SendStatementsBody,
  type SendStatementsResponse,
} from '../statement-types';

interface SendStatementsModalProps {
  isOpen: boolean;
  onClose: () => void;
  partners: UserResource[];
  defaultAuditMonth: string;
  defaultPartnerId?: number;
  onSend: (payload: SendStatementsBody) => Promise<SendStatementsResponse>;
}

export const SendStatementsModal: React.FC<SendStatementsModalProps> = ({
  isOpen,
  onClose,
  partners,
  defaultAuditMonth,
  defaultPartnerId,
  onSend,
}) => {
  const [auditMonth, setAuditMonth] = useState<string>(defaultAuditMonth);
  const [partnerId, setPartnerId] = useState<number | 'ALL'>(
    defaultPartnerId ?? 'ALL'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SendStatementsResponse['data'] | null>(
    null
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!auditMonth) {
      setError('Select a reporting month.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onSend({
        audit_month: auditMonth,
        ...(partnerId !== 'ALL' ? { partner_id: Number(partnerId) } : {}),
      });
      setResult(res.data);
    } catch (err: unknown) {
      const extracted = extractStatementApiError(
        err,
        'Unable to queue statement emails.'
      );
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
        className="w-full max-w-lg bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-9 rounded-lg bg-[var(--sage-wash)] text-[var(--sage-text)] border border-[var(--sage-border)] flex items-center justify-center shrink-0">
              <Send className="size-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight truncate">
                Send Owner Statements
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Emails approved statements with PDFs attached to each unit owner.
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
          <div className="p-3 rounded-lg bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] flex items-start gap-2">
            <Info className="size-3.5 text-[var(--brand)] shrink-0 mt-0.5" />
            <span>
              Only <strong>approved</strong> partner statements are sent. Drafts are skipped, and KM-owned (internal) units are never emailed. Once sent, statements cannot be reopened.
            </span>
          </div>

          {error && (
            <div className="p-3 rounded-lg border bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)] flex items-start gap-2.5">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                Statement Month <span className="text-[var(--danger-text)]">*</span>
              </label>
              <input
                type="month"
                value={auditMonth}
                onChange={(e) => {
                  setAuditMonth(e.target.value);
                  setError(null);
                }}
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                Recipient Partner
              </label>
              <select
                value={partnerId}
                onChange={(e) =>
                  setPartnerId(
                    e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
                  )
                }
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
              >
                <option value="ALL">All Partners with Approved Units</option>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {result && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl border border-[var(--sage-border)] bg-[var(--sage-wash)]/55 space-y-3">
                <div className="flex items-center gap-2 text-[var(--sage-text)] font-semibold">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span>
                    Dispatch Summary — {formatAuditMonthLabel(result.audit_month)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 tabular-nums">
                  <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] text-[var(--text-muted)] block">
                      Partners Queued
                    </span>
                    <span className="font-serif text-base font-semibold text-[var(--text-primary)]">
                      {result.partners_queued}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] text-[var(--text-muted)] block">
                      Statements Queued
                    </span>
                    <span className="font-serif text-base font-semibold text-[var(--sage-text)]">
                      {result.statements_queued}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] text-[var(--text-muted)] block">
                      Internal Skipped
                    </span>
                    <span className="font-serif text-base font-semibold text-[var(--text-secondary)]">
                      {result.internal_units_skipped}
                    </span>
                  </div>
                </div>
              </div>

              {result.partners_with_drafts.length > 0 && (
                <div className="p-3.5 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)] text-[var(--warn-text)] space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="size-4 shrink-0" />
                    <span>Partners with Unapproved Drafts</span>
                  </div>
                  <p className="text-[11px] opacity-90">
                    The following owners still have draft units that were excluded from this send:
                  </p>
                  <ul className="space-y-1 text-[11px] pt-1">
                    {result.partners_with_drafts.map((p) => (
                      <li
                        key={p.partner_id}
                        className="flex items-center justify-between font-medium"
                      >
                        <span>{p.name || `Partner #${p.partner_id}`}</span>
                        <span className="tabular-nums">
                          {p.draft_units} draft unit
                          {p.draft_units === 1 ? '' : 's'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer whitespace-nowrap shrink-0"
            >
              {result ? 'Done' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Send className="size-3.5" />
              <span>{isSubmitting ? 'Queueing...' : 'Send Approved'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
