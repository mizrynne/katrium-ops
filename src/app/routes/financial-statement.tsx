import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Layers,
  CalendarCheck2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  X,
  Receipt,
  Info,
} from 'lucide-react';
import { useAuthStore } from '@/stores/use-auth-store';
import { fetchProperties } from '@/features/properties/api';
import { listUnits } from '@/features/units/api';
import { listTransactionCategories } from '@/features/financials/api';
import {
  createLedgerEntry,
  createBulkLedgerEntries,
  generateMonthlyLedger,
} from '@/features/financials/ledger-api';
import {
  formatAuditMonthLabel,
  formatPHP,
  type BulkLedgerBody,
  type GenerateMonthlyBody,
  type StoreLedgerBody,
  type UpdateLedgerBody,
} from '@/features/financials/ledger-types';
import {
  buildPnlMatrix,
  fetchLedgerRowsForMatrix,
  type MatrixColumn,
  type MatrixScopeTier,
  type MatrixTimeGranularity,
} from '@/features/financials/statement-matrix';
import type { Property } from '@/types/property.types';
import type { Unit } from '@/types/unit.types';
import { LedgerEntryModal } from '@/features/financials/components/ledger-entry-modal';
import { BulkLedgerModal } from '@/features/financials/components/bulk-ledger-modal';
import { GenerateMonthlyModal } from '@/features/financials/components/generate-monthly-modal';

const MONTH_FULL_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatYearMonthInput(year: number, month1To12: number): string {
  return `${year}-${String(month1To12).padStart(2, '0')}`;
}

