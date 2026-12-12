import React, { useState } from 'react';
import {
  Plus,
  RefreshCw,
  Edit2,
  Trash2,
  SlidersHorizontal,
  PowerOff,
  Power,
  X,
} from 'lucide-react';
import { FilterPopover } from '@/components/ui/filter-popover';
import { RowActionMenu } from '@/components/ui/row-action-menu';
import { StickyHeaderTable } from '@/components/ui/sticky-header-table';
import { TablePaginationFooter } from '@/components/ui/table-pagination-footer';
import type { Property } from '@/types/property.types';
import type { Unit } from '@/types/unit.types';
import type {
  FinancialRule,
  TransactionCategory,
  RuleScope,
  PaginatedMeta,
} from '../types';
import {
  RULE_SCOPE_LABELS,
  RULE_TYPE_LABELS,
  formatRuleValue,
} from '../types';

interface RulesPanelProps {
  rules: FinancialRule[];
  meta?: PaginatedMeta;
  isLoading: boolean;
  isFetching: boolean;
  categories: TransactionCategory[];
  properties: Property[];
  units: Unit[];
  scopeFilter: RuleScope | 'ALL';
  onScopeFilterChange: (scope: RuleScope | 'ALL') => void;
  categoryFilter: number | 'ALL';
  onCategoryFilterChange: (catId: number | 'ALL') => void;
  propertyFilter: number | 'ALL';
  onPropertyFilterChange: (propId: number | 'ALL') => void;
  unitFilter: number | 'ALL';
  onUnitFilterChange: (unitId: number | 'ALL') => void;
  statusFilter: 'ALL' | 'ACTIVE' | 'INACTIVE';
  onStatusFilterChange: (status: 'ALL' | 'ACTIVE' | 'INACTIVE') => void;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
  onRefresh: () => void;
  onOpenCreate: () => void;
  onOpenEdit: (rule: FinancialRule) => void;
  onToggleActive: (rule: FinancialRule) => Promise<void>;
  onDeleteRule: (rule: FinancialRule) => Promise<void>;
}

