import React, { useMemo, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  AlertCircle,
  CalendarRange,
  Layers,
} from 'lucide-react';
import type { Unit } from '@/types/unit.types';
import type { TransactionCategory } from '../types';
import {
  extractFinancialApiError,
  formatPHP,
  getCurrentYearMonth,
  type BulkLedgerBody,
  type StoreLedgerBody,
} from '../ledger-types';

interface BulkRowDraft {
  key: string;
  transaction_date: string;
  unit_amount: string;
  quantity: string;
  description: string;
}

interface BulkLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
  units: Unit[];
  categories: TransactionCategory[];
  defaultUnitId?: number;
  defaultAuditMonth?: string;
  onSubmit: (payload: BulkLedgerBody) => Promise<void>;
}

function buildMonthDayRows(yearMonth: string, defaultRate: string): BulkRowDraft[] {
  const [y, m] = yearMonth.split('-').map(Number);
  if (!y || !m) return [];
  const daysInMonth = new Date(y, m, 0).getDate();
  const rows: BulkRowDraft[] = [];
  for (let d = 1; d <= Math.min(daysInMonth, 31); d += 1) {
    const dayStr = `${yearMonth}-${String(d).padStart(2, '0')}`;
    rows.push({
      key: `day-${dayStr}-${d}`,
      transaction_date: dayStr,
      unit_amount: defaultRate,
      quantity: '0',
      description: 'Daily parking',
    });
  }
  return rows;
}

