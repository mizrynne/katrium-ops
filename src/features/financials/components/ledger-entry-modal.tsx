import React, { useMemo, useState } from 'react';
import {
  X,
  Plus,
  Save,
  AlertCircle,
  Lock,
  History,
  Info,
  ArrowRight,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { listBookings } from '@/features/bookings/api';
import type { Unit } from '@/types/unit.types';
import type { TransactionCategory } from '../types';
import {
  LEDGER_CHANNEL_OPTIONS,
  extractFinancialApiError,
  formatAuditMonthLabel,
  formatPHP,
  getCurrentYearMonth,
  normalizeAuditMonth,
  type LedgerRow,
  type StoreLedgerBody,
  type UpdateLedgerBody,
} from '../ledger-types';

export interface LedgerEntryPreset {
  unit_id?: number;
  category_id?: number;
  audit_month?: string; // YYYY-MM or YYYY-MM-01
  transaction_date?: string;
  adjusts_audit_month?: string | null; // YYYY-MM or YYYY-MM-01
  description?: string;
  unit_amount?: number;
}

interface LedgerEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingRow: LedgerRow | null;
  preset?: LedgerEntryPreset | null;
  units: Unit[];
  categories: TransactionCategory[];
  onSubmit: (
    payload: StoreLedgerBody | UpdateLedgerBody,
    rowId?: number
  ) => Promise<void>;
}

