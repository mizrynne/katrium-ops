import React, { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Save,
  Ban,
  Lock,
  AlertTriangle,
  AlertCircle,
} from 'lucide-react';
import {
  extractFinancialApiError,
  formatPHP,
  type LedgerRow,
  type StoreLedgerBody,
  type UpdateLedgerBody,
} from '../ledger-types';
import {
  ELECTRICITY_LOW_WARNING_TEXT,
  FINANCIAL_LABELS,
  ZERO_AMOUNT_QUICK_PICKS,
  formatChannelLabel,
  formatEntryTypeLabel,
  formatSourceLabel,
  getLedgerRowEditLock,
  isLowElectricityForActiveUnit,
} from '../terminology';

// ---- Inline Missing Bill Entry Form ---------------------------------------

interface InlineMissingBillFormProps {
  unitId: number;
  auditMonth: string; // YYYY-MM-01 or YYYY-MM
  category: { id: number; slug: string; name: string };
  bookedNights: number;
  onSave: (payload: StoreLedgerBody) => Promise<void>;
  onCancel: () => void;
}

function buildMissingBillSchema(category: { slug: string; name: string }, bookedNights: number) {
  return z
    .object({
      amount: z
        .string()
        .trim()
        .min(1, 'Enter an amount in PHP.')
        .refine((v) => !Number.isNaN(Number(v)), 'Enter a valid number.')
        .refine((v) => Number(v) >= 0, 'Amount cannot be negative.'),
      description: z.string(),
    })
    .superRefine((vals, ctx) => {
      const num = Number(vals.amount);
      const desc = vals.description.trim();

      if (!Number.isNaN(num) && num === 0 && !desc) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['description'],
          message: 'Please add a short reason note before saving ₱0.00.',
        });
        return;
      }

      if (
        isLowElectricityForActiveUnit({
          amount: num,
          categoryName: category.name,
          categorySlug: category.slug,
          bookedNights,
        }) &&
        !desc
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['description'],
          message: 'Add a short note confirming this amount is in PHP.',
        });
      }
    });
}

type MissingBillValues = z.infer<ReturnType<typeof buildMissingBillSchema>>;

