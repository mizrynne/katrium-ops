import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import {
  SlidersHorizontal,
  House,
  Tag,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  X,
  ArrowLeft,
} from 'lucide-react';
import { fetchProperties } from '@/features/properties/api';
import { listUnits } from '@/features/units/api';
import {
  listTransactionCategories,
  createTransactionCategory,
  updateTransactionCategory,
  deleteTransactionCategory,
  listFinancialRules,
  getResolvedFinancialRules,
  createFinancialRule,
  updateFinancialRule,
  deleteFinancialRule,
} from '@/features/financials/api';
import type {
  TransactionCategory,
  FinancialRule,
  CategoryType,
  CategoryTreatment,
  RuleScope,
  StoreCategoryBody,
  UpdateCategoryBody,
  StoreRuleBody,
  UpdateRuleBody,
} from '@/features/financials/types';
import { RulesPanel } from '@/features/financials/components/rules-panel';
import { UnitResolvedRulesPanel } from '@/features/financials/components/unit-resolved-rules-panel';
import { CategoriesPanel } from '@/features/financials/components/categories-panel';
import {
  RuleFormModal,
  type RuleFormPreset,
} from '@/features/financials/components/rule-form-modal';
import type { Property } from '@/types/property.types';
import type { Unit } from '@/types/unit.types';

type TabMode = 'rules' | 'unit-view' | 'categories';

