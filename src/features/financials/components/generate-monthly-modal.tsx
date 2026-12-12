import React, { useMemo, useState } from 'react';
import {
  X,
  CalendarCheck2,
  AlertCircle,
  CheckCircle2,
  Play,
  Info,
} from 'lucide-react';
import type { Unit } from '@/types/unit.types';
import {
  extractFinancialApiError,
  formatAuditMonthLabel,
  getCurrentYearMonth,
  type GenerateMonthlyBody,
  type GenerateMonthlyResponse,
} from '../ledger-types';

interface GenerateMonthlyModalProps {
  isOpen: boolean;
  onClose: () => void;
  units: Unit[];
  defaultAuditMonth?: string;
  defaultUnitId?: number;
  onGenerate: (
    payload: GenerateMonthlyBody
  ) => Promise<GenerateMonthlyResponse>;
}

function getDefaultEndedMonth(candidate?: string): string {
  const current = getCurrentYearMonth();
  if (candidate && /^\d{4}-\d{2}/.test(candidate)) {
    const ym = candidate.slice(0, 7);
    if (ym < current) return ym;
  }
  const [y, m] = current.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export const GenerateMonthlyModal: React.FC<GenerateMonthlyModalProps> = ({
  isOpen,
  onClose,
  units,
  defaultAuditMonth,
  defaultUnitId,
  onGenerate,
}) => {
  const activeUnits = useMemo(
    () => units.filter((u) => u.is_active),
    [units]
  );

  const [auditMonth, setAuditMonth] = useState<string>(() =>
    getDefaultEndedMonth(defaultAuditMonth)
  );
  const [unitId, setUnitId] = useState<number | 'ALL'>(
    defaultUnitId ?? 'ALL'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [result, setResult] = useState<GenerateMonthlyResponse['data'] | null>(
    null
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode(undefined);
    setResult(null);

    if (!auditMonth) {
      setError('Select a reporting month.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onGenerate({
        audit_month: auditMonth,
        ...(unitId !== 'ALL' ? { unit_id: Number(unitId) } : {}),
      });
      setResult(res.data);
    } catch (err: unknown) {
      const extracted = extractFinancialApiError(
        err,
        'Failed to generate monthly ledger rows.'
      );
      setError(extracted.message);
      setErrorCode(extracted.code);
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
            <div className="size-9 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand)] border border-[var(--brand-nav-border)] flex items-center justify-center shrink-0">
              <CalendarCheck2 className="size-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight truncate">
                Generate Monthly Rules
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Posts recurring monthly rules and refreshes monthly caps for an ended month.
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div className="p-3 rounded-lg bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] flex items-start gap-2">
            <Info className="size-3.5 text-[var(--brand)] shrink-0 mt-0.5" />
            <span>
              Run on day 1 of the new month before entering electricity, water, and miscellaneous expenses. Safe to run repeatedly — existing rows are skipped and locked statements are untouched.
            </span>
          </div>

          {error && (
            <div
              className={`p-3 rounded-lg border flex items-start gap-2.5 ${
                errorCode === 'month_not_ended'
                  ? 'bg-[var(--warn-wash)] border-[var(--warn-border)] text-[var(--warn-text)]'
                  : 'bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)]'
              }`}
            >
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                Ended Month <span className="text-[var(--danger-text)]">*</span>
              </label>
              <input
                type="month"
                value={auditMonth}
                onChange={(e) => {
                  setAuditMonth(e.target.value);
                  setError(null);
                  setErrorCode(undefined);
                }}
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                Unit Scope
              </label>
              <select
                value={unitId}
                onChange={(e) =>
                  setUnitId(
                    e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
                  )
                }
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
              >
                <option value="ALL">All Active Units</option>
                {activeUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.display_code} · {u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Generation Summary */}
          {result && (
            <div className="p-4 rounded-xl border border-[var(--sage-border)] bg-[var(--sage-wash)]/55 space-y-3">
              <div className="flex items-center gap-2 text-[var(--sage-text)] font-semibold">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>
                  Generated {formatAuditMonthLabel(result.audit_month)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
                <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] text-[var(--text-muted)] block">
                    Units Checked
                  </span>
                  <span className="font-serif text-base font-semibold text-[var(--text-primary)]">
                    {result.units_processed}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] text-[var(--text-muted)] block">
                    Created
                  </span>
                  <span className="font-serif text-base font-semibold text-[var(--sage-text)]">
                    {result.created}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] text-[var(--text-muted)] block">
                    Skipped Existing
                  </span>
                  <span className="font-serif text-base font-semibold text-[var(--text-primary)]">
                    {result.skipped_existing}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] text-[var(--text-muted)] block">
                    Skipped Locked
                  </span>
                  <span className="font-serif text-base font-semibold text-[var(--text-secondary)]">
                    {result.skipped_locked}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              {result ? 'Done' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Play className="size-3.5" />
              <span>{isSubmitting ? 'Generating...' : 'Generate Month'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