export const LedgerEntryModal: React.FC<LedgerEntryModalProps> = ({
  isOpen,
  onClose,
  editingRow,
  preset,
  units,
  categories,
  onSubmit,
}) => {
  const isEditing = Boolean(editingRow);

  const selectableUnits = useMemo(
    () => units.filter((u) => u.is_active || u.id === editingRow?.unit_id),
    [units, editingRow?.unit_id]
  );

  const activeCategories = useMemo(
    () =>
      categories
        .filter((c) => c.is_active || c.id === editingRow?.category_id)
        .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)),
    [categories, editingRow?.category_id]
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonth = getCurrentYearMonth();

  const initialUnitId =
    editingRow?.unit_id ?? preset?.unit_id ?? selectableUnits[0]?.id ?? 0;
  const initialCategoryId =
    editingRow?.category_id ?? preset?.category_id ?? activeCategories[0]?.id ?? 0;
  const initialIsAdjustment = Boolean(
    editingRow?.adjusts_audit_month ?? preset?.adjusts_audit_month
  );
  const initialAdjustsMonth = (
    editingRow?.adjusts_audit_month ??
    preset?.adjusts_audit_month ??
    ''
  ).slice(0, 7);
  const initialAuditMonth = (
    editingRow?.audit_month ??
    (initialIsAdjustment ? currentMonth : preset?.audit_month ?? currentMonth)
  ).slice(0, 7);

  const [unitId, setUnitId] = useState<number>(initialUnitId);
  const [categoryId, setCategoryId] = useState<number>(initialCategoryId);
  const [isAdjustment, setIsAdjustment] = useState<boolean>(initialIsAdjustment);
  const [adjustsAuditMonth, setAdjustsAuditMonth] = useState<string>(initialAdjustsMonth);
  const [auditMonth, setAuditMonth] = useState<string>(initialAuditMonth);
  const [transactionDate, setTransactionDate] = useState<string>(
    editingRow?.transaction_date ?? preset?.transaction_date ?? todayIso
  );
  const [bookingId, setBookingId] = useState<number | null>(
    editingRow?.booking_id ?? null
  );
  const [channel, setChannel] = useState<string>(editingRow?.channel ?? '');
  const [unitAmount, setUnitAmount] = useState<string>(
    editingRow
      ? String(editingRow.unit_amount)
      : preset?.unit_amount !== undefined
      ? String(preset.unit_amount)
      : ''
  );
  const [quantity, setQuantity] = useState<string>(
    editingRow ? String(editingRow.quantity) : '1'
  );
  const [description, setDescription] = useState<string>(
    editingRow?.description ?? preset?.description ?? ''
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Fetch unit bookings when creating so user can optionally link a booking
  const { data: unitBookingsData } = useQuery({
    queryKey: ['bookings', 'for-ledger', unitId],
    queryFn: () =>
      listBookings({
        unit_id: unitId,
        sort: '-check_in',
        per_page: 50,
      }),
    enabled: Boolean(isOpen && !isEditing && unitId),
  });

  const unitBookings = unitBookingsData?.data ?? [];

  if (!isOpen) return null;

  const selectedCategory = activeCategories.find((c) => c.id === categoryId);
  const isDescriptionRequired =
    selectedCategory?.statement_line === 'misc' ||
    selectedCategory?.statement_line === 'owner_other';

  const parsedUnitAmount = Number(unitAmount);
  const parsedQty = Number(quantity);
  const previewAmount =
    unitAmount.trim() !== '' &&
    !Number.isNaN(parsedUnitAmount) &&
    !Number.isNaN(parsedQty)
      ? Math.round(Math.round(parsedUnitAmount * 100) * parsedQty) / 100
      : null;

  const handleToggleAdjustment = (checked: boolean) => {
    setIsAdjustment(checked);
    setError(null);
    setErrorCode(undefined);
    if (checked) {
      if (!adjustsAuditMonth) {
        // Default locked target to previous month if current month is selected
        const prevDate = new Date();
        prevDate.setMonth(prevDate.getMonth() - 1);
        const fallbackPrev = `${prevDate.getFullYear()}-${String(
          prevDate.getMonth() + 1
        ).padStart(2, '0')}`;
        setAdjustsAuditMonth(auditMonth < currentMonth ? auditMonth : fallbackPrev);
      }
      setAuditMonth(currentMonth);
    } else {
      setAdjustsAuditMonth('');
    }
  };

  const handleSwitchToAdjustmentFromLock = () => {
    const lockedMonth = auditMonth || transactionDate.slice(0, 7);
    setIsAdjustment(true);
    setAdjustsAuditMonth(lockedMonth);
    setAuditMonth(currentMonth > lockedMonth ? currentMonth : '');
    setError(null);
    setErrorCode(undefined);
    setFieldErrors({});
  };

  const handleBookingSelect = (nextBookingIdStr: string) => {
    const nextId = nextBookingIdStr ? Number(nextBookingIdStr) : null;
    setBookingId(nextId);
    if (nextId) {
      const found = unitBookings.find((b) => b.id === nextId);
      if (found) {
        setChannel(found.ota_source || '');
        if (!isAdjustment) {
          setAuditMonth(found.check_out.slice(0, 7));
        }
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode(undefined);
    setFieldErrors({});

    if (!isEditing && !unitId) {
      setError('Please select a unit.');
      return;
    }
    if (!isEditing && !categoryId) {
      setError('Please select a category.');
      return;
    }
    if (!transactionDate) {
      setError('Transaction date is required.');
      return;
    }

    if (unitAmount.trim() === '' || Number.isNaN(parsedUnitAmount)) {
      setError('Unit amount is required.');
      setFieldErrors({ unit_amount: ['Enter a valid amount (₱0.00 or higher).'] });
      return;
    }

    const effectiveIsAdj = isEditing
      ? Boolean(editingRow?.adjusts_audit_month)
      : isAdjustment;
    const isNegativeRuleCap = Boolean(
      isEditing && editingRow?.origin === 'rule' && editingRow.unit_amount < 0
    );

    if (parsedUnitAmount < 0 && !effectiveIsAdj && !isNegativeRuleCap) {
      setError('Negative amounts are only allowed when posting an adjustment.');
      setFieldErrors({
        unit_amount: ['Negative unit_amount requires adjusts_audit_month.'],
      });
      return;
    }

    if (Number.isNaN(parsedQty) || parsedQty < 0.01 || parsedQty > 9999.99) {
      setError('Quantity must be between 0.01 and 9999.99.');
      setFieldErrors({ quantity: ['Quantity must be between 0.01 and 9999.99.'] });
      return;
    }

    if (isDescriptionRequired && !description.trim()) {
      setError(
        `Description is required for "${selectedCategory?.name}" (${selectedCategory?.statement_line}).`
      );
      setFieldErrors({
        description: ['A description is required for misc and owner_other lines.'],
      });
      return;
    }

    if (!isEditing && isAdjustment) {
      if (!adjustsAuditMonth) {
        setError('Select which locked month this adjustment corrects.');
        setFieldErrors({ adjusts_audit_month: ['Required for adjustments.'] });
        return;
      }
      if (!auditMonth || normalizeAuditMonth(auditMonth) <= normalizeAuditMonth(adjustsAuditMonth)) {
        setError(
          `Audit Month (${auditMonth || 'unset'}) must be later than the adjusted month (${adjustsAuditMonth}).`
        );
        setFieldErrors({
          audit_month: ['Adjustment audit_month must be a later open month.'],
        });
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (isEditing && editingRow) {
        const updatePayload: UpdateLedgerBody = {
          unit_amount: Math.round(parsedUnitAmount * 100) / 100,
          quantity: parsedQty,
          transaction_date: transactionDate,
          audit_month: auditMonth || undefined,
          description: description.trim() || null,
          ...(!editingRow.booking_id ? { channel: channel || null } : {}),
        };
        await onSubmit(updatePayload, editingRow.id);
      } else {
        const storePayload: StoreLedgerBody = {
          unit_id: Number(unitId),
          category_id: Number(categoryId),
          unit_amount: Math.round(parsedUnitAmount * 100) / 100,
          quantity: parsedQty,
          transaction_date: transactionDate,
          audit_month: auditMonth || null,
          description: description.trim() || null,
          ...(bookingId ? { booking_id: bookingId } : { channel: channel || null }),
          ...(isAdjustment && adjustsAuditMonth
            ? { adjusts_audit_month: adjustsAuditMonth }
            : {}),
        };
        await onSubmit(storePayload);
      }
      onClose();
    } catch (err: unknown) {
      const extracted = extractFinancialApiError(err, 'Failed to save ledger entry.');
      setError(extracted.message);
      setErrorCode(extracted.code);
      setFieldErrors(extracted.fieldErrors);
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
        className="w-full max-w-xl max-h-[90vh] bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-9 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand)] border border-[var(--brand-nav-border)] flex items-center justify-center shrink-0">
              {isAdjustment || editingRow?.adjusts_audit_month ? (
                <History className="size-4.5" />
              ) : (
                <Plus className="size-4.5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight truncate">
                {isEditing
                  ? 'Edit Ledger Entry'
                  : isAdjustment
                  ? 'Post Ledger Adjustment'
                  : 'Add Ledger Entry'}
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {isAdjustment
                  ? 'Adjustments record late or negative corrections inside a later open audit month.'
                  : 'Line totals are computed in exact centavos on save.'}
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {error && (
            <div
              className={`p-3 rounded-lg border text-xs space-y-2 ${
                errorCode === 'period_locked'
                  ? 'bg-[var(--warn-wash)] border-[var(--warn-border)] text-[var(--warn-text)]'
                  : 'bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              {errorCode === 'period_locked' && !isEditing && !isAdjustment && (
                <button
                  type="button"
                  onClick={handleSwitchToAdjustmentFromLock}
                  className="ml-6 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--warn-border)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                >
                  <History className="size-3.5" />
                  <span>Post adjustment in current month instead</span>
                  <ArrowRight className="size-3" />
                </button>
              )}
            </div>
          )}

          {isEditing && editingRow ? (
            <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span className="flex items-center gap-1 font-medium uppercase tracking-wider">
                  <Lock className="size-3" />
                  Immutable Entry Fields
                </span>
                <span>Void &amp; recreate to move unit/category</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div>
                  <span className="text-[11px] text-[var(--text-muted)] block">Unit</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {editingRow.unit?.display_code} · {editingRow.unit?.name}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--text-muted)] block">Category</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {editingRow.category?.name || `Category #${editingRow.category_id}`}
                  </span>
                </div>
                {editingRow.adjusts_audit_month && (
                  <div className="sm:col-span-2">
                    <span className="text-[11px] text-[var(--text-muted)] block">
                      Adjusts Locked Month
                    </span>
                    <span className="font-medium text-[var(--warn-text)]">
                      {formatAuditMonthLabel(editingRow.adjusts_audit_month)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Adjustment Mode Toggle */}
              <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <span className="font-medium text-[var(--text-primary)] block">
                    Adjustment for a locked month
                  </span>
                  <span className="text-[11px] text-[var(--text-secondary)] block">
                    Enable for late items or negative corrections referencing an approved month.
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={isAdjustment}
                    onChange={(e) => handleToggleAdjustment(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[var(--border-strong)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[var(--bg-surface)] after:border-[var(--border-strong)] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--cta)]" />
                </label>
              </div>

              {/* Unit & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Unit <span className="text-[var(--danger-text)]">*</span>
                  </label>
                  <select
                    value={unitId}
                    onChange={(e) => {
                      setUnitId(Number(e.target.value));
                      setBookingId(null);
                    }}
                    className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
                    required
                  >
                    {selectableUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.display_code ? `${u.display_code} · ` : ''}
                        {u.name}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.unit_id?.[0] && (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                      {fieldErrors.unit_id[0]}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Category <span className="text-[var(--danger-text)]">*</span>
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(Number(e.target.value))}
                    className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
                    required
                  >
                    {activeCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (
                        {c.treatment === 'owner_settlement'
                          ? 'Partner Payout'
                          : c.type === 'income'
                          ? 'Money In'
                          : 'Money Out'}
                        )
                      </option>
                    ))}
                  </select>
                  {fieldErrors.category_id?.[0] && (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                      {fieldErrors.category_id[0]}
                    </p>
                  )}
                </div>
              </div>

              {isAdjustment && (
                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Corrects Locked Month (adjusts_audit_month){' '}
                    <span className="text-[var(--danger-text)]">*</span>
                  </label>
                  <input
                    type="month"
                    value={adjustsAuditMonth}
                    onChange={(e) => setAdjustsAuditMonth(e.target.value)}
                    className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                    required
                  />
                  {fieldErrors.adjusts_audit_month?.[0] && (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                      {fieldErrors.adjusts_audit_month[0]}
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {/* Amount & Quantity */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                <span>
                  Unit Amount <span className="text-[var(--danger-text)]">*</span>
                </span>
                <span className="text-[11px] text-[var(--text-muted)] font-normal">
                  {isAdjustment || editingRow?.adjusts_audit_month
                    ? 'Negative allowed for adjustments'
                    : '₱0 allowed · max 2 decimals'}
                </span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-muted)] pointer-events-none">
                  ₱
                </span>
                <input
                  type="number"
                  step="0.01"
                  min={
                    isAdjustment ||
                    editingRow?.adjusts_audit_month ||
                    (editingRow?.origin === 'rule' && editingRow.unit_amount < 0)
                      ? undefined
                      : 0
                  }
                  value={unitAmount}
                  onChange={(e) => setUnitAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-10 pl-8 pr-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                  required
                />
              </div>
              {fieldErrors.unit_amount?.[0] && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                  {fieldErrors.unit_amount[0]}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                Quantity
              </label>
              <input
                type="number"
                min={0.01}
                max={9999.99}
                step="0.01"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                required
              />
              {fieldErrors.quantity?.[0] && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                  {fieldErrors.quantity[0]}
                </p>
              )}
            </div>
          </div>

          {previewAmount !== null && (
            <div className="px-3.5 py-2 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Line Total Preview</span>
              <strong className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {formatPHP(previewAmount)}
              </strong>
            </div>
          )}

          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                Transaction Date <span className="text-[var(--danger-text)]">*</span>
              </label>
              <input
                type="date"
                value={transactionDate}
                onChange={(e) => {
                  setTransactionDate(e.target.value);
                  if (!isEditing && !isAdjustment && !bookingId && e.target.value) {
                    setAuditMonth(e.target.value.slice(0, 7));
                  }
                }}
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                required
              />
              {fieldErrors.transaction_date?.[0] && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                  {fieldErrors.transaction_date[0]}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                <span>Audit Month</span>
                <span className="text-[11px] text-[var(--text-muted)] font-normal">
                  {isAdjustment ? 'Must be open & later' : 'Month applied'}
                </span>
              </label>
              <input
                type="month"
                value={auditMonth}
                onChange={(e) => setAuditMonth(e.target.value)}
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
              />
              {fieldErrors.audit_month?.[0] && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                  {fieldErrors.audit_month[0]}
                </p>
              )}
            </div>
          </div>

          {/* Booking & Channel */}
          {(!isEditing || !editingRow?.booking_id) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {!isEditing && (
                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                    <span>Linked Booking</span>
                    <span className="text-[11px] text-[var(--text-muted)] font-normal">
                      Optional
                    </span>
                  </label>
                  <select
                    value={bookingId ?? ''}
                    onChange={(e) => handleBookingSelect(e.target.value)}
                    className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
                  >
                    <option value="">None (Non-booking entry)</option>
                    {unitBookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        #{b.id} · {b.guest?.full_name || 'Guest'} ({b.check_in.slice(0, 10)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className={isEditing ? 'sm:col-span-2' : ''}>
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                  <span>Channel</span>
                  <span className="text-[11px] text-[var(--text-muted)] font-normal">
                    {bookingId ? 'Derived from booking' : 'Leave blank for non-booking'}
                  </span>
                </label>
                <select
                  value={channel}
                  disabled={Boolean(bookingId)}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
                >
                  <option value="">Unassigned / Non-booking</option>
                  {LEDGER_CHANNEL_OPTIONS.map((ch) => (
                    <option key={ch.value} value={ch.value}>
                      {ch.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
              <span>
                Description{' '}
                {isDescriptionRequired && (
                  <span className="text-[var(--danger-text)]">*</span>
                )}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] font-normal">
                {isDescriptionRequired
                  ? 'Required for misc / owner_other lines'
                  : 'Optional'}
              </span>
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isDescriptionRequired
                  ? 'Describe this miscellaneous or owner item...'
                  : 'e.g. Meralco November billing or overnight parking'
              }
              required={isDescriptionRequired}
              className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
            />
            {fieldErrors.description?.[0] && (
              <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                {fieldErrors.description[0]}
              </p>
            )}
          </div>

          {selectedCategory?.requires_monthly_entry && (
            <div className="p-2.5 rounded-lg bg-[var(--sage-wash)] border border-[var(--sage-border)] text-[11px] text-[var(--sage-text)] flex items-start gap-2">
              <Info className="size-3.5 shrink-0 mt-0.5" />
              <span>
                This category requires a monthly entry before statement approval. Entering ₱0.00 satisfies the requirement.
              </span>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-end gap-2.5 shrink-0">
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
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <div className="size-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>Saving...</span>
              </>
            ) : isEditing ? (
              <>
                <Save className="size-3.5" />
                <span>Save Entry</span>
              </>
            ) : isAdjustment ? (
              <>
                <History className="size-3.5" />
                <span>Post Adjustment</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                <span>Post Entry</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
