import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  X,
  Save,
  Ban,
  Lock,
  ExternalLink,
  History,
  Info,
  AlertTriangle,
  AlertCircle,
} from 'lucide-react';
import {
  LEDGER_CHANNEL_OPTIONS,
  extractFinancialApiError,
  formatPHP,
  type LedgerRow,
  type UpdateLedgerBody,
} from '../ledger-types';
import {
  ELECTRICITY_LOW_WARNING_TEXT,
  FINANCIAL_LABELS,
  ZERO_AMOUNT_QUICK_PICKS,
  formatAuditMonthLong,
  formatChannelLabel,
  formatEntryTypeLabel,
  formatSourceLabel,
  getLedgerRowEditLock,
  hasPayoutMeta,
  isLowElectricityForActiveUnit,
} from '../terminology';

interface LedgerEntryDrawerProps {
  row: LedgerRow | null;
  onClose: () => void;
  canWrite: boolean;
  isLocked: boolean;
  isPartner?: boolean;
  bookedNights?: number;
  onSave: (id: number, payload: UpdateLedgerBody) => Promise<void>;
  onVoid: (id: number, reason?: string) => Promise<void>;
  onPostAdjustment?: (unitId: number, lockedAuditMonth: string) => void;
  onInspectBooking?: (bookingId: number) => void;
}

function buildEditSchema(options: {
  allowNegative: boolean;
  isDescriptionAlwaysRequired: boolean;
  categoryName?: string | null;
  categorySlug?: string | null;
  bookedNights: number;
}) {
  return z
    .object({
      unit_amount: z
        .string()
        .trim()
        .min(1, 'Enter an amount.')
        .refine((v) => !Number.isNaN(Number(v)), 'Enter a valid number.')
        .refine(
          (v) => options.allowNegative || Number(v) >= 0,
          'Amount cannot be negative.'
        ),
      quantity: z
        .string()
        .trim()
        .min(1, 'Enter a quantity.')
        .refine((v) => {
          const n = Number(v);
          return !Number.isNaN(n) && n >= 0.01 && n <= 9999.99;
        }, 'Quantity must be between 0.01 and 9999.99.'),
      transaction_date: z.string().min(1, 'Transaction date is required.'),
      audit_month: z.string().min(1, 'Audit Month is required.'),
      channel: z.string(),
      description: z.string(),
    })
    .superRefine((vals, ctx) => {
      const amt = Number(vals.unit_amount);
      const qty = Number(vals.quantity);
      const total =
        !Number.isNaN(amt) && !Number.isNaN(qty) ? amt * qty : amt;
      const desc = vals.description.trim();

      if (options.isDescriptionAlwaysRequired && !desc) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['description'],
          message: 'Please enter a short description for this category.',
        });
        return;
      }

      if (!Number.isNaN(total) && total === 0 && !desc) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['description'],
          message: 'Please add a short reason note for a ₱0.00 entry.',
        });
        return;
      }

      if (
        isLowElectricityForActiveUnit({
          amount: total,
          categoryName: options.categoryName,
          categorySlug: options.categorySlug,
          bookedNights: options.bookedNights,
        }) &&
        !desc
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['description'],
          message:
            'Add a brief note confirming this low Electricity amount in PHP.',
        });
      }
    });
}

type EditFormValues = z.infer<ReturnType<typeof buildEditSchema>>;