export default function FinancialRules() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const activeTab: TabMode =
    rawTab === 'unit-view' ? 'unit-view' : rawTab === 'categories' ? 'categories' : 'rules';

  const handleSwitchTab = (tab: TabMode) => {
    if (tab === 'rules') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab }, { replace: true });
    }
  };

  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);

  const showNotification = (type: 'success' | 'error' | 'warning', message: string) => {
    setNotification({ type, message });
    window.setTimeout(() => {
      setNotification((curr) => (curr?.message === message ? null : curr));
    }, 5500);
  };

  // ---- Categories Filters --------------------------------------------------
  const [catTypeFilter, setCatTypeFilter] = useState<CategoryType | 'ALL'>('ALL');
  const [catTreatmentFilter, setCatTreatmentFilter] = useState<CategoryTreatment | 'ALL'>('ALL');
  const [catStatusFilter, setCatStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  // ---- Rules Filters & Pagination ------------------------------------------
  const [ruleScopeFilter, setRuleScopeFilter] = useState<RuleScope | 'ALL'>('ALL');
  const [ruleCategoryFilter, setRuleCategoryFilter] = useState<number | 'ALL'>('ALL');
  const [rulePropertyFilter, setRulePropertyFilter] = useState<number | 'ALL'>('ALL');
  const [ruleUnitFilter, setRuleUnitFilter] = useState<number | 'ALL'>('ALL');
  const [ruleStatusFilter, setRuleStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [rulePage, setRulePage] = useState(1);
  const [rulePerPage, setRulePerPage] = useState(15);

  // ---- Unit View State -----------------------------------------------------
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(null);

  // ---- Rule Form Modal State -----------------------------------------------
  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<FinancialRule | null>(null);
  const [rulePreset, setRulePreset] = useState<RuleFormPreset | null>(null);

  // ---- Queries -------------------------------------------------------------
  const { data: propertiesData } = useQuery({
    queryKey: ['properties', { per_page: 100 }],
    queryFn: () => fetchProperties({ per_page: 100 }),
  });

  const { data: unitsData } = useQuery({
    queryKey: ['units', { per_page: 100 }],
    queryFn: () => listUnits({ per_page: 100 }),
  });

  const properties: Property[] = propertiesData?.data ?? [];
  const units: Unit[] = useMemo(
    () => (unitsData?.data ?? []) as unknown as Unit[],
    [unitsData?.data]
  );

  // Derive effective unit ID so Unit View defaults to the first active unit without an effect
  const activeSelectedUnitId = useMemo(() => {
    if (selectedUnitId !== null) return selectedUnitId;
    if (units.length === 0) return null;
    return (units.find((u) => u.is_active) ?? units[0]).id;
  }, [selectedUnitId, units]);

  const selectedUnit = useMemo(
    () => units.find((u) => u.id === activeSelectedUnitId) ?? null,
    [units, activeSelectedUnitId]
  );

  // Unfiltered categories list (used by rule form & rule filters)
  const { data: allCategoriesData } = useQuery({
    queryKey: ['transaction-categories', 'all'],
    queryFn: () => listTransactionCategories(),
  });

  // Filtered categories list for the Categories tab
  const {
    data: filteredCategoriesData,
    isLoading: isCategoriesLoading,
    isFetching: isCategoriesFetching,
    error: categoriesError,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: [
      'transaction-categories',
      {
        type: catTypeFilter !== 'ALL' ? catTypeFilter : undefined,
        treatment: catTreatmentFilter !== 'ALL' ? catTreatmentFilter : undefined,
        is_active:
          catStatusFilter === 'ALL' ? undefined : catStatusFilter === 'ACTIVE',
      },
    ],
    queryFn: () =>
      listTransactionCategories({
        type: catTypeFilter !== 'ALL' ? catTypeFilter : undefined,
        treatment: catTreatmentFilter !== 'ALL' ? catTreatmentFilter : undefined,
        is_active:
          catStatusFilter === 'ALL' ? undefined : catStatusFilter === 'ACTIVE',
      }),
  });

  const {
    data: rulesData,
    isLoading: isRulesLoading,
    isFetching: isRulesFetching,
    error: rulesError,
    refetch: refetchRules,
  } = useQuery({
    queryKey: [
      'financial-rules',
      {
        page: rulePage,
        per_page: rulePerPage,
        scope: ruleScopeFilter !== 'ALL' ? ruleScopeFilter : undefined,
        category_id: ruleCategoryFilter !== 'ALL' ? ruleCategoryFilter : undefined,
        property_id: rulePropertyFilter !== 'ALL' ? rulePropertyFilter : undefined,
        unit_id: ruleUnitFilter !== 'ALL' ? ruleUnitFilter : undefined,
        is_active:
          ruleStatusFilter === 'ALL' ? undefined : ruleStatusFilter === 'ACTIVE',
      },
    ],
    queryFn: () =>
      listFinancialRules({
        page: rulePage,
        per_page: rulePerPage,
        scope: ruleScopeFilter !== 'ALL' ? ruleScopeFilter : undefined,
        category_id: ruleCategoryFilter !== 'ALL' ? ruleCategoryFilter : undefined,
        property_id: rulePropertyFilter !== 'ALL' ? rulePropertyFilter : undefined,
        unit_id: ruleUnitFilter !== 'ALL' ? ruleUnitFilter : undefined,
        is_active:
          ruleStatusFilter === 'ALL' ? undefined : ruleStatusFilter === 'ACTIVE',
      }),
    placeholderData: keepPreviousData,
  });

  const {
    data: resolvedData,
    isLoading: isResolvedLoading,
    isFetching: isResolvedFetching,
    error: resolvedError,
    refetch: refetchResolved,
  } = useQuery({
    queryKey: ['financial-rules-resolved', activeSelectedUnitId, selectedUnit?.property_id ?? null],
    queryFn: () => getResolvedFinancialRules(activeSelectedUnitId!, selectedUnit?.property_id),
    enabled: Boolean(activeSelectedUnitId),
  });

  const allCategories: TransactionCategory[] = allCategoriesData?.data ?? [];
  const displayedCategories: TransactionCategory[] = filteredCategoriesData?.data ?? [];
  const rulesList: FinancialRule[] = rulesData?.data ?? [];
  const resolvedRules: FinancialRule[] = resolvedData?.data ?? [];

  // Detect 403 Forbidden responses
  const forbiddenError = [categoriesError, rulesError, resolvedError].find(
    (err) => (err as { response?: { status?: number } } | null)?.response?.status === 403
  );

  // ---- Mutations -----------------------------------------------------------
  const invalidateFinancials = () => {
    queryClient.invalidateQueries({ queryKey: ['transaction-categories'] });
    queryClient.invalidateQueries({ queryKey: ['financial-rules'] });
    queryClient.invalidateQueries({ queryKey: ['financial-rules-resolved'] });
  };

  const createCategoryMutation = useMutation({
    mutationFn: (payload: StoreCategoryBody) => createTransactionCategory(payload),
    onSuccess: (res) => {
      invalidateFinancials();
      showNotification('success', `Category "${res.data.name}" created.`);
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateCategoryBody }) =>
      updateTransactionCategory(id, payload),
    onSuccess: (res) => {
      invalidateFinancials();
      showNotification('success', `Category "${res.data.name}" updated.`);
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      if (msg) showNotification('error', msg);
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: number) => deleteTransactionCategory(id),
    onSuccess: () => {
      invalidateFinancials();
      showNotification('success', 'Transaction category deleted.');
    },
  });

  const createRuleMutation = useMutation({
    mutationFn: (payload: StoreRuleBody) => createFinancialRule(payload),
    onSuccess: (res) => {
      invalidateFinancials();
      const catName =
        res.data.category?.name ||
        allCategories.find((c) => c.id === res.data.category_id)?.name ||
        'Rule';
      showNotification('success', `Financial rule for "${catName}" created.`);
    },
  });

  const updateRuleMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateRuleBody }) =>
      updateFinancialRule(id, payload),
    onSuccess: (res) => {
      invalidateFinancials();
      const catName =
        res.data.category?.name ||
        allCategories.find((c) => c.id === res.data.category_id)?.name ||
        'Rule';
      showNotification('success', `Financial rule for "${catName}" updated.`);
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      if (msg) showNotification('error', msg);
    },
  });

  const deleteRuleMutation = useMutation({
    mutationFn: (id: number) => deleteFinancialRule(id),
    onSuccess: () => {
      invalidateFinancials();
      showNotification('success', 'Financial rule removed.');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showNotification('error', msg || 'Failed to delete financial rule.');
    },
  });

  // ---- Handlers ------------------------------------------------------------
  const handleOpenCreateRule = (preset?: RuleFormPreset) => {
    setEditingRule(null);
    setRulePreset(preset ?? null);
    setIsRuleModalOpen(true);
  };

  const handleOpenEditRule = (rule: FinancialRule) => {
    setEditingRule(rule);
    setRulePreset(null);
    setIsRuleModalOpen(true);
  };

  const handleSubmitRule = async (
    payload: StoreRuleBody | UpdateRuleBody,
    ruleId?: number
  ) => {
    if (ruleId) {
      await updateRuleMutation.mutateAsync({ id: ruleId, payload: payload as UpdateRuleBody });
    } else {
      await createRuleMutation.mutateAsync(payload as StoreRuleBody);
    }
  };

  const handleToggleRuleActive = async (rule: FinancialRule) => {
    await updateRuleMutation.mutateAsync({
      id: rule.id,
      payload: { is_active: !rule.is_active },
    });
  };

  const handleDeleteRule = async (rule: FinancialRule) => {
    await deleteRuleMutation.mutateAsync(rule.id);
  };

  return (
    <div className="flex flex-col min-h-[540px] h-[calc(100dvh-6.25rem)] md:h-[calc(100vh-3rem)] lg:h-[calc(100vh-3.5rem)] gap-5 overflow-hidden">
      {notification && (
        <div
          className={`shrink-0 p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
            notification.type === 'success'
              ? 'bg-[var(--sage-wash)] border-[var(--sage-border)] text-[var(--sage-text)]'
              : notification.type === 'warning'
              ? 'bg-[var(--warn-wash)] border-[var(--warn-border)] text-[var(--warn-text)]'
              : 'bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {notification.type === 'success' && (
              <CheckCircle2 className="size-4 text-[var(--sage-text)] shrink-0 mt-0.5" />
            )}
            {notification.type === 'warning' && (
              <ShieldAlert className="size-4 text-[var(--warn-text)] shrink-0 mt-0.5" />
            )}
            {notification.type === 'error' && (
              <AlertCircle className="size-4 text-[var(--danger-text)] shrink-0 mt-0.5" />
            )}
            <p className="text-xs font-medium leading-relaxed">{notification.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="p-1 hover:bg-[var(--bg-hover)] rounded-md transition-colors text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {forbiddenError && (
        <div className="shrink-0 p-3.5 rounded-xl border bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)] flex items-start gap-2.5">
          <ShieldAlert className="size-4 shrink-0 mt-0.5" />
          <p className="text-xs font-medium">
            Access denied (403): Managing financial categories and rules requires{' '}
            <span className="font-mono">manage:financials</span> permission.
          </p>
        </div>
      )}

      {/* Header & Tab Switcher */}
      <div className="shrink-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          Financial Rules
        </h1>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <Link
            to="/ledger"
            className="h-9 px-3.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="size-3.5 text-[var(--brand)]" />
            <span>Return to Statements</span>
          </Link>

          <div
            role="tablist"
            aria-label="Financial Rules and Categories Views"
            className="inline-flex p-1 bg-[var(--bg-subtle)] rounded-xl border border-[var(--sage-border)] text-xs font-medium shadow-2xs"
          >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rules'}
            onClick={() => handleSwitchTab('rules')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
              activeTab === 'rules'
                ? 'bg-[oklch(0.895_0.032_145)] dark:bg-[oklch(0.280_0.035_145)] border-[var(--sage-border)] text-[oklch(0.285_0.048_145)] dark:text-[oklch(0.870_0.045_145)] font-semibold shadow-2xs'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--sage-text)] hover:bg-[var(--sage-wash)]/55'
            }`}
          >
            <SlidersHorizontal className="size-3.5 shrink-0" />
            <span>Rule Directory</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'unit-view'}
            onClick={() => handleSwitchTab('unit-view')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
              activeTab === 'unit-view'
                ? 'bg-[oklch(0.895_0.032_145)] dark:bg-[oklch(0.280_0.035_145)] border-[var(--sage-border)] text-[oklch(0.285_0.048_145)] dark:text-[oklch(0.870_0.045_145)] font-semibold shadow-2xs'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--sage-text)] hover:bg-[var(--sage-wash)]/55'
            }`}
          >
            <House className="size-3.5 shrink-0" />
            <span>Unit View</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'categories'}
            onClick={() => handleSwitchTab('categories')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
              activeTab === 'categories'
                ? 'bg-[oklch(0.895_0.032_145)] dark:bg-[oklch(0.280_0.035_145)] border-[var(--sage-border)] text-[oklch(0.285_0.048_145)] dark:text-[oklch(0.870_0.045_145)] font-semibold shadow-2xs'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--sage-text)] hover:bg-[var(--sage-wash)]/55'
            }`}
          >
            <Tag className="size-3.5 shrink-0" />
            <span>Categories</span>
          </button>
          </div>
        </div>
      </div>

      {activeTab === 'rules' && (
        <RulesPanel
          rules={rulesList}
          meta={rulesData?.meta}
          isLoading={isRulesLoading}
          isFetching={isRulesFetching}
          categories={allCategories}
          properties={properties}
          units={units}
          scopeFilter={ruleScopeFilter}
          onScopeFilterChange={(scope) => {
            setRuleScopeFilter(scope);
            setRulePage(1);
          }}
          categoryFilter={ruleCategoryFilter}
          onCategoryFilterChange={(catId) => {
            setRuleCategoryFilter(catId);
            setRulePage(1);
          }}
          propertyFilter={rulePropertyFilter}
          onPropertyFilterChange={(propId) => {
            setRulePropertyFilter(propId);
            setRulePage(1);
          }}
          unitFilter={ruleUnitFilter}
          onUnitFilterChange={(unitId) => {
            setRuleUnitFilter(unitId);
            setRulePage(1);
          }}
          statusFilter={ruleStatusFilter}
          onStatusFilterChange={(st) => {
            setRuleStatusFilter(st);
            setRulePage(1);
          }}
          onPageChange={setRulePage}
          onPerPageChange={(nextPerPage) => {
            setRulePerPage(nextPerPage);
            setRulePage(1);
          }}
          onRefresh={() => void refetchRules()}
          onOpenCreate={() => handleOpenCreateRule()}
          onOpenEdit={handleOpenEditRule}
          onToggleActive={handleToggleRuleActive}
          onDeleteRule={handleDeleteRule}
        />
      )}

      {activeTab === 'unit-view' && (
        <UnitResolvedRulesPanel
          units={units}
          categories={allCategories}
          selectedUnitId={activeSelectedUnitId}
          onSelectUnit={(id) => setSelectedUnitId(id)}
          resolvedRules={resolvedRules}
          isLoading={isResolvedLoading}
          isFetching={isResolvedFetching}
          onRefresh={() => void refetchResolved()}
          onCreateOverride={(preset) => handleOpenCreateRule(preset)}
          onEditRule={handleOpenEditRule}
          onToggleRuleActive={handleToggleRuleActive}
          onDeleteRule={handleDeleteRule}
        />
      )}

      {activeTab === 'categories' && (
        <CategoriesPanel
          categories={displayedCategories}
          isLoading={isCategoriesLoading}
          isFetching={isCategoriesFetching}
          typeFilter={catTypeFilter}
          onTypeFilterChange={setCatTypeFilter}
          treatmentFilter={catTreatmentFilter}
          onTreatmentFilterChange={setCatTreatmentFilter}
          statusFilter={catStatusFilter}
          onStatusFilterChange={setCatStatusFilter}
          onRefresh={() => void refetchCategories()}
          onCreateCategory={async (payload) => {
            await createCategoryMutation.mutateAsync(payload);
          }}
          onUpdateCategory={async (id, payload) => {
            await updateCategoryMutation.mutateAsync({ id, payload });
          }}
          onDeleteCategory={async (id) => {
            await deleteCategoryMutation.mutateAsync(id);
          }}
        />
      )}

      {isRuleModalOpen && (
        <RuleFormModal
          key={
            editingRule
              ? `rule-edit-${editingRule.id}`
              : `rule-create-${rulePreset?.scope ?? 'global'}-${rulePreset?.category_id ?? 'new'}-${rulePreset?.unit_id ?? 'all'}`
          }
          isOpen={isRuleModalOpen}
          onClose={() => {
            setIsRuleModalOpen(false);
            setEditingRule(null);
            setRulePreset(null);
          }}
          editingRule={editingRule}
          preset={rulePreset}
          categories={allCategories}
          properties={properties}
          units={units}
          onSubmit={handleSubmitRule}
        />
      )}
    </div>
  );
}