export const BulkLedgerModal: React.FC<BulkLedgerModalProps> = ({
  isOpen,
  onClose,
  units,
  categories,
  defaultUnitId,
  defaultAuditMonth,
  onSubmit,
}) => {
  const activeUnits = useMemo(() => units.filter((u) => u.is_active), [units]);
  const activeCategories = useMemo(
    () =>
      categories
        .filter((c) => c.is_active)
        .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)),
    [categories]
  );

  const defaultCategory = useMemo(() => {
    return (
      activeCategories.find((c) => c.slug === 'parking_fee' || c.statement_line === 'parking') ??
      activeCategories.find((c) => c.type === 'income') ??
      activeCategories[0]
    );
  }, [activeCategories]);

  const initialMonth = (defaultAuditMonth || getCurrentYearMonth()).slice(0, 7);
  const todayIso = new Date().toISOString().slice(0, 10);

  const [unitId, setUnitId] = useState<number>(defaultUnitId || activeUnits[0]?.id || 0);
  const [categoryId, setCategoryId] = useState<number>(defaultCategory?.id ?? 0);
  const [auditMonth, setAuditMonth] = useState<string>(initialMonth);
  const [defaultRate, setDefaultRate] = useState<string>('250');
  const [skipZeroDays, setSkipZeroDays] = useState<boolean>(true);
  const [rows, setRows] = useState<BulkRowDraft[]>([
    {
      key: 'row-1',
      transaction_date: todayIso.startsWith(initialMonth)
        ? todayIso
        : `${initialMonth}-01`,
      unit_amount: '250',
      quantity: '1',
      description: 'Daily parking pass',
    },
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const selectedCategory = activeCategories.find((c) => c.id === categoryId);
  const isDescriptionRequired =
    selectedCategory?.statement_line === 'misc' ||
    selectedCategory?.statement_line === 'owner_other';

  const nonZeroRows = rows.filter((r) => {
    const amt = Number(r.unit_amount);
    const qty = Number(r.quantity);
    if (!skipZeroDays) return true;
    return !Number.isNaN(amt) && amt !== 0 && !Number.isNaN(qty) && qty > 0;
  });

  const skippedCount = rows.length - nonZeroRows.length;

  const totalPreviewCents = nonZeroRows.reduce((sum, r) => {
    const amt = Number(r.unit_amount) || 0;
    const qty = Number(r.quantity) || 0;
    return sum + Math.round(Math.round(amt * 100) * qty);
  }, 0);

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        key: `row-${Date.now()}-${prev.length}`,
        transaction_date: `${auditMonth}-01`,
        unit_amount: defaultRate || '0',
        quantity: '1',
        description: selectedCategory?.slug === 'parking_fee' ? 'Daily parking pass' : '',
      },
    ]);
  };

  const handlePopulateMonthDays = () => {
    if (!auditMonth) return;
    setRows(buildMonthDayRows(auditMonth, defaultRate || '250'));
    setError(null);
  };

  const handleUpdateRow = (key: string, patch: Partial<BulkRowDraft>) => {
    setRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, ...patch } : r))
    );
  };

  const handleRemoveRow = (key: string) => {
    setRows((prev) => prev.filter((r) => r.key !== key));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!unitId || !categoryId || !auditMonth) {
      setError('Unit, category, and reporting month defaults are required.');
      return;
    }

    if (nonZeroRows.length === 0) {
      setError('Enter at least 1 non-zero row to post.');
      return;
    }

    if (nonZeroRows.length > 100) {
      setError('Bulk posting is limited to 100 rows per request.');
      return;
    }

    const payloadRows: Partial<StoreLedgerBody>[] = [];
    for (const r of nonZeroRows) {
      const amt = Number(r.unit_amount);
      const qty = Number(r.quantity);
      if (!r.transaction_date) {
        setError('Every included row must have a transaction date.');
        return;
      }
      if (Number.isNaN(amt) || amt < 0) {
        setError('Amounts in bulk entry must be 0 or greater.');
        return;
      }
      if (Number.isNaN(qty) || qty < 0.01 || qty > 9999.99) {
        setError('Quantity must be between 0.01 and 9999.99.');
        return;
      }
      if (isDescriptionRequired && !r.description.trim()) {
        setError(
          `Description is required for all rows using "${selectedCategory?.name}".`
        );
        return;
      }

      payloadRows.push({
        transaction_date: r.transaction_date,
        unit_amount: Math.round(amt * 100) / 100,
        quantity: qty,
        description: r.description.trim() || null,
      });
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        defaults: {
          unit_id: Number(unitId),
          category_id: Number(categoryId),
          audit_month: auditMonth,
        },
        rows: payloadRows,
      });
      onClose();
    } catch (err: unknown) {
      const extracted = extractFinancialApiError(
        err,
        'Failed to post bulk ledger entries.'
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
        className="w-full max-w-4xl max-h-[90vh] bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-9 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand)] border border-[var(--brand-nav-border)] flex items-center justify-center shrink-0">
              <Layers className="size-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight truncate">
                Bulk Ledger Entry
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Post up to 100 daily parking or manual rows atomically using shared defaults. Zero-amount or zero-quantity days are skipped automatically.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Defaults & Controls */}
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 space-y-3 shrink-0 text-xs">
          {error && (
            <div className="p-3 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg flex items-start gap-2.5 text-[var(--danger-text)]">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                Default Unit
              </label>
              <select
                value={unitId}
                onChange={(e) => setUnitId(Number(e.target.value))}
                className="w-full h-9 px-2.5 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
              >
                {activeUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.display_code ? `${u.display_code} · ` : ''}
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                Default Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
                className="w-full h-9 px-2.5 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
              >
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                Default Audit Month
              </label>
              <input
                type="month"
                value={auditMonth}
                onChange={(e) => setAuditMonth(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                Rate Preset (₱)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={defaultRate}
                onChange={(e) => setDefaultRate(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePopulateMonthDays}
                className="h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <CalendarRange className="size-3.5 text-[var(--brand)]" />
                <span>Generate Daily Grid for {auditMonth}</span>
              </button>

              <button
                type="button"
                onClick={handleAddRow}
                className="h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>Add Row</span>
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={skipZeroDays}
                onChange={(e) => setSkipZeroDays(e.target.checked)}
                className="rounded border-[var(--border-strong)] accent-[var(--cta)] cursor-pointer"
              />
              <span>Skip zero-amount / zero-qty days</span>
            </label>
          </div>
        </div>

        {/* Editable Rows Grid */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-table-header)] border-b border-[var(--border-strong)] text-[var(--brand-nav-text)] font-semibold">
                  <th className="py-2.5 px-3 w-[150px]">Date</th>
                  <th className="py-2.5 px-3 w-[125px]">Unit Amount (₱)</th>
                  <th className="py-2.5 px-3 w-[95px]">Qty / Cars</th>
                  <th className="py-2.5 px-3">
                    Description {isDescriptionRequired ? '*' : '(Optional)'}
                  </th>
                  <th className="py-2.5 px-3 w-[110px] text-right">Line Total</th>
                  <th className="py-2.5 px-2 w-[40px]" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((r) => {
                  const amt = Number(r.unit_amount) || 0;
                  const qty = Number(r.quantity) || 0;
                  const isZero = amt === 0 || qty === 0;
                  const lineTotal = Math.round(Math.round(amt * 100) * qty) / 100;

                  return (
                    <tr
                      key={r.key}
                      className={
                        skipZeroDays && isZero
                          ? 'bg-[var(--bg-subtle)]/40 text-[var(--text-muted)]'
                          : 'bg-[var(--bg-surface)]'
                      }
                    >
                      <td className="py-2 px-3">
                        <input
                          type="date"
                          value={r.transaction_date}
                          onChange={(e) =>
                            handleUpdateRow(r.key, { transaction_date: e.target.value })
                          }
                          className="w-full h-8 px-2 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={r.unit_amount}
                          onChange={(e) =>
                            handleUpdateRow(r.key, { unit_amount: e.target.value })
                          }
                          className="w-full h-8 px-2 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={0}
                          max={9999.99}
                          step="1"
                          value={r.quantity}
                          onChange={(e) =>
                            handleUpdateRow(r.key, { quantity: e.target.value })
                          }
                          className="w-full h-8 px-2 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={r.description}
                          onChange={(e) =>
                            handleUpdateRow(r.key, { description: e.target.value })
                          }
                          placeholder="Optional note"
                          className="w-full h-8 px-2 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded text-[var(--text-primary)]"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-medium">
                        {skipZeroDays && isZero ? (
                          <span className="text-[11px] text-[var(--text-muted)]">
                            Skipped
                          </span>
                        ) : (
                          formatPHP(lineTotal)
                        )}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(r.key)}
                          disabled={rows.length <= 1}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--danger-text)] rounded disabled:opacity-30 cursor-pointer"
                          title="Remove row"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-[var(--text-secondary)] tabular-nums">
            <span>
              Posting <strong className="text-[var(--text-primary)]">{nonZeroRows.length}</strong> row
              {nonZeroRows.length === 1 ? '' : 's'}
            </span>
            {skippedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{skippedCount} zero day(s) skipped</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>
              Batch Total:{' '}
              <strong className="font-mono text-[var(--text-primary)]">
                {formatPHP(totalPreviewCents / 100)}
              </strong>
            </span>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting || nonZeroRows.length === 0}
              className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Plus className="size-3.5" />
              <span>
                {isSubmitting
                  ? 'Posting Batch...'
                  : `Post ${nonZeroRows.length} Entry${nonZeroRows.length === 1 ? '' : 's'}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
