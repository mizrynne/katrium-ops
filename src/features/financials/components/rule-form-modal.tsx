import React, { useMemo, useState } from 'react';
import {
  X,
  SlidersHorizontal,
  Save,
  Plus,
  AlertCircle,
  Lock,
  Info,
} from 'lucide-react';
import { extractApiError } from '@/features/properties/rate-utils';
import type { Property } from '@/types/property.types';
import type { Unit } from '@/types/unit.types';
import type {
  FinancialRule,
  TransactionCategory,
  RuleScope,
  RuleType,
  StoreRuleBody,
  UpdateRuleBody,
} from '../types';
import {
  RULE_SCOPE_LABELS,
  RULE_TYPE_LABELS,
  getAllowedRuleTypes,
} from '../types';

export interface RuleFormPreset {
  category_id?: number;
  scope?: RuleScope;
  property_id?: number;
  unit_id?: number;
  rule_type?: RuleType;
  amount?: number | null;
  percent?: number | null;
  monthly_cap?: number | null;
  label?: string | null;
  is_active?: boolean;
}

interface RuleFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingRule: FinancialRule | null;
  preset?: RuleFormPreset | null;
  categories: TransactionCategory[];
  properties: Property[];
  units: Unit[];
  onSubmit: (
    payload: StoreRuleBody | UpdateRuleBody,
    ruleId?: number
  ) => Promise<void>;
}