export const InlineMissingBillForm: React.FC<InlineMissingBillFormProps> = ({
  unitId,
  auditMonth,
  category,
  bookedNights,
  onSave,
  onCancel,
}) => {
  const [serverError, setServerError] = useState<string | null>(null);
  const schema = buildMissingBillSchema(category, bookedNights);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<MissingBillValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount: '',
      description: '',
    },
  });

  const watchedAmount = useWatch({ control, name: 'amount' });
  const parsedAmount =
    watchedAmount !== undefined && watchedAmount.trim() !== ''
      ? Number(watchedAmount)
      : NaN;

  const isZero = !Number.isNaN(parsedAmount) && parsedAmount === 0;
  const showLowElectricityWarning = isLowElectricityForActiveUnit({
    amount: parsedAmount,
    categoryName: category.name,
    categorySlug: category.slug,
    bookedNights,
  });

  const onSubmit = async (vals: MissingBillValues) => {
    setServerError(null);
    const ym = auditMonth.slice(0, 7);
    const payload: StoreLedgerBody = {
      unit_id: unitId,
      category_id: category.id,
      unit_amount: Math.round(Number(vals.amount) * 100) / 100,
      quantity: 1,
      audit_month: ym,
      transaction_date: `${ym}-28`,
      description: vals.description.trim() || null,
    };

    try {
      await onSave(payload);
    } catch (err: unknown) {
      const extracted = extractFinancialApiError(
        err,
        `Could not save ${category.name}.`
      );
      setServerError(extracted.message);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="mt-2 pt-2.5 border-t border-[var(--border-subtle)] space-y-2.5 text-xs"
    >
      {serverError && (
        <div className="p-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-wash)] text-[var(--danger-text)] flex items-start gap-1.5 text-[11px]">
          <AlertCircle className="size-3.5 shrink-0 mt-0.5" />
          <span>{serverError}</span>
        </div>
      )}

      {showLowElectricityWarning && (
        <div className="p-2 rounded-lg border border-[var(--warn-border)] bg-[var(--warn-wash)] text-[var(--warn-text)] flex items-start gap-1.5 text-[11px]">
          <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
          <span>{ELECTRICITY_LOW_WARNING_TEXT}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-4">
          <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
            Amount (PHP)
          </label>
          <div className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-[var(--text-muted)] pointer-events-none">
              ₱
            </span>
            <input
              type="number"
              step="0.01"
              min={0}
              placeholder="0.00"
              autoFocus
              {...register('amount')}
              className="w-full h-8 pl-6 pr-2.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
            />
          </div>
          {errors.amount && (
            <p className="mt-1 text-[10.5px] text-[var(--danger-text)]">
              {errors.amount.message}
            </p>
          )}
        </div>

        <div className="sm:col-span-8">
          <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
            Note / Description
            {(isZero || showLowElectricityWarning) && (
              <span className="text-[var(--danger-text)] ml-0.5">*</span>
            )}
          </label>
          <input
            type="text"
            placeholder={
              isZero
                ? 'Required reason for ₱0.00'
                : 'e.g. Monthly billing reference'
            }
            {...register('description')}
            className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
          />
          {errors.description && (
            <p className="mt-1 text-[10.5px] text-[var(--danger-text)]">
              {errors.description.message}
            </p>
          )}
        </div>
      </div>

      {isZero && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10.5px] text-[var(--text-muted)]">
            Quick reason:
          </span>
          {ZERO_AMOUNT_QUICK_PICKS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() =>
                setValue('description', chip, { shouldValidate: true })
              }
              className="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] cursor-pointer transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="h-7 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="h-7 px-3 rounded-lg bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
        >
          <Save className="size-3" />
          <span>{isSubmitting ? 'Saving...' : 'Save'}</span>
        </button>
      </div>
    </form>
  );
};

// ---- Inline Statement Ledger Row Editor -----------------------------------

interface InlineLedgerRowEditorProps {
  row: LedgerRow;
  isPeriodLocked: boolean;
  canWrite: boolean;
  bookedNights: number;
  onSave: (id: number, payload: UpdateLedgerBody) => Promise<void>;
  onVoid: (id: number, reason?: string) => Promise<void>;
  onCancel?: () => void;
}

function buildRowSchema(options: {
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
        .min(1, 'Enter a qty.')
        .refine((v) => {
          const n = Number(v);
          return !Number.isNaN(n) && n >= 0.01 && n <= 9999.99;
        }, 'Qty must be 0.01–9999.99.'),
      transaction_date: z.string().min(1, 'Date is required.'),
      description: z.string(),
    })
    .superRefine((vals, ctx) => {
      const amt = Number(vals.unit_amount);
      const qty = Number(vals.quantity);
      const total = !Number.isNaN(amt) && !Number.isNaN(qty) ? amt * qty : amt;
      const desc = vals.description.trim();

      if (options.isDescriptionAlwaysRequired && !desc) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['description'],
          message: 'Description is required for this line.',
        });
        return;
      }

      if (!Number.isNaN(total) && total === 0 && !desc) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['description'],
          message: 'Add a short reason note for ₱0.00.',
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
          message: 'Add a short note confirming this low Electricity amount in PHP.',
        });
      }
    });
}

type InlineRowValues = z.infer<ReturnType<typeof buildRowSchema>>;