export const RulesPanel: React.FC<RulesPanelProps> = ({
  rules,
  meta,
  isLoading,
  isFetching,
  categories,
  properties,
  units,
  scopeFilter,
  onScopeFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  propertyFilter,
  onPropertyFilterChange,
  unitFilter,
  onUnitFilterChange,
  statusFilter,
  onStatusFilterChange,
  onPageChange,
  onPerPageChange,
  onRefresh,
  onOpenCreate,
  onOpenEdit,
  onToggleActive,
  onDeleteRule,
}) => {
  const [deletingRule, setDeletingRule] = useState<FinancialRule | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const activeFilterCount =
    (scopeFilter !== 'ALL' ? 1 : 0) +
    (categoryFilter !== 'ALL' ? 1 : 0) +
    (propertyFilter !== 'ALL' ? 1 : 0) +
    (unitFilter !== 'ALL' ? 1 : 0) +
    (statusFilter !== 'ALL' ? 1 : 0);

  const handleResetFilters = () => {
    onScopeFilterChange('ALL');
    onCategoryFilterChange('ALL');
    onPropertyFilterChange('ALL');
    onUnitFilterChange('ALL');
    onStatusFilterChange('ALL');
  };

  const handleConfirmDelete = async () => {
    if (!deletingRule) return;
    setIsDeleting(true);
    try {
      await onDeleteRule(deletingRule);
      setDeletingRule(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const getScopeTargetText = (rule: FinancialRule) => {
    if (rule.scope === 'global') return 'All properties & units';
    if (rule.scope === 'property') {
      return rule.property?.name || `Property #${rule.property_id}`;
    }
    const unitCode = rule.unit?.code;
    const unitName = rule.unit?.name || `Unit #${rule.unit_id}`;
    return unitCode ? `${unitCode} · ${unitName}` : unitName;
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 gap-4">
      {/* Toolbar */}
      <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'global', 'property', 'unit'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onScopeFilterChange(s)}
              className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                scopeFilter === s
                  ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] font-semibold'
                  : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              {s === 'ALL' ? 'All Scopes' : RULE_SCOPE_LABELS[s]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <FilterPopover activeCount={activeFilterCount} onReset={handleResetFilters}>
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                Category
              </label>
              <select
                value={categoryFilter === 'ALL' ? '' : categoryFilter}
                onChange={(e) =>
                  onCategoryFilterChange(e.target.value ? Number(e.target.value) : 'ALL')
                }
                className="w-full h-9 px-2.5 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                Property
              </label>
              <select
                value={propertyFilter === 'ALL' ? '' : propertyFilter}
                onChange={(e) =>
                  onPropertyFilterChange(e.target.value ? Number(e.target.value) : 'ALL')
                }
                className="w-full h-9 px-2.5 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
              >
                <option value="">All Properties</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code ? `[${p.code}] ` : ''}
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                Unit
              </label>
              <select
                value={unitFilter === 'ALL' ? '' : unitFilter}
                onChange={(e) =>
                  onUnitFilterChange(e.target.value ? Number(e.target.value) : 'ALL')
                }
                className="w-full h-9 px-2.5 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
              >
                <option value="">All Units</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.display_code ? `${u.display_code} · ` : ''}
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <span className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                Status
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onStatusFilterChange(st)}
                    className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      statusFilter === st
                        ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] font-semibold'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {st === 'ALL' ? 'All' : st === 'ACTIVE' ? 'Active' : 'Inactive'}
                  </button>
                ))}
              </div>
            </div>
          </FilterPopover>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching}
            className="h-10 px-3 border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
            title="Refresh rules"
          >
            <RefreshCw
              className={`size-3.5 ${
                isFetching ? 'animate-spin text-[var(--sage-text)]' : 'text-[var(--text-secondary)]'
              }`}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={onOpenCreate}
            className="h-10 px-4 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs sm:text-sm font-medium rounded-lg flex items-center gap-2 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="size-4" />
            <span>Add Rule</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <StickyHeaderTable
        tableKey="rules-table"
        wrapperClassName="flex-1 min-h-[340px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col animate-table-enter"
        bodyContainerClassName="min-h-[220px]"
        tableClassName="min-w-[840px]"
        colgroup={
          <colgroup>
            <col />
            <col style={{ width: '215px' }} />
            <col style={{ width: '135px' }} />
            <col style={{ width: '175px' }} />
            <col style={{ width: '165px' }} />
            <col style={{ width: '100px' }} />
            <col style={{ width: '48px' }} />
          </colgroup>
        }
        header={
          <tr className="text-xs font-semibold">
            <th className="py-3 px-4 sm:px-5 whitespace-nowrap">Category</th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Scope &amp; Target</th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Method</th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Amount / Rate</th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Label</th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Status</th>
            <th className="py-3 px-3 sm:px-4" />
          </tr>
        }
        body={
          isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={i} className="animate-pulse">
                <td className="py-4 px-4 sm:px-5"><div className="w-36 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-32 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-24 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-28 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-24 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-16 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4 text-right"><div className="size-7 bg-[var(--bg-subtle)] rounded-lg ml-auto" /></td>
              </tr>
            ))
          ) : rules.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-16 px-6 text-center">
                <div className="size-11 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto mb-3">
                  <SlidersHorizontal className="size-5" />
                </div>
                <h4 className="text-sm font-medium text-[var(--text-primary)]">
                  No financial rules found
                </h4>
              </td>
            </tr>
          ) : (
            rules.map((rule) => {
              const cat =
                rule.category ?? categories.find((c) => c.id === rule.category_id);

              return (
                <tr
                  key={rule.id}
                  onClick={() => onOpenEdit(rule)}
                  className={`cursor-pointer hover:bg-[var(--bg-hover)]/60 transition-colors ${
                    !rule.is_active ? 'text-[var(--text-muted)] bg-[var(--bg-subtle)]/35' : ''
                  }`}
                >
                  <td className="py-3.5 px-4 sm:px-5">
                    <span className="font-medium text-[var(--text-primary)] block truncate">
                      {cat?.name || `Category #${rule.category_id}`}
                    </span>
                    {cat && (
                      <span className="text-[11px] text-[var(--text-muted)] block truncate">
                        {cat.type === 'income' ? 'Income' : 'Expense'} ·{' '}
                        {cat.treatment === 'owner_settlement' ? 'Owner Settlement' : 'Operating'}
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4">
                    <span className="font-medium text-[var(--text-primary)] block">
                      {RULE_SCOPE_LABELS[rule.scope]}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] block truncate">
                      {getScopeTargetText(rule)}
                    </span>
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap text-[var(--text-secondary)]">
                    {RULE_TYPE_LABELS[rule.rule_type]}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap tabular-nums font-medium text-[var(--text-primary)]">
                    {formatRuleValue(rule)}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 truncate text-[var(--text-secondary)]">
                    {rule.label || '—'}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap">
                    {rule.is_active ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--sage-text)]">
                        <span className="size-1.5 rounded-full bg-[var(--sage-text)]" />
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--warn-text)] font-medium">
                        <span className="size-1.5 rounded-full bg-[var(--warn-text)]" />
                        {rule.scope === 'unit' ? 'Suppressed' : 'Inactive'}
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 text-right whitespace-nowrap">
                    <RowActionMenu
                      label={`Actions for rule #${rule.id}`}
                      items={[
                        {
                          label: 'Edit Rule',
                          icon: <Edit2 className="size-3.5" />,
                          onClick: () => onOpenEdit(rule),
                        },
                        {
                          label: rule.is_active ? 'Deactivate' : 'Activate',
                          icon: rule.is_active ? (
                            <PowerOff className="size-3.5" />
                          ) : (
                            <Power className="size-3.5" />
                          ),
                          tone: rule.is_active ? 'warn' : 'default',
                          onClick: () => void onToggleActive(rule),
                        },
                        {
                          label: 'Delete Rule',
                          icon: <Trash2 className="size-3.5" />,
                          tone: 'danger',
                          onClick: () => setDeletingRule(rule),
                        },
                      ]}
                    />
                  </td>
                </tr>
              );
            })
          )
        }
        footer={
          meta ? (
            <TablePaginationFooter
              from={meta.from}
              to={meta.to}
              total={meta.total}
              currentPage={meta.current_page}
              lastPage={meta.last_page}
              perPage={meta.per_page}
              perPageOptions={[15, 25, 50, 100]}
              onPageChange={onPageChange}
              onPerPageChange={onPerPageChange}
            />
          ) : undefined
        }
      />

      {/* Delete Rule Confirm */}
      {deletingRule && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setDeletingRule(null)}
        >
          <div
            className="w-full max-w-md bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                Delete Financial Rule
              </h3>
              <button
                type="button"
                onClick={() => setDeletingRule(null)}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="p-6 text-xs text-[var(--text-secondary)] leading-relaxed">
              Delete this{' '}
              <strong className="text-[var(--text-primary)]">
                {RULE_SCOPE_LABELS[deletingRule.scope]}
              </strong>{' '}
              rule for{' '}
              <strong className="text-[var(--text-primary)]">
                {deletingRule.category?.name || `Category #${deletingRule.category_id}`}
              </strong>
              ? Lower-precedence property or global rules will take effect on future postings if
              present.
            </div>
            <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingRule(null)}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--danger)] hover:bg-[var(--danger-hover)] rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="size-3.5" />
                <span>{isDeleting ? 'Deleting...' : 'Delete Rule'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
