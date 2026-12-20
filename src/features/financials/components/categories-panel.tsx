import React, { useMemo, useState } from 'react';
import {
  Search,
  X,
  Plus,
  RefreshCw,
  Edit2,
  Trash2,
  Lock,
  Tag,
  PowerOff,
  Power,
} from 'lucide-react';
import { FilterPopover } from '@/components/ui/filter-popover';
import { RowActionMenu } from '@/components/ui/row-action-menu';
import { StickyHeaderTable } from '@/components/ui/sticky-header-table';
import { CategoryFormModal } from './category-form-modal';
import { DeleteCategoryModal } from './delete-category-modal';
import type {
  TransactionCategory,
  CategoryType,
  CategoryTreatment,
  StoreCategoryBody,
  UpdateCategoryBody,
} from '../types';

interface CategoriesPanelProps {
  categories: TransactionCategory[];
  isLoading: boolean;
  isFetching: boolean;
  typeFilter: CategoryType | 'ALL';
  onTypeFilterChange: (val: CategoryType | 'ALL') => void;
  treatmentFilter: CategoryTreatment | 'ALL';
  onTreatmentFilterChange: (val: CategoryTreatment | 'ALL') => void;
  statusFilter: 'ALL' | 'ACTIVE' | 'INACTIVE';
  onStatusFilterChange: (val: 'ALL' | 'ACTIVE' | 'INACTIVE') => void;
  onRefresh: () => void;
  onCreateCategory: (payload: StoreCategoryBody) => Promise<void>;
  onUpdateCategory: (id: number, payload: UpdateCategoryBody) => Promise<void>;
  onDeleteCategory: (id: number) => Promise<void>;
}