export const InlineLedgerRowEditor: React.FC<InlineLedgerRowEditorProps> = ({
  row,
  isPeriodLocked,
  canWrite,
  bookedNights,
  onSave,
  onVoid,
  onCancel,
}) => {
  const [serverError, setServerError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);
  const [isConfirmingVoid, setIsConfirmingVoid] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);

  const lockState = getLedgerRowEditLock(row, isPeriodLocked);
  const isReadOnly = !canWrite || lockState.readOnly;
  const readOnlyReason = !canWrite ? 'Read-only access' : lockState.reason;

  const allowNegative = Boolean(
    row.adjusts_audit_month || (row.origin === 'rule' && row.unit_amount < 0)
  );
  const isDescriptionAlwaysRequired = Boolean(
    row.category?.statement_line === 'misc' ||
      row.category?.statement_line === 'owner_other'
  );

  const schema = buildRowSchema({
    allowNegative,
    isDescriptionAlwaysRequired,
    categoryName: row.category?.name,
    categorySlug: row.category?.slug,
    bookedNights,
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<InlineRowValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      unit_amount: String(row.unit_amount),
      quantity: String(row.quantity),
      transaction_date: row.transaction_date,
      description: row.description ?? '',
    },
  });

  const watchedAmount = useWatch({ control, name: 'unit_amount' });
  const watchedQty = useWatch({ control, name: 'quantity' });
  const parsedAmt = Number(watchedAmount);
  const parsedQty = Number(watchedQty);
  const previewTotal =
    watchedAmount?.trim() !== '' &&
    !Number.isNaN(parsedAmt) &&
    !Number.isNaN(parsedQty)
      ? Math.round(Math.round(parsedAmt * 100) * parsedQty) / 100
      : row.amount;

  const showZeroQuickPicks = !isReadOnly && previewTotal === 0;
  const showLowElectricityWarning =
    !isReadOnly &&
    isLowElectricityForActiveUnit({
      amount: previewTotal,
      categoryName: row.category?.name,
      categorySlug: row.category?.slug,
      bookedNights,
    });

  const showQtyField = row.quantity !== 1 || row.origin === 'rule';

  const onSubmit = async (vals: InlineRowValues) => {
    setServerError(null);
    setSavedToast(false);
    const payload: UpdateLedgerBody = {
      unit_amount: Math.round(Number(vals.unit_amount) * 100) / 100,
      quantity: Number(vals.quantity),
      transaction_date: vals.transaction_date,
      description: vals.description.trim() || null,
    };

    try {
      await onSave(row.id, payload);
      reset(vals);
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 2200);
    } catch (err: unknown) {
      const extracted = extractFinancialApiError(
        err,
        'Failed to update transaction.'
      );
      setServerError(extracted.message);
    }
  };

  const handleConfirmVoid = async () => {
    setServerError(null);
    setIsVoiding(true);
    try {
      await onVoid(row.id, voidReason.trim() || undefined);
    } catch (err: unknown) {
      const extracted = extractFinancialApiError(
        err,
        'Failed to void transaction.'
      );
      setServerError(extracted.message);
    } finally {
      setIsVoiding(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 space-y-2.5 text-[11px]"
    >
      {/* Row metadata line */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium text-[var(--text-primary)]">
            {row.category?.name || `Category #${row.category_id}`}
          </span>
          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
            {formatEntryTypeLabel(row.type, row.treatment)}
          </span>
          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
            {formatSourceLabel(row)}
          </span>
          {row.channel && (
            <span className="text-[10.5px] text-[var(--text-muted)]">
              {FINANCIAL_LABELS.channel}: {formatChannelLabel(row.channel)}
            </span>
          )}
          {row.is_overridden && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--warn-wash)] border border-[var(--warn-border)] text-[var(--warn-text)]">
              edited
            </span>
          )}
        </div>

        <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
          {formatPHP(previewTotal)}
          {showQtyField && parsedQty !== 1 && (
            <span className="text-[10px] font-normal text-[var(--text-muted)] ml-1">
              ({formatPHP(parsedAmt)} × {parsedQty})
            </span>
          )}
        </span>
      </div>

      {/* Lock notice for read-only rows */}
      {isReadOnly && readOnlyReason && (
        <div className="flex items-center gap-1.5 text-[11px] text-[var(--warn-text)] bg-[var(--warn-wash)] border border-[var(--warn-border)] rounded-md px-2.5 py-1.5">
          <Lock className="size-3 shrink-0" />
          <span>{readOnlyReason}</span>
        </div>
      )}

      {serverError && (
        <div className="flex items-start gap-1.5 text-[11px] text-[var(--danger-text)] bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-md px-2.5 py-1.5">
          <AlertCircle className="size-3.5 shrink-0 mt-0.5" />
          <span>{serverError}</span>
        </div>
      )}

      {showLowElectricityWarning && (
        <div className="flex items-start gap-1.5 text-[11px] text-[var(--warn-text)] bg-[var(--warn-wash)] border border-[var(--warn-border)] rounded-md px-2.5 py-1.5">
          <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
          <span>{ELECTRICITY_LOW_WARNING_TEXT}</span>
        </div>
      )}

      {/* Form Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div className={showQtyField ? 'sm:col-span-3' : 'sm:col-span-4'}>
          <label className="block text-[10.5px] font-medium text-[var(--text-secondary)] mb-0.5">
            Amount
          </label>
          <div className="relative">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 font-mono text-[var(--text-muted)] pointer-events-none">
              ₱
            </span>
            <input
              type="number"
              step="0.01"
              disabled={isReadOnly}
              {...register('unit_amount')}
              className="w-full h-8 pl-5 pr-2 rounded-md bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] font-mono tabular-nums disabled:opacity-65 disabled:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
            />
          </div>
          {errors.unit_amount && (
            <p className="mt-0.5 text-[10px] text-[var(--danger-text)]">
              {errors.unit_amount.message}
            </p>
          )}
        </div>

        {showQtyField && (
          <div className="sm:col-span-2">
            <label className="block text-[10.5px] font-medium text-[var(--text-secondary)] mb-0.5">
              Qty
            </label>
            <input
              type="number"
              step="0.01"
              disabled={isReadOnly}
              {...register('quantity')}
              className="w-full h-8 px-2 rounded-md bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] font-mono tabular-nums disabled:opacity-65 disabled:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
            />
            {errors.quantity && (
              <p className="mt-0.5 text-[10px] text-[var(--danger-text)]">
                {errors.quantity.message}
              </p>
            )}
          </div>
        )}

        <div className={showQtyField ? 'sm:col-span-3' : 'sm:col-span-3'}>
          <label className="block text-[10.5px] font-medium text-[var(--text-secondary)] mb-0.5">
            Transaction Date
          </label>
          <input
            type="date"
            disabled={isReadOnly}
            {...register('transaction_date')}
            className="w-full h-8 px-2 rounded-md bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] tabular-nums disabled:opacity-65 disabled:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
          />
          {errors.transaction_date && (
            <p className="mt-0.5 text-[10px] text-[var(--danger-text)]">
              {errors.transaction_date.message}
            </p>
          )}
        </div>

        <div className={showQtyField ? 'sm:col-span-4' : 'sm:col-span-5'}>
          <label className="block text-[10.5px] font-medium text-[var(--text-secondary)] mb-0.5">
            Description
            {(isDescriptionAlwaysRequired ||
              showZeroQuickPicks ||
              showLowElectricityWarning) && (
              <span className="text-[var(--danger-text)] ml-0.5">*</span>
            )}
          </label>
          <input
            type="text"
            disabled={isReadOnly}
            {...register('description')}
            placeholder="Optional note"
            className="w-full h-8 px-2 rounded-md bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:opacity-65 disabled:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
          />
          {errors.description && (
            <p className="mt-0.5 text-[10px] text-[var(--danger-text)]">
              {errors.description.message}
            </p>
          )}
        </div>
      </div>

      {showZeroQuickPicks && (
        <div className="flex flex-wrap items-center gap-1.5">
          {ZERO_AMOUNT_QUICK_PICKS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() =>
                setValue('description', chip, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              className="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {/* Inline two-step Void confirmation */}
      {!isReadOnly && isConfirmingVoid && (
        <div className="p-2.5 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-wash)]/70 space-y-2">
          <p className="font-medium text-[var(--danger-text)]">
            Void this entry? This cannot be undone.
          </p>
          <input
            type="text"
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="Optional reason..."
            className="w-full h-7 px-2 rounded-md bg-[var(--bg-surface)] border border-[var(--danger-border)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setIsConfirmingVoid(false);
                setVoidReason('');
              }}
              disabled={isVoiding}
              className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Keep
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmVoid()}
              disabled={isVoiding}
              className="h-7 px-2.5 rounded-md bg-[var(--danger-text)] text-white font-medium hover:opacity-90 cursor-pointer disabled:opacity-60"
            >
              {isVoiding ? 'Voiding...' : 'Confirm Void'}
            </button>
          </div>
        </div>
      )}

      {/* Action Bar */}
      {!isReadOnly && (
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setIsConfirmingVoid((prev) => !prev)}
            disabled={isSubmitting || isVoiding}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[var(--danger-text)] hover:bg-[var(--danger-wash)] cursor-pointer disabled:opacity-50"
          >
            <Ban className="size-3" />
            <span>Void</span>
          </button>

          <div className="flex items-center gap-1.5">
            {savedToast && (
              <span className="text-[10.5px] font-medium text-[var(--sage-text)]">
                Saved
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                reset();
                setServerError(null);
                setIsConfirmingVoid(false);
                onCancel?.();
              }}
              disabled={isSubmitting || isVoiding}
              className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isVoiding || (!isDirty && !savedToast)}
              className="h-7 px-3 rounded-md bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Save className="size-3" />
              <span>{isSubmitting ? 'Saving...' : 'Save'}</span>
            </button>
          </div>
        </div>
      )}
    </form>
  );
};
