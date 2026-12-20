import React, { useState } from 'react';
import {
  X,
  Tag,
  Save,
  Plus,
  AlertCircle,
  Lock,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { extractApiError } from '@/features/properties/rate-utils';
import type {
  TransactionCategory,
  StoreCategoryBody,
  UpdateCategoryBody,
  CategoryType,
  CategoryTreatment,
} from '../types';

interface CategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingCategory: TransactionCategory | null;
  onSubmit: (
    payload: StoreCategoryBody | UpdateCategoryBody,
    categoryId?: number
  ) => Promise<void>;
}

export const CategoryFormModal: React.FC<CategoryFormModalProps> = ({
  isOpen,
  onClose,
  editingCategory,
  onSubmit,
}) => {
  const isEditing = Boolean(editingCategory);
  const isLocked = Boolean(editingCategory?.is_system_locked);

  const [name, setName] = useState(editingCategory?.name ?? '');
  const [slug, setSlug] = useState(editingCategory?.slug ?? '');
  const [type, setType] = useState<CategoryType>(editingCategory?.type ?? 'expense');
  const [treatment, setTreatment] = useState<CategoryTreatment>(
    editingCategory?.treatment ?? 'operating'
  );
  const [statementLine, setStatementLine] = useState(
    editingCategory?.statement_line ?? 'misc'
  );
  const [ownerAddback, setOwnerAddback] = useState<boolean>(
    editingCategory?.owner_addback ?? false
  );
  const [requiresMonthlyEntry, setRequiresMonthlyEntry] = useState<boolean>(
    editingCategory?.requires_monthly_entry ?? false
  );
  const [sortOrder, setSortOrder] = useState<number>(editingCategory?.sort_order ?? 100);
  const [isActive, setIsActive] = useState<boolean>(editingCategory?.is_active ?? true);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  if (!isOpen) return null;

  const canUseOwnerAddback = type === 'expense' && treatment === 'operating';

  const handleTypeChange = (nextType: CategoryType) => {
    if (isLocked) return;
    setType(nextType);
    if (nextType !== 'expense') {
      setOwnerAddback(false);
    }
  };

  const handleTreatmentChange = (nextTreatment: CategoryTreatment) => {
    if (isLocked) return;
    setTreatment(nextTreatment);
    if (nextTreatment !== 'operating') {
      setOwnerAddback(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Category name is required.');
      return;
    }

    const cleanedStatementLine = statementLine.trim().toLowerCase();
    if (!/^[a-z0-9_]+$/.test(cleanedStatementLine)) {
      setIsAdvancedOpen(true);
      setError('Statement line must contain only lowercase letters, numbers, and underscores.');
      setFieldErrors({
        statement_line: [
          'Statement line may only contain lowercase letters, numbers, and underscores.',
        ],
      });
      return;
    }

    const cleanedSlug = slug.trim().toLowerCase();
    if (!isEditing && cleanedSlug && !/^[a-z0-9_]+$/.test(cleanedSlug)) {
      setIsAdvancedOpen(true);
      setError('Slug must contain only lowercase letters, numbers, and underscores.');
      setFieldErrors({
        slug: ['Slug may only contain lowercase letters, numbers, and underscores.'],
      });
      return;
    }

    setError(null);
    setFieldErrors({});
    setIsSubmitting(true);

    try {
      if (isEditing && editingCategory) {
        const updatePayload: UpdateCategoryBody = {
          name: name.trim(),
          statement_line: cleanedStatementLine,
          requires_monthly_entry: requiresMonthlyEntry,
          sort_order: Number(sortOrder) || 0,
          ...(!isLocked
            ? {
                type,
                treatment,
                owner_addback: canUseOwnerAddback ? ownerAddback : false,
                is_active: isActive,
              }
            : {}),
        };
        await onSubmit(updatePayload, editingCategory.id);
      } else {
        const createPayload: StoreCategoryBody = {
          name: name.trim(),
          ...(cleanedSlug ? { slug: cleanedSlug } : {}),
          type,
          treatment,
          statement_line: cleanedStatementLine,
          owner_addback: canUseOwnerAddback ? ownerAddback : false,
          requires_monthly_entry: requiresMonthlyEntry,
          is_active: isActive,
          sort_order: Number(sortOrder) || 0,
        };
        await onSubmit(createPayload);
      }
      onClose();
    } catch (err: unknown) {
      const extracted = extractApiError(err, 'Failed to save transaction category.');
      setError(extracted.message);
      setFieldErrors(extracted.fieldErrors);
      if (
        extracted.fieldErrors.slug?.length ||
        extracted.fieldErrors.statement_line?.length ||
        extracted.fieldErrors.sort_order?.length
      ) {
        setIsAdvancedOpen(true);
      }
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
              <Tag className="size-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight truncate">
                {isEditing ? `Edit Category: ${editingCategory?.name}` : 'Add Transaction Category'}
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {isLocked
                  ? 'Built-in category · accounting behavior fields are locked.'
                  : 'Group ledger entries and financial rules onto statement lines.'}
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
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4.5 text-xs">
          {error && (
            <div className="p-3 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg flex items-start gap-2.5 text-xs text-[var(--danger-text)]">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isLocked && (
            <div className="p-3 bg-[var(--bg-subtle)] border border-[var(--border-strong)] rounded-lg flex items-start gap-2.5 text-[11px] text-[var(--text-secondary)]">
              <Lock className="size-3.5 text-[var(--brand)] shrink-0 mt-0.5" />
              <span>
                This is a built-in category. You can update its display name, monthly entry
                requirement, and system mapping, while type, owner payout treatment, add-back, and
                active status remain locked.
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
              Category Name <span className="text-[var(--danger-text)]">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Fiber Internet / Wi-Fi"
              className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
              required
            />
            {fieldErrors.name?.[0] && (
              <p className="mt-1 text-[11px] text-[var(--danger-text)]">{fieldErrors.name[0]}</p>
            )}
          </div>

          {/* Type & Treatment */}
          <div className="pt-3 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                <span>
                  Type <span className="text-[var(--danger-text)]">*</span>
                </span>
                {isLocked && <Lock className="size-3 text-[var(--text-muted)]" />}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['income', 'expense'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    disabled={isLocked}
                    onClick={() => handleTypeChange(option)}
                    className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors ${
                      type === option
                        ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] font-semibold'
                        : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    } ${isLocked ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    {option === 'income' ? 'Money In' : 'Money Out'}
                  </button>
                ))}
              </div>
              {fieldErrors.type?.[0] && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">{fieldErrors.type[0]}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                <span>Accounting Scope</span>
                {isLocked && <Lock className="size-3 text-[var(--text-muted)]" />}
              </label>
              <select
                value={treatment}
                disabled={isLocked}
                onChange={(e) => handleTreatmentChange(e.target.value as CategoryTreatment)}
                className={`w-full h-9 px-3 text-xs border rounded-lg focus:outline-none ${
                  isLocked
                    ? 'bg-[var(--bg-subtle)]/70 border-[var(--border-subtle)] text-[var(--text-secondary)] cursor-not-allowed'
                    : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer'
                }`}
              >
                <option value="operating">Operating (affects Net Profit)</option>
                <option value="owner_settlement">Owner Payout Only (remittance only)</option>
              </select>
              {fieldErrors.treatment?.[0] && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                  {fieldErrors.treatment[0]}
                </p>
              )}
            </div>
          </div>

          {/* Behavior & Status */}
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
            <label
              className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                !canUseOwnerAddback || isLocked
                  ? 'bg-[var(--bg-subtle)]/40 border-[var(--border-subtle)] opacity-70 cursor-not-allowed'
                  : 'bg-[var(--bg-subtle)]/60 border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={canUseOwnerAddback ? ownerAddback : false}
                disabled={!canUseOwnerAddback || isLocked}
                onChange={(e) => setOwnerAddback(e.target.checked)}
                className="mt-0.5 size-4 rounded border-[var(--border-strong)] accent-[var(--cta)]"
              />
              <div className="min-w-0">
                <span className="font-medium text-[var(--text-primary)] block">
                  Added back to owner payout
                </span>
                <span className="text-[11px] text-[var(--text-secondary)] block">
                  {canUseOwnerAddback
                    ? 'Added back to the unit owner remittance (e.g. prorated association dues).'
                    : 'Available only for operating expense categories.'}
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 hover:border-[var(--border-strong)] transition-colors cursor-pointer">
              <input
                type="checkbox"
                checked={requiresMonthlyEntry}
                onChange={(e) => setRequiresMonthlyEntry(e.target.checked)}
                className="mt-0.5 size-4 rounded border-[var(--border-strong)] accent-[var(--cta)]"
              />
              <div className="min-w-0">
                <span className="font-medium text-[var(--text-primary)] block">
                  Required monthly bill
                </span>
                <span className="text-[11px] text-[var(--text-secondary)] block">
                  Statement approval requires an entry for this category (a ₱0 entry counts).
                </span>
              </div>
            </label>

            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                <span>Status</span>
                {isLocked && <Lock className="size-3 text-[var(--text-muted)]" />}
              </label>
              <label
                className={`h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 flex items-center justify-between ${
                  isLocked ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <span className="text-xs text-[var(--text-primary)]">
                  {isActive ? 'Active' : 'Inactive'}
                </span>
                <input
                  type="checkbox"
                  checked={isActive}
                  disabled={isLocked}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="size-4 accent-[var(--cta)]"
                />
              </label>
            </div>
          </div>

          {/* Collapsible Advanced / System Mapping */}
          <div className="pt-3 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              aria-expanded={isAdvancedOpen}
              onClick={() => setIsAdvancedOpen((prev) => !prev)}
              className="w-full flex items-center justify-between py-1.5 text-left text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                {isAdvancedOpen ? (
                  <ChevronDown className="size-3.5 text-[var(--text-muted)]" />
                ) : (
                  <ChevronRight className="size-3.5 text-[var(--text-muted)]" />
                )}
                <span>Advanced / System Mapping</span>
              </span>
              <span className="text-[11px] font-normal text-[var(--text-muted)]">
                Slug, statement line &amp; sort order
              </span>
            </button>

            {isAdvancedOpen && (
              <div className="mt-3 p-3.5 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                    <span>Slug</span>
                    {isEditing ? (
                      <span className="text-[10px] text-[var(--text-muted)] flex items-center gap-1 uppercase tracking-wider">
                        <Lock className="size-3" />
                        Immutable
                      </span>
                    ) : (
                      <span className="text-[11px] text-[var(--text-muted)] font-normal">
                        Optional
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={slug}
                    disabled={isEditing}
                    onChange={(e) =>
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                    }
                    placeholder="Auto-generated if blank"
                    className={`w-full h-9 px-3 text-xs font-mono border rounded-lg focus:outline-none ${
                      isEditing
                        ? 'bg-[var(--bg-subtle)]/70 border-[var(--border-subtle)] text-[var(--text-secondary)] cursor-not-allowed'
                        : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] placeholder:font-sans focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]'
                    }`}
                  />
                  {fieldErrors.slug?.[0] ? (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                      {fieldErrors.slug[0]}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      {isEditing
                        ? 'Cannot be changed after creation.'
                        : 'Lowercase letters, numbers, and _'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Statement Line <span className="text-[var(--danger-text)]">*</span>
                  </label>
                  <input
                    type="text"
                    value={statementLine}
                    onChange={(e) =>
                      setStatementLine(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                    }
                    placeholder="e.g. utilities, misc"
                    className="w-full h-9 px-3 text-xs font-mono bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                    required
                  />
                  {fieldErrors.statement_line?.[0] ? (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                      {fieldErrors.statement_line[0]}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Groups categories on printed statements
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={sortOrder}
                    onChange={(e) =>
                      setSortOrder(Math.max(0, parseInt(e.target.value, 10) || 0))
                    }
                    className="w-full sm:w-44 h-9 px-3 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                  />
                  {fieldErrors.sort_order?.[0] && (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                      {fieldErrors.sort_order[0]}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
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
                <span>Save Category</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                <span>Create Category</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