export const RuleFormModal: React.FC<RuleFormModalProps> = ({
  isOpen,
  onClose,
  editingRule,
  preset,
  categories,
  properties,
  units,
  onSubmit,
}) => {
  const isEditing = Boolean(editingRule);

  const activeCategories = useMemo(
    () =>
      [...categories].sort(
        (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)
      ),
    [categories]
  );

  const initialCategoryId =
    editingRule?.category_id ??
    preset?.category_id ??
    activeCategories.find((c) => c.is_active)?.id ??
    activeCategories[0]?.id ??
    0;

  const initialCategory = activeCategories.find((c) => c.id === initialCategoryId);
  const initialAllowedTypes = getAllowedRuleTypes(initialCategory);
  const initialRuleType: RuleType =
    editingRule?.rule_type ??
    (preset?.rule_type && initialAllowedTypes.includes(preset.rule_type)
      ? preset.rule_type
      : initialAllowedTypes[0]);

  const [categoryId, setCategoryId] = useState<number>(initialCategoryId);
  const [scope, setScope] = useState<RuleScope>(
    editingRule?.scope ?? preset?.scope ?? 'global'
  );
  const [propertyId, setPropertyId] = useState<number>(
    editingRule?.property_id ?? preset?.property_id ?? (properties[0]?.id ?? 0)
  );
  const [unitId, setUnitId] = useState<number>(
    editingRule?.unit_id ?? preset?.unit_id ?? (units[0]?.id ?? 0)
  );
  const [ruleType, setRuleType] = useState<RuleType>(initialRuleType);
  const [amount, setAmount] = useState<string>(
    editingRule
      ? editingRule.amount !== null && editingRule.amount !== undefined
        ? String(editingRule.amount)
        : ''
      : preset?.amount !== null && preset?.amount !== undefined
      ? String(preset.amount)
      : ''
  );
  const [percent, setPercent] = useState<string>(
    editingRule
      ? editingRule.percent !== null && editingRule.percent !== undefined
        ? String(editingRule.percent)
        : ''
      : preset?.percent !== null && preset?.percent !== undefined
      ? String(preset.percent)
      : ''
  );
  const [monthlyCap, setMonthlyCap] = useState<string>(
    editingRule
      ? editingRule.monthly_cap !== null && editingRule.monthly_cap !== undefined
        ? String(editingRule.monthly_cap)
        : ''
      : preset?.monthly_cap !== null && preset?.monthly_cap !== undefined
      ? String(preset.monthly_cap)
      : ''
  );
  const [label, setLabel] = useState<string>(
    editingRule?.label ?? preset?.label ?? ''
  );
  const [isActive, setIsActive] = useState<boolean>(
    editingRule ? editingRule.is_active : preset?.is_active ?? true
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  if (!isOpen) return null;

  const selectedCategory =
    editingRule?.category ?? activeCategories.find((c) => c.id === categoryId);
  const allowedRuleTypes = getAllowedRuleTypes(selectedCategory);
  const isPercentRule = ruleType === 'percent_of_revenue';
  const isPerNightRule = ruleType === 'flat_per_night';

  const handleCategoryChange = (nextCategoryId: number) => {
    setCategoryId(nextCategoryId);
    const nextCat = activeCategories.find((c) => c.id === nextCategoryId);
    const nextAllowed = getAllowedRuleTypes(nextCat);
    if (!nextAllowed.includes(ruleType)) {
      setRuleType(nextAllowed[0]);
      if (nextAllowed[0] === 'percent_of_revenue') {
        setAmount('');
        setMonthlyCap('');
      } else {
        setPercent('');
        if (nextAllowed[0] !== 'flat_per_night') setMonthlyCap('');
      }
    }
  };

  const handleRuleTypeChange = (nextType: RuleType) => {
    setRuleType(nextType);
    if (nextType === 'percent_of_revenue') {
      setAmount('');
      setMonthlyCap('');
    } else {
      setPercent('');
      if (nextType !== 'flat_per_night') {
        setMonthlyCap('');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    if (isPercentRule) {
      const parsedPct = Number(percent);
      if (percent.trim() === '' || Number.isNaN(parsedPct) || parsedPct < 0 || parsedPct > 100) {
        setError('Percent must be between 0 and 100.');
        setFieldErrors({ percent: ['Enter a valid percentage between 0 and 100.'] });
        return;
      }
    } else {
      const parsedAmt = Number(amount);
      if (amount.trim() === '' || Number.isNaN(parsedAmt) || parsedAmt < 0) {
        setError('Amount is required and must be 0 or greater.');
        setFieldErrors({ amount: ['Enter a valid non-negative amount.'] });
        return;
      }
    }

    if (isPerNightRule && monthlyCap.trim() !== '') {
      const parsedCap = Number(monthlyCap);
      if (Number.isNaN(parsedCap) || parsedCap < 0) {
        setError('Monthly cap must be 0 or greater.');
        setFieldErrors({ monthly_cap: ['Enter a valid non-negative monthly cap.'] });
        return;
      }
    }

    if (!isEditing) {
      if (!categoryId) {
        setError('Please select a transaction category.');
        return;
      }
      if (scope === 'property' && !propertyId) {
        setError('Please select a property for property-level rules.');
        return;
      }
      if (scope === 'unit' && !unitId) {
        setError('Please select a unit for unit-level rules.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (isEditing && editingRule) {
        const updatePayload: UpdateRuleBody = {
          ...(isPercentRule
            ? { percent: Number(percent) }
            : { amount: Number(amount) }),
          ...(isPerNightRule
            ? { monthly_cap: monthlyCap.trim() !== '' ? Number(monthlyCap) : null }
            : {}),
          label: label.trim() !== '' ? label.trim() : null,
          is_active: isActive,
        };
        await onSubmit(updatePayload, editingRule.id);
      } else {
        const storePayload: StoreRuleBody = {
          category_id: Number(categoryId),
          scope,
          ...(scope === 'property' ? { property_id: Number(propertyId) } : {}),
          ...(scope === 'unit' ? { unit_id: Number(unitId) } : {}),
          rule_type: ruleType,
          ...(isPercentRule
            ? { percent: Number(percent) }
            : { amount: Number(amount) }),
          ...(isPerNightRule
            ? { monthly_cap: monthlyCap.trim() !== '' ? Number(monthlyCap) : null }
            : {}),
          label: label.trim() !== '' ? label.trim() : null,
          is_active: isActive,
        };
        await onSubmit(storePayload);
      }
      onClose();
    } catch (err: unknown) {
      const extracted = extractApiError(err, 'Failed to save financial rule.');
      setError(extracted.message);
      setFieldErrors(extracted.fieldErrors);
    } finally {
      setIsSubmitting(false);
    }
  };

  const scopeTargetSummary = editingRule
    ? editingRule.scope === 'global'
      ? 'All properties & units'
      : editingRule.scope === 'property'
      ? editingRule.property?.name || `Property #${editingRule.property_id}`
      : editingRule.unit?.name || `Unit #${editingRule.unit_id}`
    : '';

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
              <SlidersHorizontal className="size-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight truncate">
                {isEditing ? 'Edit Financial Rule' : 'Add Financial Rule'}
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Unit overrides beat property rules, which beat global defaults.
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
          {/* Mandatory notice */}
          <div className="p-3 bg-[var(--sage-wash)] border border-[var(--sage-border)] rounded-lg flex items-start gap-2.5 text-[11.5px] text-[var(--sage-text)]">
            <Info className="size-4 shrink-0 mt-0.5" />
            <span className="font-medium">
              Rule changes only affect future postings. Existing ledger entries remain unchanged.
            </span>
          </div>

          {error && (
            <div className="p-3 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg flex items-start gap-2.5 text-xs text-[var(--danger-text)]">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isEditing && editingRule ? (
            <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span className="flex items-center gap-1 font-medium uppercase tracking-wider">
                  <Lock className="size-3" />
                  Immutable Rule Configuration
                </span>
                <span>Delete &amp; recreate to change</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div>
                  <span className="text-[11px] text-[var(--text-muted)] block">Category</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {editingRule.category?.name || `Category #${editingRule.category_id}`}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--text-muted)] block">Scope</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {RULE_SCOPE_LABELS[editingRule.scope]} · {scopeTargetSummary}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--text-muted)] block">Rule Type</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {RULE_TYPE_LABELS[editingRule.rule_type]}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Category Selection */}
              <div>
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                  Transaction Category <span className="text-[var(--danger-text)]">*</span>
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => handleCategoryChange(Number(e.target.value))}
                  className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
                  required
                >
                  {activeCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({cat.type === 'income' ? 'Income' : 'Expense'} ·{' '}
                      {cat.treatment === 'owner_settlement' ? 'Owner Settlement' : 'Operating'})
                      {!cat.is_active ? ' [Inactive]' : ''}
                    </option>
                  ))}
                </select>
                {fieldErrors.category_id?.[0] ? (
                  <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                    {fieldErrors.category_id[0]}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    One rule per category per scope level.
                  </p>
                )}
              </div>

              {/* Scope & Target */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Rule Scope <span className="text-[var(--danger-text)]">*</span>
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['global', 'property', 'unit'] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setScope(option)}
                        className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          scope === option
                            ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] font-semibold'
                            : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {RULE_SCOPE_LABELS[option]}
                      </button>
                    ))}
                  </div>
                  {fieldErrors.scope?.[0] && (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                      {fieldErrors.scope[0]}
                    </p>
                  )}
                </div>

                {scope === 'property' && (
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                      Target Property <span className="text-[var(--danger-text)]">*</span>
                    </label>
                    <select
                      value={propertyId}
                      onChange={(e) => setPropertyId(Number(e.target.value))}
                      className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
                      required
                    >
                      {properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code ? `[${p.code}] ` : ''}
                          {p.name}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.property_id?.[0] && (
                      <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                        {fieldErrors.property_id[0]}
                      </p>
                    )}
                  </div>
                )}

                {scope === 'unit' && (
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                      Target Unit <span className="text-[var(--danger-text)]">*</span>
                    </label>
                    <select
                      value={unitId}
                      onChange={(e) => setUnitId(Number(e.target.value))}
                      className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
                      required
                    >
                      {units.map((u) => (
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
                )}
              </div>

              {/* Rule Type */}
              <div>
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                  Calculation Method <span className="text-[var(--danger-text)]">*</span>
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      'flat_per_booking',
                      'flat_per_night',
                      'flat_monthly',
                      'percent_of_revenue',
                    ] as const
                  ).map((rt) => {
                    const allowed = allowedRuleTypes.includes(rt);
                    return (
                      <button
                        key={rt}
                        type="button"
                        disabled={!allowed}
                        onClick={() => handleRuleTypeChange(rt)}
                        className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors text-left ${
                          ruleType === rt
                            ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] font-semibold'
                            : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                        } ${!allowed ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        {RULE_TYPE_LABELS[rt]}
                      </button>
                    );
                  })}
                </div>
                {selectedCategory?.treatment === 'owner_settlement' ? (
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    Owner settlement categories accept Flat Monthly rules only.
                  </p>
                ) : selectedCategory?.type === 'income' ? (
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    Percent of revenue is restricted to expense categories.
                  </p>
                ) : null}
                {fieldErrors.rule_type?.[0] && (
                  <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                    {fieldErrors.rule_type[0]}
                  </p>
                )}
              </div>
            </>
          )}

          {/* Value Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[var(--border-subtle)]">
            {isPercentRule ? (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                  Percentage of Revenue (%) <span className="text-[var(--danger-text)]">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={percent}
                    onChange={(e) => setPercent(e.target.value)}
                    placeholder="e.g. 15"
                    className="w-full h-10 pl-3 pr-9 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                    required
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-muted)] pointer-events-none">
                    %
                  </span>
                </div>
                {fieldErrors.percent?.[0] && (
                  <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                    {fieldErrors.percent[0]}
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className={isPerNightRule ? '' : 'sm:col-span-2'}>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Amount <span className="text-[var(--danger-text)]">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-muted)] pointer-events-none">
                      ₱
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full h-10 pl-8 pr-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                      required
                    />
                  </div>
                  {fieldErrors.amount?.[0] && (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                      {fieldErrors.amount[0]}
                    </p>
                  )}
                </div>

                {isPerNightRule && (
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                      <span>Monthly Cap</span>
                      <span className="text-[11px] text-[var(--text-muted)] font-normal">
                        Optional
                      </span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-muted)] pointer-events-none">
                        ₱
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={monthlyCap}
                        onChange={(e) => setMonthlyCap(e.target.value)}
                        placeholder="No cap"
                        className="w-full h-10 pl-8 pr-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                      />
                    </div>
                    {fieldErrors.monthly_cap?.[0] && (
                      <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                        {fieldErrors.monthly_cap[0]}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                <span>Statement Label</span>
                <span className="text-[11px] text-[var(--text-muted)] font-normal">Optional</span>
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder='Printed next to the line, e.g. "Globe" or "Standard OTA Fee"'
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
              />
              {fieldErrors.label?.[0] && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                  {fieldErrors.label[0]}
                </p>
              )}
            </div>
          </div>

          {/* Active / Suppression Toggle */}
          <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <span className="font-medium text-[var(--text-primary)] block">
                {isActive ? 'Rule Active' : 'Rule Inactive (Suppressed)'}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] block">
                {scope === 'unit' || editingRule?.scope === 'unit'
                  ? isActive
                    ? 'Applies to future postings for this unit.'
                    : 'No charge for this unit — overrides property and global rules.'
                  : isActive
                  ? 'Applies to future postings matching this scope.'
                  : 'Paused for this scope level.'}
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-[var(--border-strong)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[var(--bg-surface)] after:border-[var(--border-strong)] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--cta)]" />
            </label>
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
                <span>Save Rule</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                <span>Create Rule</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