export const LedgerEntryDrawer: React.FC<LedgerEntryDrawerProps> = ({
  row,
  onClose,
  canWrite,
  isLocked,
  isPartner = false,
  bookedNights = 0,
  onSave,
  onVoid,
  onPostAdjustment,
  onInspectBooking,
}) => {
  const [isConfirmingVoid, setIsConfirmingVoid] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const allowNegative = Boolean(
    row &&
      (row.adjusts_audit_month ||
        (row.origin === 'rule' && row.unit_amount < 0))
  );
  const isDescriptionAlwaysRequired = Boolean(
    row?.category?.statement_line === 'misc' ||
      row?.category?.statement_line === 'owner_other'
  );

  const schema = buildEditSchema({
    allowNegative,
    isDescriptionAlwaysRequired,
    categoryName: row?.category?.name,
    categorySlug: row?.category?.slug,
    bookedNights,
  });

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<EditFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      unit_amount: row ? String(row.unit_amount) : '',
      quantity: row ? String(row.quantity) : '1',
      transaction_date: row?.transaction_date ?? '',
      audit_month: row ? row.audit_month.slice(0, 7) : '',
      channel: row?.channel ?? '',
      description: row?.description ?? '',
    },
  });

  const watchedAmount = useWatch({ control, name: 'unit_amount' });
  const watchedQty = useWatch({ control, name: 'quantity' });

  useEffect(() => {
    if (!row) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [row, onClose]);

  if (!row) return null;

  const lockState = getLedgerRowEditLock(row, isLocked);
  const isReadOnly = !canWrite || lockState.readOnly;
  const readOnlyReason = !canWrite
    ? 'Read-only access'
    : lockState.reason;

  const parsedUnitAmt = Number(watchedAmount);
  const parsedQty = Number(watchedQty);
  const previewTotal =
    watchedAmount?.trim() !== '' &&
    !Number.isNaN(parsedUnitAmt) &&
    !Number.isNaN(parsedQty)
      ? Math.round(Math.round(parsedUnitAmt * 100) * parsedQty) / 100
      : null;

  const showZeroQuickPicks =
    !isReadOnly && previewTotal !== null && previewTotal === 0;

  const showLowElectricityWarning =
    !isReadOnly &&
    isLowElectricityForActiveUnit({
      amount: previewTotal,
      categoryName: row.category?.name,
      categorySlug: row.category?.slug,
      bookedNights,
    });

  const showPayoutMeta = !isPartner && hasPayoutMeta(row.meta);
  const meta = row.meta;
  const sourceLabel = formatSourceLabel(row);
  const entryTypeLabel = formatEntryTypeLabel(row.type, row.treatment);

  const onFormSubmit = async (values: EditFormValues) => {
    setServerError(null);
    try {
      const payload: UpdateLedgerBody = {
        unit_amount: Math.round(Number(values.unit_amount) * 100) / 100,
        quantity: Number(values.quantity),
        transaction_date: values.transaction_date,
        audit_month: values.audit_month,
        description: values.description.trim() || null,
        ...(!row.booking_id ? { channel: values.channel || null } : {}),
      };
      await onSave(row.id, payload);
      onClose();
    } catch (err: unknown) {
      const extracted = extractFinancialApiError(
        err,
        'Failed to save changes.'
      );
      setServerError(extracted.message);
    }
  };

  const handleConfirmVoid = async () => {
    setServerError(null);
    setIsVoiding(true);
    try {
      await onVoid(row.id, voidReason.trim() || undefined);
      onClose();
    } catch (err: unknown) {
      const extracted = extractFinancialApiError(
        err,
        'Failed to void entry.'
      );
      setServerError(extracted.message);
    } finally {
      setIsVoiding(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/15"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isReadOnly ? 'View Ledger Entry' : 'Edit Ledger Entry'}
    >
      <aside
        className="w-full max-w-md h-full bg-[var(--bg-surface)] border-l border-[var(--border-strong)] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                {entryTypeLabel}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                {sourceLabel}
              </span>
              {row.is_overridden && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--warn-wash)] border border-[var(--warn-border)] text-[var(--warn-text)]">
                  edited
                </span>
              )}
              {row.is_voided && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--danger-wash)] border border-[var(--danger-border)] text-[var(--danger-text)]">
                  Voided
                </span>
              )}
            </div>
            <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] truncate">
              {row.category?.name || `Category #${row.category_id}`}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
              {row.unit?.display_code} · {row.unit?.name}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
          >
            <X className="size-4.5" />
          </button>
        </div>

        {/* Scrollable Form / Read-Only Body */}
        <form
          id="ledger-entry-drawer-form"
          onSubmit={handleSubmit(onFormSubmit)}
          className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
        >
          {/* Lock / Read-Only Banner */}
          {isReadOnly && readOnlyReason && (
            <div className="p-3 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)] text-[var(--warn-text)] flex items-start gap-2">
              <Lock className="size-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="font-semibold block">{readOnlyReason}</span>
                {isLocked && !row.is_voided && canWrite && onPostAdjustment && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onPostAdjustment(row.unit_id, row.audit_month);
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-[var(--warn-border)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <History className="size-3" />
                    <span>Post Adjustment in Open Month</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Server Error */}
          {serverError && (
            <div className="p-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-wash)] text-[var(--danger-text)] flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Non-blocking low electricity warning */}
          {showLowElectricityWarning && (
            <div className="p-3 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)] text-[var(--warn-text)] flex items-start gap-2">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
              <span>{ELECTRICITY_LOW_WARNING_TEXT}</span>
            </div>
          )}

          {/* Total Amount Summary Strip */}
          <div className="px-4 py-3 rounded-xl bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] flex items-center justify-between gap-3">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Line Total
              {row.origin === 'booking' && row.type === 'income'
                ? ' (Beds24 Net)'
                : ''}
            </span>
            <span className="font-serif text-xl font-semibold text-[var(--text-primary)] tabular-nums">
              {previewTotal !== null ? formatPHP(previewTotal) : formatPHP(row.amount)}
            </span>
          </div>

          {/* Amount & Quantity */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-[11px] font-medium text-[var(--text-primary)] mb-1">
                Amount (PHP)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[var(--text-muted)] pointer-events-none">
                  ₱
                </span>
                <input
                  type="number"
                  step="0.01"
                  disabled={isReadOnly}
                  {...register('unit_amount')}
                  className="w-full h-9 pl-7 pr-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] font-mono tabular-nums disabled:opacity-65 disabled:bg-[var(--bg-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                />
              </div>
              {errors.unit_amount && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                  {errors.unit_amount.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-primary)] mb-1">
                Qty
              </label>
              <input
                type="number"
                step="0.01"
                disabled={isReadOnly}
                {...register('quantity')}
                className="w-full h-9 px-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] font-mono tabular-nums disabled:opacity-65 disabled:bg-[var(--bg-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
              />
              {errors.quantity && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                  {errors.quantity.message}
                </p>
              )}
            </div>
          </div>

          {/* Transaction Date & Audit Month */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-primary)] mb-1">
                Transaction Date
              </label>
              <input
                type="date"
                disabled={isReadOnly}
                {...register('transaction_date')}
                className="w-full h-9 px-2.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] tabular-nums disabled:opacity-65 disabled:bg-[var(--bg-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
              />
              {errors.transaction_date && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                  {errors.transaction_date.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-primary)] mb-1">
                {FINANCIAL_LABELS.auditMonth}
              </label>
              <input
                type="month"
                disabled={isReadOnly}
                {...register('audit_month')}
                className="w-full h-9 px-2.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] tabular-nums disabled:opacity-65 disabled:bg-[var(--bg-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
              />
              {errors.audit_month && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                  {errors.audit_month.message}
                </p>
              )}
            </div>
          </div>

          {/* Channel */}
          {!row.booking_id ? (
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-primary)] mb-1">
                {FINANCIAL_LABELS.channel}
              </label>
              <select
                disabled={isReadOnly}
                {...register('channel')}
                className="w-full h-9 px-2.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] disabled:opacity-65 disabled:bg-[var(--bg-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer disabled:cursor-not-allowed"
              >
                <option value="">None / Non-booking</option>
                {LEDGER_CHANNEL_OPTIONS.map((ch) => (
                  <option key={ch.value} value={ch.value}>
                    {ch.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)]">
                {FINANCIAL_LABELS.channel} · Linked Booking
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="text-[var(--text-primary)] font-medium">
                  {formatChannelLabel(row.channel)}
                </span>
                {onInspectBooking ? (
                  <button
                    type="button"
                    onClick={() => onInspectBooking(row.booking_id!)}
                    className="font-mono font-medium text-[var(--brand)] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>#{row.booking_id}</span>
                    <ExternalLink className="size-3" />
                  </button>
                ) : (
                  <span className="font-mono text-[var(--text-secondary)]">
                    #{row.booking_id}
                  </span>
                )}
              </span>
            </div>
          )}

          {/* Description */}
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-primary)] mb-1">
              Description
              {(isDescriptionAlwaysRequired ||
                showZeroQuickPicks ||
                showLowElectricityWarning) && (
                <span className="text-[var(--danger-text)] ml-0.5">*</span>
              )}
            </label>
            <textarea
              rows={3}
              disabled={isReadOnly}
              {...register('description')}
              placeholder={
                showZeroQuickPicks
                  ? 'Add a brief reason for ₱0.00...'
                  : 'Add details or receipt note...'
              }
              className="w-full px-3 py-2 rounded-lg bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:opacity-65 disabled:bg-[var(--bg-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] resize-none"
            />
            {showZeroQuickPicks && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {ZERO_AMOUNT_QUICK_PICKS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() =>
                      setValue('description', chip, { shouldValidate: true })
                    }
                    className="px-2 py-1 rounded-md text-[11px] font-medium bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] cursor-pointer transition-colors"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}
            {errors.description && (
              <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                {errors.description.message}
              </p>
            )}
          </div>

          {/* Adjustment link */}
          {row.adjusts_audit_month && (
            <div className="px-3 py-2 rounded-lg bg-[var(--warn-wash)]/55 border border-[var(--warn-border)] flex items-center justify-between">
              <span className="text-[var(--warn-text)]">
                Corrects Locked {FINANCIAL_LABELS.auditMonth}
              </span>
              <Link
                to={`/reports?audit_month=${row.adjusts_audit_month.slice(0, 7)}`}
                onClick={onClose}
                className="font-medium text-[var(--warn-text)] hover:underline inline-flex items-center gap-1"
              >
                <span>{formatAuditMonthLong(row.adjusts_audit_month)}</span>
                <ExternalLink className="size-3" />
              </Link>
            </div>
          )}

          {/* Staff-only Payout Details */}
          {showPayoutMeta && meta && (
            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
                <Info className="size-3.5 text-[var(--brand)]" />
                <span>Payout Details</span>
              </div>
              <div className="p-3 rounded-lg bg-[var(--bg-subtle)]/60 border border-[var(--border-subtle)] space-y-1.5 tabular-nums">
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
              </div>
            </div>
          )}

          {/* Void Audit Trail */}
          {row.is_voided && row.voided_at !== undefined && (
            <div className="p-3 rounded-lg bg-[var(--danger-wash)]/60 border border-[var(--danger-border)] text-[var(--danger-text)] space-y-1">
              <span className="font-medium block">
                Voided on {row.voided_at ? row.voided_at.slice(0, 10) : '—'}
              </span>
              {row.void_reason && (
                <span className="block text-[11px]">
                  Reason: {row.void_reason}
                </span>
              )}
            </div>
          )}

          {/* Inline Two-Step Void Confirmation */}
          {!isReadOnly && isConfirmingVoid && (
            <div className="p-3.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-wash)]/65 space-y-2.5">
              <p className="font-semibold text-[var(--danger-text)]">
                Confirm voiding this entry?
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Voided entries cannot be restored. They remain in the audit trail if needed.
              </p>
              <input
                type="text"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Optional reason for voiding..."
                className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--danger-border)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsConfirmingVoid(false);
                    setVoidReason('');
                  }}
                  disabled={isVoiding}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Keep Entry
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmVoid()}
                  disabled={isVoiding}
                  className="px-3 py-1.5 rounded-lg bg-[var(--danger-text)] text-white font-medium hover:opacity-90 cursor-pointer disabled:opacity-60"
                >
                  {isVoiding ? 'Voiding...' : 'Confirm Void'}
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between gap-2 shrink-0">
          {!isReadOnly ? (
            <button
              type="button"
              onClick={() => setIsConfirmingVoid((prev) => !prev)}
              disabled={isSubmitting || isVoiding}
              className="px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--danger-text)] hover:bg-[var(--danger-wash)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Ban className="size-3.5" />
              <span>Void Entry</span>
            </button>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">
              {formatAuditMonthLong(row.audit_month)}
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting || isVoiding}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              {isReadOnly ? 'Close' : 'Cancel'}
            </button>
            {!isReadOnly && (
              <button
                type="submit"
                form="ledger-entry-drawer-form"
                disabled={isSubmitting || isVoiding}
                className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="size-3.5" />
                <span>{isSubmitting ? 'Saving...' : 'Save'}</span>
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