export default function FinancialStatement() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const isSuperadmin = Boolean(user?.roles.includes('Superadmin'));
  const isPartner = Boolean(user?.roles.includes('Partner')) && !isSuperadmin;
  const canWriteFinancials =
    !isPartner &&
    (isSuperadmin || Boolean(user?.permissions.includes('manage:financials')));

  // ---- Scope & Time State --------------------------------------------------
  const currentNow = new Date();
  const [scopeTier, setScopeTier] = useState<MatrixScopeTier>('overall');
  const [selectedPropertyId, setSelectedPropertyId] = useState<number | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(null);

  const [granularity, setGranularity] = useState<MatrixTimeGranularity>('monthly');
  const [selectedYear, setSelectedYear] = useState<number>(() =>
    currentNow.getFullYear()
  );
  const [selectedMonth, setSelectedMonth] = useState<number>(() =>
    currentNow.getMonth() + 1
  );

  // Collapsible parent rows (start collapsed by default to reduce cognitive load)
  const [isIncomeExpanded, setIsIncomeExpanded] = useState(false);
  const [isExpenseExpanded, setIsExpenseExpanded] = useState(false);

  // Menus & Modals
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState(false);
  const [isMoreScopesOpen, setIsMoreScopesOpen] = useState(false);
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);

  const moreActionsRef = useRef<HTMLDivElement>(null);
  const moreScopesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMoreActionsOpen && !isMoreScopesOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (isMoreActionsOpen && !moreActionsRef.current?.contains(target)) {
        setIsMoreActionsOpen(false);
      }
      if (isMoreScopesOpen && !moreScopesRef.current?.contains(target)) {
        setIsMoreScopesOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMoreActionsOpen(false);
        setIsMoreScopesOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isMoreActionsOpen, isMoreScopesOpen]);

  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    window.setTimeout(() => {
      setNotification((curr) => (curr?.message === message ? null : curr));
    }, 5500);
  };

  // ---- Reference Queries ---------------------------------------------------
  const { data: propertiesData } = useQuery({
    queryKey: ['properties', { per_page: 100 }],
    queryFn: () => fetchProperties({ per_page: 100 }),
  });

  const { data: unitsData } = useQuery({
    queryKey: ['units', { per_page: 100 }],
    queryFn: () => listUnits({ per_page: 100 }),
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['transaction-categories', 'all'],
    queryFn: () => listTransactionCategories(),
  });

  const properties: Property[] = propertiesData?.data ?? [];
  const units: Unit[] = useMemo(
    () => (unitsData?.data ?? []) as unknown as Unit[],
    [unitsData?.data]
  );
  const categories = useMemo(
    () => categoriesData?.data ?? [],
    [categoriesData?.data]
  );

  const effectivePropertyId = selectedPropertyId ?? properties[0]?.id ?? null;
  const effectiveUnitId = selectedUnitId ?? units[0]?.id ?? null;

  const activeUnit = useMemo(
    () => units.find((u) => u.id === effectiveUnitId) ?? null,
    [units, effectiveUnitId]
  );

  // ---- Ledger Data for Matrix Aggregation ----------------------------------
  const matrixScopeQuery = useMemo(
    () => ({
      propertyId:
        scopeTier === 'property' && effectivePropertyId
          ? effectivePropertyId
          : undefined,
      unitId:
        scopeTier === 'unit' && effectiveUnitId ? effectiveUnitId : undefined,
    }),
    [scopeTier, effectivePropertyId, effectiveUnitId]
  );

  const {
    data: ledgerRows = [],
    isLoading,
    error: ledgerError,
  } = useQuery({
    queryKey: ['ledger', 'statement-matrix', matrixScopeQuery],
    queryFn: () => fetchLedgerRowsForMatrix(matrixScopeQuery),
  });

  const isForbidden =
    (ledgerError as { response?: { status?: number } } | null)?.response
      ?.status === 403;

  const matrix = useMemo(
    () =>
      buildPnlMatrix({
        rows: ledgerRows,
        categories,
        scopeTier,
        selectedUnit: activeUnit,
        granularity,
        year: selectedYear,
        month: selectedMonth,
      }),
    [
      ledgerRows,
      categories,
      scopeTier,
      activeUnit,
      granularity,
      selectedYear,
      selectedMonth,
    ]
  );

  // ---- Mutations -----------------------------------------------------------
  const invalidateLedgerAndSummary = () => {
    queryClient.invalidateQueries({ queryKey: ['ledger'] });
    queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: StoreLedgerBody) => createLedgerEntry(payload),
    onSuccess: (res) => {
      invalidateLedgerAndSummary();
      showNotification(
        'success',
        `Posted ${res.data.category?.name ?? 'ledger entry'} (${formatPHP(res.data.amount)}).`
      );
    },
  });

  const bulkMutation = useMutation({
    mutationFn: (payload: BulkLedgerBody) => createBulkLedgerEntries(payload),
    onSuccess: (res) => {
      invalidateLedgerAndSummary();
      showNotification(
        'success',
        `Posted ${res.data.length} bulk ledger row${res.data.length === 1 ? '' : 's'}.`
      );
    },
  });

  const generateMonthlyMutation = useMutation({
    mutationFn: (payload: GenerateMonthlyBody) => generateMonthlyLedger(payload),
    onSuccess: (res) => {
      invalidateLedgerAndSummary();
      const d = res.data;
      showNotification(
        'success',
        `Generated ${formatAuditMonthLabel(d.audit_month)}: ${d.created} created, ${d.skipped_existing} existing skipped, ${d.skipped_locked} locked skipped.`
      );
    },
  });

  const handleSubmitEntry = async (
    payload: StoreLedgerBody | UpdateLedgerBody
  ) => {
    await createMutation.mutateAsync(payload as StoreLedgerBody);
  };

  // ---- Drill-Down & Navigation Helpers -------------------------------------
  const viewLedgerUrl = useMemo(() => {
    const sp = new URLSearchParams();
    if (scopeTier === 'property' && effectivePropertyId) {
      sp.set('property_id', String(effectivePropertyId));
    } else if (scopeTier === 'unit' && effectiveUnitId) {
      sp.set('unit_id', String(effectiveUnitId));
    }
    if (granularity === 'weekly' || granularity === 'daily') {
      sp.set('audit_month', formatYearMonthInput(selectedYear, selectedMonth));
    } else if (granularity === 'monthly') {
      sp.set('all_months', '1');
      sp.set('date_from', `${selectedYear}-01-01`);
      sp.set('date_to', `${selectedYear}-12-31`);
    } else {
      sp.set('all_months', '1');
    }
    sp.set('from', 'statement');
    return `/financial-ledger?${sp.toString()}`;
  }, [
    scopeTier,
    effectivePropertyId,
    effectiveUnitId,
    granularity,
    selectedYear,
    selectedMonth,
  ]);

  const handleDrillDown = (options: {
    col: MatrixColumn;
    categoryId?: number;
    type?: 'income' | 'expense';
  }) => {
    const { col, categoryId, type } = options;
    const sp = new URLSearchParams();

    if (scopeTier === 'property' && effectivePropertyId) {
      sp.set('property_id', String(effectivePropertyId));
    } else if (scopeTier === 'unit' && effectiveUnitId) {
      sp.set('unit_id', String(effectiveUnitId));
    }

    if (categoryId !== undefined) {
      sp.set('category_id', String(categoryId));
    } else if (type) {
      sp.set('type', type);
      sp.set('treatment', 'operating');
    }

    if (granularity === 'monthly' && !col.isTotal && col.auditMonth) {
      sp.set('audit_month', col.auditMonth);
    } else {
      sp.set('all_months', '1');
      sp.set('date_from', col.dateFrom);
      sp.set('date_to', col.dateTo);
    }

    sp.set('from', 'statement');
    navigate(`/financial-ledger?${sp.toString()}`);
  };

  const shiftActiveMonth = (delta: number) => {
    const d = new Date(Date.UTC(selectedYear, selectedMonth - 1 + delta, 1));
    setSelectedYear(d.getUTCFullYear());
    setSelectedMonth(d.getUTCMonth() + 1);
  };

  const defaultModalAuditMonth = formatYearMonthInput(
    selectedYear,
    selectedMonth
  );

  const renderAmountCell = (options: {
    amount: number;
    col: MatrixColumn;
    categoryId?: number;
    type?: 'income' | 'expense';
    tone?: 'income' | 'expense' | 'net' | 'brand' | 'danger' | 'muted';
    bold?: boolean;
    clickable?: boolean;
  }) => {
    const {
      amount,
      col,
      categoryId,
      type,
      tone = 'expense',
      bold = false,
      clickable = true,
    } = options;

    const isZero = Math.abs(amount) < 0.005;

    if (isZero) {
      return (
        <span className="text-[var(--text-muted)]/75 select-none">—</span>
      );
    }

    const colorClass =
      tone === 'income'
        ? 'text-[var(--sage-text)]'
        : tone === 'danger' || (tone === 'net' && amount < 0)
        ? 'text-[var(--danger-text)]'
        : tone === 'net' && amount > 0
        ? 'text-[var(--text-primary)]'
        : tone === 'brand'
        ? 'text-[var(--brand-nav-text)]'
        : tone === 'muted'
        ? 'text-[var(--text-secondary)]'
        : 'text-[var(--text-primary)]';

    if (!clickable) {
      return (
        <span className={`${bold ? 'font-semibold' : ''} ${colorClass}`}>
          {formatPHP(amount)}
        </span>
      );
    }

    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleDrillDown({ col, categoryId, type });
        }}
        title="View matching transactions in Financial Ledger"
        className={`inline-block rounded px-1.5 py-0.5 -mx-1.5 transition-colors hover:bg-[var(--sage-wash)]/75 hover:text-[var(--sage-text)] hover:underline underline-offset-2 cursor-pointer ${
          bold ? 'font-semibold' : 'font-medium'
        } ${colorClass}`}
      >
        {formatPHP(amount)}
      </button>
    );
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-4">
      {/* Notification Banner */}
      {notification && (
        <div
          className={`shrink-0 p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
            notification.type === 'success'
              ? 'bg-[var(--sage-wash)] border-[var(--sage-border)] text-[var(--sage-text)]'
              : 'bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)]'
          }`}
        >
          <div className="flex items-center gap-2.5 text-xs font-medium">
            {notification.type === 'success' ? (
              <CheckCircle2 className="size-4 shrink-0" />
            ) : (
              <AlertCircle className="size-4 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="p-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {isForbidden && (
        <div className="shrink-0 p-3.5 rounded-xl border bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)] flex items-start gap-2.5">
          <ShieldAlert className="size-4 shrink-0 mt-0.5" />
          <p className="text-xs font-medium">
            Access denied (403): Viewing the financial statement requires{' '}
            <span className="font-mono">view:financials</span> or{' '}
            <span className="font-mono">manage:financials</span> permission.
          </p>
        </div>
      )}

      {/* Header Row */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Financial Statement
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Income and expenses across owned and co-owned properties
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={viewLedgerUrl}
            className="h-9 px-3.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Receipt className="size-3.5 text-[var(--brand)]" />
            <span>View Ledger</span>
          </Link>

          {canWriteFinancials && (
            <>
              <button
                type="button"
                onClick={() => setIsEntryModalOpen(true)}
                className="h-9 px-4 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>Add Entry</span>
              </button>

              <div ref={moreActionsRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsMoreActionsOpen((prev) => !prev)}
                  aria-expanded={isMoreActionsOpen}
                  aria-haspopup="menu"
                  className="h-9 px-3.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <span>More Actions</span>
                  <ChevronDown
                    className={`size-3.5 text-[var(--text-secondary)] transition-transform ${
                      isMoreActionsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isMoreActionsOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-1.5 z-40 w-48 py-1.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl shadow-[var(--shadow-card)]"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMoreActionsOpen(false);
                        setIsGenerateModalOpen(true);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <CalendarCheck2 className="size-3.5 text-[var(--brand)] shrink-0" />
                      <span>Generate Month</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMoreActionsOpen(false);
                        setIsBulkModalOpen(true);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Layers className="size-3.5 text-[var(--brand)] shrink-0" />
                      <span>Bulk Entry</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Scope Bar */}
      <div className="shrink-0 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Left: 3-tier Entity Scope + Entity Selector */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Statement Scope"
            className="inline-flex p-1 bg-[var(--bg-subtle)] rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
          >
            {(
              [
                { id: 'overall', label: 'Overall' },
                { id: 'property', label: 'Property' },
                { id: 'unit', label: 'Unit' },
              ] as const
            ).map((tier) => {
              const active = scopeTier === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setScopeTier(tier.id)}
                  className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-2xs border border-[var(--border-subtle)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  {tier.label}
                </button>
              );
            })}
          </div>

          {scopeTier === 'property' && (
            <select
              aria-label="Select property"
              value={effectivePropertyId ?? ''}
              onChange={(e) =>
                setSelectedPropertyId(
                  e.target.value ? Number(e.target.value) : null
                )
              }
              className="h-9 px-3 bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer max-w-[260px]"
            >
              {properties.length === 0 ? (
                <option value="">No properties available</option>
              ) : (
                properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))
              )}
            </select>
          )}

          {scopeTier === 'unit' && (
            <select
              aria-label="Select unit"
              value={effectiveUnitId ?? ''}
              onChange={(e) =>
                setSelectedUnitId(
                  e.target.value ? Number(e.target.value) : null
                )
              }
              className="h-9 px-3 bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer max-w-[300px]"
            >
              {units.length === 0 ? (
                <option value="">No units available</option>
              ) : (
                units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.display_code} · {u.name}
                  </option>
                ))
              )}
            </select>
          )}
        </div>

        {/* Right: Time Scope Switcher + Period Stepper */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Time Granularity"
            className="inline-flex p-1 bg-[var(--bg-subtle)] rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
          >
            {(
              [
                { id: 'monthly', label: 'Monthly' },
                { id: 'yearly', label: 'Yearly' },
              ] as const
            ).map((opt) => {
              const active = granularity === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setGranularity(opt.id)}
                  className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-2xs border border-[var(--border-subtle)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* More Scopes Dropdown (Weekly / Daily) */}
          <div ref={moreScopesRef} className="relative">
            <button
              type="button"
              onClick={() => setIsMoreScopesOpen((prev) => !prev)}
              aria-expanded={isMoreScopesOpen}
              aria-haspopup="menu"
              className={`h-9 px-3 border rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                granularity === 'weekly' || granularity === 'daily'
                  ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] font-semibold'
                  : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border-[var(--border-strong)] text-[var(--text-primary)]'
              }`}
            >
              <span>
                {granularity === 'weekly'
                  ? 'More Scopes: Weekly'
                  : granularity === 'daily'
                  ? 'More Scopes: Daily'
                  : 'More Scopes'}
              </span>
              <ChevronDown
                className={`size-3.5 text-[var(--text-secondary)] transition-transform ${
                  isMoreScopesOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isMoreScopesOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 z-40 w-64 py-1.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl shadow-[var(--shadow-card)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setGranularity('weekly');
                    setIsMoreScopesOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left text-xs font-medium flex items-center justify-between hover:bg-[var(--bg-hover)] transition-colors cursor-pointer ${
                    granularity === 'weekly'
                      ? 'text-[var(--brand-nav-text)] font-semibold bg-[var(--bg-subtle)]/60'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  <span>Weekly</span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    By transaction date
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setGranularity('daily');
                    setIsMoreScopesOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left text-xs font-medium flex items-center justify-between hover:bg-[var(--bg-hover)] transition-colors cursor-pointer ${
                    granularity === 'daily'
                      ? 'text-[var(--brand-nav-text)] font-semibold bg-[var(--bg-subtle)]/60'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  <span>Daily</span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    By transaction date
                  </span>
                </button>
                <div className="mt-1 px-3.5 py-2 border-t border-[var(--border-subtle)] flex items-start gap-2 text-[11px] text-[var(--text-muted)] leading-snug">
                  <Info className="size-3.5 shrink-0 mt-0.5 text-[var(--text-secondary)]" />
                  <span>
                    Fixed monthly bills only reconcile on Monthly/Yearly scopes.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Year / Month Stepper */}
          {granularity === 'monthly' && (
            <div className="inline-flex items-center bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg h-9 px-1 gap-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y - 1)}
                className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                title="Previous year"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <span className="px-2 text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                {selectedYear}
              </span>
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y + 1)}
                className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                title="Next year"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          )}

          {(granularity === 'weekly' || granularity === 'daily') && (
            <div className="inline-flex items-center bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg h-9 px-1 gap-1 shadow-2xs">
              <button
                type="button"
                onClick={() => shiftActiveMonth(-1)}
                className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                title="Previous month"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <span className="px-2 text-xs font-semibold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                {MONTH_FULL_NAMES[selectedMonth - 1]} {selectedYear}
              </span>
              <button
                type="button"
                onClick={() => shiftActiveMonth(1)}
                className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                title="Next month"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Subtle reconciliation note when viewing Weekly or Daily */}
      {(granularity === 'weekly' || granularity === 'daily') && (
        <div className="shrink-0 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
          <Info className="size-3.5 text-[var(--text-muted)] shrink-0" />
          <span>
            Showing entries by transaction date. Fixed monthly bills only reconcile on Monthly/Yearly scopes.
          </span>
        </div>
      )}

      {/* Spreadsheet-style P&L Matrix */}
      <div className="flex-1 min-h-[340px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col animate-table-enter">
        <div className="flex-1 overflow-auto table-body-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-xs font-semibold">
                <th className="sticky top-0 left-0 z-30 min-w-[230px] sm:min-w-[260px] py-3 px-4 bg-[var(--bg-table-header)] text-[var(--brand-nav-text)] border-b border-[var(--border-strong)] shadow-[1px_0_0_var(--border-strong)] whitespace-nowrap">
                  Line Item
                </th>
                {matrix.columns.map((col) => (
                  <th
                    key={col.key}
                    className={`sticky top-0 z-10 min-w-[110px] py-3 px-3.5 text-right border-b border-[var(--border-strong)] whitespace-nowrap ${
                      col.isTotal
                        ? 'bg-[var(--bg-table-header)] border-l border-[var(--border-strong)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-table-header)] text-[var(--brand-nav-text)]'
                    }`}
                  >
                    <span className="block">{col.label}</span>
                    {col.subLabel && (
                      <span className="block text-[10px] font-normal text-[var(--text-secondary)]">
                        {col.subLabel}
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="text-xs text-[var(--text-primary)] divide-y divide-[var(--border-subtle)]">
              {isLoading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="sticky left-0 z-10 py-4 px-4 bg-[var(--bg-surface)] shadow-[1px_0_0_var(--border-subtle)]">
                      <div className="w-40 h-3.5 bg-[var(--bg-subtle)] rounded" />
                    </td>
                    {matrix.columns.map((col) => (
                      <td key={col.key} className="py-4 px-3.5 text-right">
                        <div className="w-16 h-3.5 bg-[var(--bg-subtle)] rounded ml-auto" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <>
                  {/* Collapsible Parent: Money In (Income) */}
                  <tr
                    onClick={() => setIsIncomeExpanded((prev) => !prev)}
                    className="group bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]/65 transition-colors cursor-pointer"
                  >
                    <td className="sticky left-0 z-10 py-3.5 px-4 bg-[var(--bg-surface)] group-hover:bg-[var(--bg-hover)]/65 shadow-[1px_0_0_var(--border-subtle)] font-semibold text-[var(--text-primary)] whitespace-nowrap transition-colors">
                      <span className="inline-flex items-center gap-2">
                        <ChevronRight
                          className={`size-4 text-[var(--text-secondary)] transition-transform ${
                            isIncomeExpanded ? 'rotate-90' : ''
                          }`}
                        />
                        <span>Money In (Income)</span>
                      </span>
                    </td>
                    {matrix.columns.map((col) => (
                      <td
                        key={col.key}
                        className={`py-3.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap ${
                          col.isTotal
                            ? 'bg-[var(--bg-subtle)]/40 border-l border-[var(--border-subtle)]'
                            : ''
                        }`}
                      >
                        {renderAmountCell({
                          amount: matrix.incomeTotals[col.key] ?? 0,
                          col,
                          type: 'income',
                          tone: 'income',
                          bold: true,
                        })}
                      </td>
                    ))}
                  </tr>

                  {isIncomeExpanded &&
                    (matrix.incomeCategories.length === 0 ? (
                      <tr className="bg-[var(--bg-canvas)]/45">
                        <td className="sticky left-0 z-10 py-2.5 pl-10 pr-4 bg-[var(--bg-surface)] shadow-[1px_0_0_var(--border-subtle)] text-[var(--text-muted)] italic whitespace-nowrap">
                          No operating income recorded
                        </td>
                        {matrix.columns.map((col) => (
                          <td
                            key={col.key}
                            className={`py-2.5 px-3.5 text-right font-mono tabular-nums text-[var(--text-muted)] ${
                              col.isTotal
                                ? 'bg-[var(--bg-subtle)]/40 border-l border-[var(--border-subtle)]'
                                : ''
                            }`}
                          >
                            —
                          </td>
                        ))}
                      </tr>
                    ) : (
                      matrix.incomeCategories.map((catRow) => (
                        <tr
                          key={catRow.categoryId}
                          className="group bg-[var(--bg-canvas)]/45 hover:bg-[var(--bg-hover)]/45 transition-colors"
                        >
                          <td className="sticky left-0 z-10 py-2.5 pl-10 pr-4 bg-[var(--bg-surface)] group-hover:bg-[var(--bg-hover)]/45 shadow-[1px_0_0_var(--border-subtle)] text-[var(--text-secondary)] whitespace-nowrap transition-colors">
                            {catRow.name}
                          </td>
                          {matrix.columns.map((col) => (
                            <td
                              key={col.key}
                              className={`py-2.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap ${
                                col.isTotal
                                  ? 'bg-[var(--bg-subtle)]/40 border-l border-[var(--border-subtle)]'
                                  : ''
                              }`}
                            >
                              {renderAmountCell({
                                amount: catRow.cells[col.key] ?? 0,
                                col,
                                categoryId: catRow.categoryId,
                                tone: 'income',
                                bold: Boolean(col.isTotal),
                              })}
                            </td>
                          ))}
                        </tr>
                      ))
                    ))}

                  {/* Collapsible Parent: Money Out (Expenses) */}
                  <tr
                    onClick={() => setIsExpenseExpanded((prev) => !prev)}
                    className="group bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]/65 transition-colors cursor-pointer"
                  >
                    <td className="sticky left-0 z-10 py-3.5 px-4 bg-[var(--bg-surface)] group-hover:bg-[var(--bg-hover)]/65 shadow-[1px_0_0_var(--border-subtle)] font-semibold text-[var(--text-primary)] whitespace-nowrap transition-colors">
                      <span className="inline-flex items-center gap-2">
                        <ChevronRight
                          className={`size-4 text-[var(--text-secondary)] transition-transform ${
                            isExpenseExpanded ? 'rotate-90' : ''
                          }`}
                        />
                        <span>Money Out (Expenses)</span>
                      </span>
                    </td>
                    {matrix.columns.map((col) => (
                      <td
                        key={col.key}
                        className={`py-3.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap ${
                          col.isTotal
                            ? 'bg-[var(--bg-subtle)]/40 border-l border-[var(--border-subtle)]'
                            : ''
                        }`}
                      >
                        {renderAmountCell({
                          amount: matrix.expenseTotals[col.key] ?? 0,
                          col,
                          type: 'expense',
                          tone: 'expense',
                          bold: true,
                        })}
                      </td>
                    ))}
                  </tr>

                  {isExpenseExpanded &&
                    (matrix.expenseCategories.length === 0 ? (
                      <tr className="bg-[var(--bg-canvas)]/45">
                        <td className="sticky left-0 z-10 py-2.5 pl-10 pr-4 bg-[var(--bg-surface)] shadow-[1px_0_0_var(--border-subtle)] text-[var(--text-muted)] italic whitespace-nowrap">
                          No operating expenses recorded
                        </td>
                        {matrix.columns.map((col) => (
                          <td
                            key={col.key}
                            className={`py-2.5 px-3.5 text-right font-mono tabular-nums text-[var(--text-muted)] ${
                              col.isTotal
                                ? 'bg-[var(--bg-subtle)]/40 border-l border-[var(--border-subtle)]'
                                : ''
                            }`}
                          >
                            —
                          </td>
                        ))}
                      </tr>
                    ) : (
                      matrix.expenseCategories.map((catRow) => (
                        <tr
                          key={catRow.categoryId}
                          className="group bg-[var(--bg-canvas)]/45 hover:bg-[var(--bg-hover)]/45 transition-colors"
                        >
                          <td className="sticky left-0 z-10 py-2.5 pl-10 pr-4 bg-[var(--bg-surface)] group-hover:bg-[var(--bg-hover)]/45 shadow-[1px_0_0_var(--border-subtle)] text-[var(--text-secondary)] whitespace-nowrap transition-colors">
                            {catRow.name}
                          </td>
                          {matrix.columns.map((col) => (
                            <td
                              key={col.key}
                              className={`py-2.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap ${
                                col.isTotal
                                  ? 'bg-[var(--bg-subtle)]/40 border-l border-[var(--border-subtle)]'
                                  : ''
                              }`}
                            >
                              {renderAmountCell({
                                amount: catRow.cells[col.key] ?? 0,
                                col,
                                categoryId: catRow.categoryId,
                                tone: 'expense',
                                bold: Boolean(col.isTotal),
                              })}
                            </td>
                          ))}
                        </tr>
                      ))
                    ))}

                  {/* Paper-statement Net Profit Summary Row */}
                  <tr className="bg-[var(--bg-subtle)]/55 border-t border-[var(--border-strong)] border-b-[3px] border-double border-[var(--text-primary)]/45">
                    <td className="sticky left-0 z-10 py-3.5 px-4 bg-[var(--bg-subtle)] shadow-[1px_0_0_var(--border-strong)] font-serif text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      Net Profit
                    </td>
                    {matrix.columns.map((col) => (
                      <td
                        key={col.key}
                        className={`py-3.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap ${
                          col.isTotal
                            ? 'bg-[var(--bg-subtle)] border-l border-[var(--border-strong)]'
                            : ''
                        }`}
                      >
                        {renderAmountCell({
                          amount: matrix.netProfit[col.key] ?? 0,
                          col,
                          tone: 'net',
                          bold: true,
                          clickable: false,
                        })}
                      </td>
                    ))}
                  </tr>

                  {/* Unit-Tier Partner Payout Split Footer (co-owned units only) */}
                  {scopeTier === 'unit' && matrix.partnerSplit && (
                    <Fragment>
                      <tr className="bg-[var(--bg-canvas)]/70 border-t border-[var(--border-subtle)]">
                        <td
                          colSpan={matrix.columns.length + 1}
                          className="sticky left-0 z-10 pt-4 pb-1.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                        >
                          Partner Payout Split
                        </td>
                      </tr>

                      <tr className="bg-[var(--bg-surface)]">
                        <td className="sticky left-0 z-10 py-2.5 px-4 bg-[var(--bg-surface)] shadow-[1px_0_0_var(--border-subtle)] text-[var(--text-secondary)] whitespace-nowrap">
                          Owner Share ({matrix.partnerSplit.ownerSharePercent}%)
                        </td>
                        {matrix.columns.map((col) => (
                          <td
                            key={col.key}
                            className={`py-2.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap ${
                              col.isTotal
                                ? 'bg-[var(--bg-subtle)]/40 border-l border-[var(--border-subtle)]'
                                : ''
                            }`}
                          >
                            {renderAmountCell({
                              amount: matrix.partnerSplit!.ownerShare[col.key] ?? 0,
                              col,
                              tone: 'muted',
                              bold: Boolean(col.isTotal),
                              clickable: false,
                            })}
                          </td>
                        ))}
                      </tr>

                      <tr className="bg-[var(--bg-surface)]">
                        <td className="sticky left-0 z-10 py-2.5 px-4 bg-[var(--bg-surface)] shadow-[1px_0_0_var(--border-subtle)] text-[var(--text-secondary)] whitespace-nowrap">
                          KM Share ({100 - matrix.partnerSplit.ownerSharePercent}%)
                        </td>
                        {matrix.columns.map((col) => (
                          <td
                            key={col.key}
                            className={`py-2.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap ${
                              col.isTotal
                                ? 'bg-[var(--bg-subtle)]/40 border-l border-[var(--border-subtle)]'
                                : ''
                            }`}
                          >
                            {renderAmountCell({
                              amount: matrix.partnerSplit!.kmShare[col.key] ?? 0,
                              col,
                              tone: 'muted',
                              bold: Boolean(col.isTotal),
                              clickable: false,
                            })}
                          </td>
                        ))}
                      </tr>

                      <tr className="bg-[var(--bg-surface)]">
                        <td className="sticky left-0 z-10 py-2.5 px-4 bg-[var(--bg-surface)] shadow-[1px_0_0_var(--border-subtle)] text-[var(--text-secondary)] whitespace-nowrap">
                          Owner Add-Backs
                        </td>
                        {matrix.columns.map((col) => (
                          <td
                            key={col.key}
                            className={`py-2.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap ${
                              col.isTotal
                                ? 'bg-[var(--bg-subtle)]/40 border-l border-[var(--border-subtle)]'
                                : ''
                            }`}
                          >
                            {renderAmountCell({
                              amount: matrix.partnerSplit!.ownerAddbacks[col.key] ?? 0,
                              col,
                              tone: 'muted',
                              bold: Boolean(col.isTotal),
                              clickable: false,
                            })}
                          </td>
                        ))}
                      </tr>

                      {matrix.partnerSplit.hasSettlementAdjustments && (
                        <tr className="bg-[var(--bg-surface)]">
                          <td className="sticky left-0 z-10 py-2.5 px-4 bg-[var(--bg-surface)] shadow-[1px_0_0_var(--border-subtle)] text-[var(--text-secondary)] whitespace-nowrap">
                            Owner Settlement Items
                          </td>
                          {matrix.columns.map((col) => (
                            <td
                              key={col.key}
                              className={`py-2.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap ${
                                col.isTotal
                                  ? 'bg-[var(--bg-subtle)]/40 border-l border-[var(--border-subtle)]'
                                  : ''
                              }`}
                            >
                              {renderAmountCell({
                                amount:
                                  matrix.partnerSplit!.settlementAdjustments[
                                    col.key
                                  ] ?? 0,
                                col,
                                tone: 'muted',
                                bold: Boolean(col.isTotal),
                                clickable: false,
                              })}
                            </td>
                          ))}
                        </tr>
                      )}

                      <tr className="bg-[var(--bg-subtle)]/35 border-t border-[var(--border-strong)]">
                        <td className="sticky left-0 z-10 py-3 px-4 bg-[var(--bg-subtle)]/75 shadow-[1px_0_0_var(--border-strong)] font-semibold text-[var(--brand-nav-text)] whitespace-nowrap">
                          Remittance
                        </td>
                        {matrix.columns.map((col) => {
                          const remVal =
                            matrix.partnerSplit!.remittance[col.key] ?? 0;
                          return (
                            <td
                              key={col.key}
                              className={`py-3 px-3.5 text-right font-mono tabular-nums whitespace-nowrap ${
                                col.isTotal
                                  ? 'bg-[var(--bg-subtle)]/65 border-l border-[var(--border-strong)]'
                                  : ''
                              }`}
                            >
                              {renderAmountCell({
                                amount: remVal,
                                col,
                                tone: remVal < 0 ? 'danger' : 'brand',
                                bold: true,
                                clickable: false,
                              })}
                            </td>
                          );
                        })}
                      </tr>
                    </Fragment>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Entry, Bulk & Generate Modals */}
      {isEntryModalOpen && (
        <LedgerEntryModal
          key={`stmt-entry-${effectiveUnitId ?? 'any'}-${defaultModalAuditMonth}`}
          isOpen={isEntryModalOpen}
          onClose={() => setIsEntryModalOpen(false)}
          editingRow={null}
          preset={{
            unit_id:
              scopeTier === 'unit' && effectiveUnitId
                ? effectiveUnitId
                : undefined,
            audit_month: defaultModalAuditMonth,
          }}
          units={units}
          categories={categories}
          onSubmit={handleSubmitEntry}
        />
      )}

      {isBulkModalOpen && (
        <BulkLedgerModal
          key={`stmt-bulk-${effectiveUnitId ?? 'any'}-${defaultModalAuditMonth}`}
          isOpen={isBulkModalOpen}
          onClose={() => setIsBulkModalOpen(false)}
          units={units}
          categories={categories}
          defaultUnitId={
            scopeTier === 'unit' && effectiveUnitId
              ? effectiveUnitId
              : undefined
          }
          defaultAuditMonth={defaultModalAuditMonth}
          onSubmit={async (payload) => {
            await bulkMutation.mutateAsync(payload);
          }}
        />
      )}

      {isGenerateModalOpen && (
        <GenerateMonthlyModal
          key={`stmt-gen-${effectiveUnitId ?? 'any'}-${defaultModalAuditMonth}`}
          isOpen={isGenerateModalOpen}
          onClose={() => setIsGenerateModalOpen(false)}
          units={units}
          defaultAuditMonth={defaultModalAuditMonth}
          defaultUnitId={
            scopeTier === 'unit' && effectiveUnitId
              ? effectiveUnitId
              : undefined
          }
          onGenerate={(payload) => generateMonthlyMutation.mutateAsync(payload)}
        />
      )}
    </div>
  );
}