export const CategoriesPanel: React.FC<CategoriesPanelProps> = ({
  categories,
  isLoading,
  isFetching,
  typeFilter,
  onTypeFilterChange,
  treatmentFilter,
  onTreatmentFilterChange,
  statusFilter,
  onStatusFilterChange,
  onRefresh,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<TransactionCategory | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<TransactionCategory | null>(null);

  const filteredCategories = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return categories
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.slug.toLowerCase().includes(q) ||
          c.statement_line.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  }, [categories, searchTerm]);

  const activeFilterCount =
    (typeFilter !== 'ALL' ? 1 : 0) +
    (treatmentFilter !== 'ALL' ? 1 : 0) +
    (statusFilter !== 'ALL' ? 1 : 0);

  const handleResetFilters = () => {
    onTypeFilterChange('ALL');
    onTreatmentFilterChange('ALL');
    onStatusFilterChange('ALL');
  };

  const handleFormSubmit = async (
    payload: StoreCategoryBody | UpdateCategoryBody,
    categoryId?: number
  ) => {
    if (categoryId) {
      await onUpdateCategory(categoryId, payload as UpdateCategoryBody);
    } else {
      await onCreateCategory(payload as StoreCategoryBody);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 gap-4">
      {/* Toolbar */}
      <div className="shrink-0 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[var(--text-muted)] pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search categories..."
            className="w-full h-10 pl-10 pr-9 text-xs sm:text-sm bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-md hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 self-end md:self-auto">
          <span className="hidden lg:inline text-xs text-[var(--text-secondary)] tabular-nums mr-1">
            <strong className="text-[var(--text-primary)] font-semibold">
              {filteredCategories.length}
            </strong>{' '}
            categories
          </span>

          <FilterPopover activeCount={activeFilterCount} onReset={handleResetFilters}>
            <div>
              <span className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                Type
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['ALL', 'income', 'expense'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onTypeFilterChange(t)}
                    className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      typeFilter === t
                        ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] font-semibold'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {t === 'ALL' ? 'All' : t === 'income' ? 'Money In' : 'Money Out'}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <span className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                Accounting Scope
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {(['ALL', 'operating', 'owner_settlement'] as const).map((tr) => (
                  <button
                    key={tr}
                    type="button"
                    onClick={() => onTreatmentFilterChange(tr)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer text-left ${
                      treatmentFilter === tr
                        ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] font-semibold'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {tr === 'ALL'
                      ? 'All Scopes'
                      : tr === 'operating'
                      ? 'Operating (Affects Net Profit)'
                      : 'Owner Payout Only'}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <span className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                Status
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onStatusFilterChange(s)}
                    className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      statusFilter === s
                        ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] font-semibold'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {s === 'ALL' ? 'All' : s === 'ACTIVE' ? 'Active' : 'Inactive'}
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
            title="Refresh categories"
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
            onClick={() => {
              setEditingCategory(null);
              setIsFormOpen(true);
            }}
            className="h-10 px-4 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs sm:text-sm font-medium rounded-lg flex items-center gap-2 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="size-4" />
            <span>Add Category</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <StickyHeaderTable
        tableKey="categories-table"
        wrapperClassName="flex-1 min-h-[340px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col animate-table-enter"
        bodyContainerClassName="min-h-[220px]"
        tableClassName="min-w-[680px]"
        colgroup={
          <colgroup>
            <col />
            <col style={{ width: '130px' }} />
            <col style={{ width: '340px' }} />
            <col style={{ width: '105px' }} />
            <col style={{ width: '48px' }} />
          </colgroup>
        }
        header={
          <tr className="text-xs font-semibold">
            <th className="py-3 px-4 sm:px-5 whitespace-nowrap">Category Name</th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Type</th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Behavior</th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Status</th>
            <th className="py-3 px-3 sm:px-4" />
          </tr>
        }
        body={
          isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={i} className="animate-pulse">
                <td className="py-4 px-4 sm:px-5"><div className="w-44 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-20 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-48 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-14 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4 text-right"><div className="size-7 bg-[var(--bg-subtle)] rounded-lg ml-auto" /></td>
              </tr>
            ))
          ) : filteredCategories.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-16 px-6 text-center">
                <div className="size-11 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto mb-3">
                  <Tag className="size-5" />
                </div>
                <h4 className="text-sm font-medium text-[var(--text-primary)]">
                  No transaction categories found
                </h4>
              </td>
            </tr>
          ) : (
            filteredCategories.map((cat) => {
              const behaviorTags: string[] = [];
              if (cat.is_system_locked) behaviorTags.push('Built-in / Locked');
              if (cat.requires_monthly_entry) behaviorTags.push('Required monthly bill');
              if (cat.owner_addback) behaviorTags.push('Added back to owner payout');
              if (cat.treatment === 'owner_settlement') behaviorTags.push('Owner payout only');

              return (
                <tr
                  key={cat.id}
                  onClick={() => {
                    setEditingCategory(cat);
                    setIsFormOpen(true);
                  }}
                  className={`cursor-pointer hover:bg-[var(--bg-hover)]/60 transition-colors ${
                    !cat.is_active ? 'text-[var(--text-muted)] bg-[var(--bg-subtle)]/35' : ''
                  }`}
                >
                  <td className="py-3.5 px-4 sm:px-5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-medium text-[var(--text-primary)] truncate">
                        {cat.name}
                      </span>
                      {cat.is_system_locked && (
                        <span title="Built-in / Locked category">
                          <Lock className="size-3 text-[var(--text-muted)] shrink-0" />
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap">
                    <span
                      className={`font-medium ${
                        cat.type === 'income'
                          ? 'text-[var(--sage-text)]'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {cat.type === 'income' ? 'Money In' : 'Money Out'}
                    </span>
                  </td>

                  <td className="py-3.5 px-3 sm:px-4">
                    {behaviorTags.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {behaviorTags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)] whitespace-nowrap"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">Standard</span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap">
                    {cat.is_active ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--sage-text)]">
                        <span className="size-1.5 rounded-full bg-[var(--sage-text)]" />
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                        <span className="size-1.5 rounded-full bg-[var(--border-strong)]" />
                        Inactive
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 text-right whitespace-nowrap">
                    <RowActionMenu
                      label={`Actions for ${cat.name}`}
                      items={[
                        {
                          label: 'Edit Category',
                          icon: <Edit2 className="size-3.5" />,
                          onClick: () => {
                            setEditingCategory(cat);
                            setIsFormOpen(true);
                          },
                        },
                        ...(!cat.is_system_locked
                          ? [
                              {
                                label: cat.is_active ? 'Deactivate' : 'Activate',
                                icon: cat.is_active ? (
                                  <PowerOff className="size-3.5" />
                                ) : (
                                  <Power className="size-3.5" />
                                ),
                                tone: (cat.is_active ? 'warn' : 'default') as 'warn' | 'default',
                                onClick: () =>
                                  void onUpdateCategory(cat.id, { is_active: !cat.is_active }),
                              },
                            ]
                          : []),
                        {
                          label: 'Delete Category',
                          icon: <Trash2 className="size-3.5" />,
                          tone: 'danger',
                          disabled: cat.is_system_locked,
                          disabledTitle: 'System-locked categories cannot be deleted',
                          onClick: () => setDeletingCategory(cat),
                        },
                      ]}
                    />
                  </td>
                </tr>
              );
            })
          )
        }
      />

      {isFormOpen && (
        <CategoryFormModal
          key={editingCategory ? `cat-edit-${editingCategory.id}` : 'cat-create'}
          isOpen={isFormOpen}
          onClose={() => {
            setIsFormOpen(false);
            setEditingCategory(null);
          }}
          editingCategory={editingCategory}
          onSubmit={handleFormSubmit}
        />
      )}

      <DeleteCategoryModal
        category={deletingCategory}
        onClose={() => setDeletingCategory(null)}
        onConfirmDelete={onDeleteCategory}
        onDeactivateInstead={async (cat) => {
          await onUpdateCategory(cat.id, { is_active: false });
        }}
      />
    </div>
  );
};
