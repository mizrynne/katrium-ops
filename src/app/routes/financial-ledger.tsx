import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query';
import {
  Plus,
  Layers,
  History,
  RefreshCw,
  Lock,
  Eye,
  Edit2,
  Ban,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  Receipt,
  CalendarCheck2,
  Info,
  ExternalLink,
  ArrowLeft,
} from 'lucide-react';
import { useAuthStore } from '@/stores/use-auth-store';
import { fetchProperties } from '@/features/properties/api';
import { listUnits } from '@/features/units/api';
import { getBooking } from '@/features/bookings/api';
import type { Booking } from '@/features/bookings/types';
import { BookingDetailDrawer } from '@/features/bookings/components/booking-detail-drawer';
import { listTransactionCategories } from '@/features/financials/api';
import {
  listLedger,
  createLedgerEntry,
  createBulkLedgerEntries,
  updateLedgerEntry,
  voidLedgerEntry,
  getFinancialSummary,
  generateMonthlyLedger,
} from '@/features/financials/ledger-api';
import {
  LEDGER_CHANNEL_OPTIONS,
  extractFinancialApiError,
  formatAuditMonthLabel,
  formatPHP,
  type BulkLedgerBody,
  type GenerateMonthlyBody,
  type LedgerOrigin,
  type LedgerRow,
  type LedgerSort,
  type StoreLedgerBody,
  type UpdateLedgerBody,
} from '@/features/financials/ledger-types';
import {
  FINANCIAL_LABELS,
  formatAuditMonthShort,
  formatAuditMonthSubline,
  formatChannelLabel,
  formatEntryTypeLabel,
  formatSourceLabel,
  hasPayoutMeta,
} from '@/features/financials/terminology';
import type { CategoryTreatment, CategoryType } from '@/features/financials/types';
import type { Property } from '@/types/property.types';
import type { Unit } from '@/types/unit.types';
import { StickyHeaderTable } from '@/components/ui/sticky-header-table';
import { TablePaginationFooter } from '@/components/ui/table-pagination-footer';
import { FilterPopover } from '@/components/ui/filter-popover';
import { RowActionMenu, type RowActionItem } from '@/components/ui/row-action-menu';
import {
  LedgerEntryModal,
  type LedgerEntryPreset,
} from '@/features/financials/components/ledger-entry-modal';
import { BulkLedgerModal } from '@/features/financials/components/bulk-ledger-modal';
import { VoidLedgerModal } from '@/features/financials/components/void-ledger-modal';
import { LedgerEntryDrawer } from '@/features/financials/components/ledger-entry-drawer';
import { GenerateMonthlyModal } from '@/features/financials/components/generate-monthly-modal';

type LedgerViewTab =
  | 'ALL'
  | 'OPERATING_INCOME'
  | 'OPERATING_EXPENSE'
  | 'OWNER_SETTLEMENT';

function shiftYearMonth(ym: string, deltaMonths: number): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return '2026-11';
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export default function FinancialLedger() {
  const queryClient = useQueryClient();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user } = useAuthStore();

  const navOrigin =
    searchParams.get('from') ||
    (location.state as { from?: string } | null)?.from ||
    'statement';
  const cameFromReports = navOrigin === 'reports';

  const isSuperadmin = Boolean(user?.roles.includes('Superadmin'));
  const isPartner = Boolean(user?.roles.includes('Partner')) && !isSuperadmin;
  const canWriteFinancials =
    !isPartner &&
    (isSuperadmin || Boolean(user?.permissions.includes('manage:financials')));

  const urlPropertyId = Number(searchParams.get('property_id') || '') || 'ALL';
  const urlUnitId = Number(searchParams.get('unit_id') || '') || 'ALL';
  const urlCategoryId = Number(searchParams.get('category_id') || '') || 'ALL';
  const urlAuditMonth = searchParams.get('audit_month');
  const urlAllMonths =
    searchParams.get('all_months') === '1' ||
    searchParams.get('all_months') === 'true';
  const urlDateFrom = searchParams.get('date_from') || '';
  const urlDateTo = searchParams.get('date_to') || '';
  const urlOrigin = searchParams.get('origin');
  const urlType = searchParams.get('type');
  const urlTreatment = searchParams.get('treatment');

  const initialTab: LedgerViewTab =
    urlTreatment === 'owner_settlement'
      ? 'OWNER_SETTLEMENT'
      : urlType === 'income'
      ? 'OPERATING_INCOME'
      : urlType === 'expense'
      ? 'OPERATING_EXPENSE'
      : 'ALL';

  const initialAuditMonth =
    urlAuditMonth && /^\d{4}-\d{2}/.test(urlAuditMonth)
      ? urlAuditMonth.slice(0, 7)
      : '2026-11';
  const initialOrigin: LedgerOrigin | 'ALL' =
    urlOrigin === 'manual' ||
    urlOrigin === 'booking' ||
    urlOrigin === 'rule' ||
    urlOrigin === 'adjustment'
      ? urlOrigin
      : 'ALL';

  // ---- Filters & Pagination ------------------------------------------------
  const [activeTab, setActiveTab] = useState<LedgerViewTab>(initialTab);
  const [auditMonth, setAuditMonth] = useState<string>(initialAuditMonth);
  const [allMonthsMode, setAllMonthsMode] = useState<boolean>(urlAllMonths);
  const [dateFrom, setDateFrom] = useState<string>(urlDateFrom);
  const [dateTo, setDateTo] = useState<string>(urlDateTo);
  const [propertyFilter, setPropertyFilter] = useState<number | 'ALL'>(
    urlPropertyId
  );
  const [unitFilter, setUnitFilter] = useState<number | 'ALL'>(urlUnitId);
  const [categoryFilter, setCategoryFilter] = useState<number | 'ALL'>(
    urlCategoryId
  );
  const [originFilter, setOriginFilter] = useState<LedgerOrigin | 'ALL'>(
    initialOrigin
  );
  const [channelFilter, setChannelFilter] = useState<string>('ALL');
  const [sort, setSort] = useState<LedgerSort>('-transaction_date');
  const [includeVoided, setIncludeVoided] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [perPage, setPerPage] = useState<number>(25);

  // ---- Modals, Drawer & Notifications --------------------------------------
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<LedgerRow | null>(null);
  const [entryPreset, setEntryPreset] = useState<LedgerEntryPreset | null>(null);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState(false);
  const [voidingRow, setVoidingRow] = useState<LedgerRow | null>(null);
  const [selectedRow, setSelectedRow] = useState<LedgerRow | null>(null);
  const [inspectedBooking, setInspectedBooking] = useState<Booking | null>(null);
  const moreActionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMoreActionsOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (moreActionsRef.current?.contains(event.target as Node)) return;
      setIsMoreActionsOpen(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMoreActionsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isMoreActionsOpen]);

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

  // Derive type/treatment query filters from tab
  const { tabType, tabTreatment }: {
    tabType?: CategoryType;
    tabTreatment?: CategoryTreatment;
  } = useMemo(() => {
    if (activeTab === 'OPERATING_INCOME') {
      return { tabType: 'income', tabTreatment: 'operating' };
    }
    if (activeTab === 'OPERATING_EXPENSE') {
      return { tabType: 'expense', tabTreatment: 'operating' };
    }
    if (activeTab === 'OWNER_SETTLEMENT') {
      return { tabTreatment: 'owner_settlement' };
    }
    return {};
  }, [activeTab]);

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

  const properties: Property[] = useMemo(
    () => propertiesData?.data ?? [],
    [propertiesData?.data]
  );
  const units: Unit[] = useMemo(
    () => (unitsData?.data ?? []) as unknown as Unit[],
    [unitsData?.data]
  );
  const categories = useMemo(
    () => categoriesData?.data ?? [],
    [categoriesData?.data]
  );

  // Summary lookup for statement lock awareness when viewing a specific month
  const { data: monthSummaryData } = useQuery({
    queryKey: [
      'financial-summary',
      'lock-check',
      auditMonth,
      propertyFilter,
      unitFilter,
    ],
    queryFn: () =>
      getFinancialSummary({
        audit_month: auditMonth,
        ...(propertyFilter !== 'ALL' ? { property_id: propertyFilter } : {}),
        ...(unitFilter !== 'ALL' ? { unit_id: unitFilter } : {}),
      }),
    enabled: !allMonthsMode && Boolean(auditMonth),
  });

  const lockStatusMap = useMemo(() => {
    const map = new Map<
      string,
      { is_locked: boolean; statement_status: string | null }
    >();
    for (const s of monthSummaryData?.data ?? []) {
      map.set(`${s.unit.id}:${s.audit_month}`, {
        is_locked: s.is_locked,
        statement_status: s.statement_status,
      });
    }
    return map;
  }, [monthSummaryData?.data]);

  const selectedUnitLockInfo = useMemo(() => {
    if (allMonthsMode || unitFilter === 'ALL') return null;
    return lockStatusMap.get(`${unitFilter}:${auditMonth}-01`) ?? null;
  }, [allMonthsMode, unitFilter, auditMonth, lockStatusMap]);

  const hasDateRangeFilter = Boolean(dateFrom || dateTo);

  // ---- Ledger Query --------------------------------------------------------
  const ledgerParams = useMemo(
    () => ({
      page: hasDateRangeFilter ? 1 : page,
      per_page: hasDateRangeFilter ? 200 : perPage,
      sort,
      ...(unitFilter !== 'ALL' ? { unit_id: unitFilter } : {}),
      ...(propertyFilter !== 'ALL' ? { property_id: propertyFilter } : {}),
      ...(!allMonthsMode && auditMonth ? { audit_month: auditMonth } : {}),
      ...(categoryFilter !== 'ALL' ? { category_id: categoryFilter } : {}),
      ...(tabType ? { type: tabType } : {}),
      ...(tabTreatment ? { treatment: tabTreatment } : {}),
      ...(originFilter !== 'ALL' ? { origin: originFilter } : {}),
      ...(channelFilter !== 'ALL' ? { channel: channelFilter } : {}),
      ...(!isPartner && includeVoided ? { include_voided: true } : {}),
    }),
    [
      hasDateRangeFilter,
      page,
      perPage,
      sort,
      unitFilter,
      propertyFilter,
      allMonthsMode,
      auditMonth,
      categoryFilter,
      tabType,
      tabTreatment,
      originFilter,
      channelFilter,
      isPartner,
      includeVoided,
    ]
  );

  const {
    data: ledgerResponse,
    isLoading,
    isFetching,
    error: ledgerError,
    refetch,
  } = useQuery({
    queryKey: ['ledger', ledgerParams],
    queryFn: () => listLedger(ledgerParams),
    placeholderData: keepPreviousData,
  });

  const rows: LedgerRow[] = useMemo(() => {
    const rawRows = ledgerResponse?.data ?? [];
    if (!dateFrom && !dateTo) return rawRows;
    return rawRows.filter((row) => {
      if (dateFrom && row.transaction_date < dateFrom) return false;
      if (dateTo && row.transaction_date > dateTo) return false;
      return true;
    });
  }, [ledgerResponse?.data, dateFrom, dateTo]);
  const meta = hasDateRangeFilter ? undefined : ledgerResponse?.meta;

  const isForbidden =
    (ledgerError as { response?: { status?: number } } | null)?.response
      ?.status === 403;

  // ---- Mutations -----------------------------------------------------------
  const invalidateLedgerAndSummary = () => {
    queryClient.invalidateQueries({ queryKey: ['ledger'] });
    queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
    queryClient.invalidateQueries({ queryKey: ['statements'] });
    queryClient.invalidateQueries({ queryKey: ['statement'] });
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

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateLedgerBody }) =>
      updateLedgerEntry(id, payload),
    onSuccess: (res) => {
      invalidateLedgerAndSummary();
      showNotification(
        'success',
        `Updated ledger row (${formatPHP(res.data.amount)}).`
      );
    },
  });

  const voidMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string }) =>
      voidLedgerEntry(id, reason),
    onSuccess: () => {
      invalidateLedgerAndSummary();
      showNotification('success', 'Ledger entry voided.');
    },
    onError: (err: unknown) => {
      const extracted = extractFinancialApiError(
        err,
        'Failed to void ledger entry.'
      );
      showNotification('error', extracted.message);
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

  // ---- Handlers ------------------------------------------------------------
  const handleOpenAdd = () => {
    setEditingRow(null);
    setEntryPreset({
      unit_id: unitFilter !== 'ALL' ? unitFilter : undefined,
      audit_month: !allMonthsMode ? auditMonth : undefined,
    });
    setIsEntryModalOpen(true);
  };

  const handleOpenAdjustment = (targetUnitId?: number, lockedMonth?: string) => {
    setEditingRow(null);
    setEntryPreset({
      unit_id:
        targetUnitId ?? (unitFilter !== 'ALL' ? unitFilter : undefined),
      adjusts_audit_month:
        lockedMonth ?? (!allMonthsMode ? `${auditMonth}-01` : '2026-10-01'),
    });
    setIsEntryModalOpen(true);
  };

  const handleSubmitEntry = async (
    payload: StoreLedgerBody | UpdateLedgerBody,
    rowId?: number
  ) => {
    if (rowId) {
      await updateMutation.mutateAsync({
        id: rowId,
        payload: payload as UpdateLedgerBody,
      });
    } else {
      await createMutation.mutateAsync(payload as StoreLedgerBody);
    }
  };

  const handleInspectBooking = async (bookingId: number) => {
    try {
      const res = await getBooking(bookingId);
      setInspectedBooking(res.data);
    } catch {
      showNotification(
        'error',
        `Booking #${bookingId} details could not be loaded.`
      );
    }
  };

  const activeFilterCount =
    (propertyFilter !== 'ALL' ? 1 : 0) +
    (unitFilter !== 'ALL' ? 1 : 0) +
    (categoryFilter !== 'ALL' ? 1 : 0) +
    (originFilter !== 'ALL' ? 1 : 0) +
    (channelFilter !== 'ALL' ? 1 : 0) +
    (hasDateRangeFilter ? 1 : 0) +
    (!isPartner && includeVoided ? 1 : 0) +
    (sort !== '-transaction_date' ? 1 : 0);

  const handleResetFilters = () => {
    setPropertyFilter('ALL');
    setUnitFilter('ALL');
    setCategoryFilter('ALL');
    setOriginFilter('ALL');
    setChannelFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setIncludeVoided(false);
    setSort('-transaction_date');
    setPage(1);
  };

  const isRowLocked = (row: LedgerRow) =>
    Boolean(lockStatusMap.get(`${row.unit_id}:${row.audit_month}`)?.is_locked);

  const selectedUnitObj = useMemo(
    () =>
      unitFilter !== 'ALL'
        ? units.find((u) => u.id === unitFilter) ?? null
        : null,
    [unitFilter, units]
  );

  const selectedPropertyObj = useMemo(
    () =>
      propertyFilter !== 'ALL'
        ? properties.find((p) => p.id === propertyFilter) ?? null
        : null,
    [propertyFilter, properties]
  );

  const selectedCategoryObj = useMemo(
    () =>
      categoryFilter !== 'ALL'
        ? categories.find((c) => c.id === categoryFilter) ?? null
        : null,
    [categoryFilter, categories]
  );

  const isSingleUnitFiltered = unitFilter !== 'ALL';

  const headerTitle = selectedUnitObj
    ? `Financial Ledger — ${selectedUnitObj.display_code}`
    : selectedPropertyObj
    ? `Financial Ledger — ${selectedPropertyObj.code}`
    : 'Financial Ledger';

  const scopeMonthLabel = allMonthsMode
    ? 'All Months'
    : auditMonth
    ? formatAuditMonthLabel(auditMonth)
    : '';

  const headerSubtitle = selectedUnitObj
    ? `${selectedUnitObj.name}${scopeMonthLabel ? ` · ${scopeMonthLabel}` : ''}`
    : selectedPropertyObj
    ? `${selectedPropertyObj.name}${scopeMonthLabel ? ` · ${scopeMonthLabel}` : ''}`
    : isPartner
    ? 'Published statement transactions for your assigned units.'
    : `Unit-level payments, utility bills, automated fees, and partner payouts${
        scopeMonthLabel ? ` · ${scopeMonthLabel}` : ''
      }.`;

  const backHref = cameFromReports
    ? `/reports${!allMonthsMode && auditMonth ? `?audit_month=${auditMonth}` : ''}`
    : '/ledger';
  const backLabel = cameFromReports
    ? 'Back to Financial Reports'
    : 'Back to Financial Statement';

  const sortLabelMap: Record<LedgerSort, string> = {
    '-transaction_date': 'Date (Newest)',
    transaction_date: 'Date (Oldest)',
    '-created_at': 'Created (Newest)',
    created_at: 'Created (Oldest)',
    '-amount': 'Amount (Highest)',
    amount: 'Amount (Lowest)',
  };

  const originFilterLabelMap: Record<LedgerOrigin, string> = {
    manual: 'Manual',
    booking: 'Airbnb / Booking Sync',
    rule: 'Auto Rule',
    adjustment: 'Adjustment',
  };

  const filterChips: { key: string; label: string; onRemove: () => void }[] = [];
  if (selectedUnitObj) {
    filterChips.push({
      key: 'unit',
      label: `Unit: ${selectedUnitObj.display_code}`,
      onRemove: () => {
        setUnitFilter('ALL');
        setPage(1);
      },
    });
  }
  if (selectedPropertyObj) {
    filterChips.push({
      key: 'property',
      label: `Property: ${selectedPropertyObj.code}`,
      onRemove: () => {
        setPropertyFilter('ALL');
        setPage(1);
      },
    });
  }
  if (!allMonthsMode && auditMonth) {
    filterChips.push({
      key: 'audit_month',
      label: `${FINANCIAL_LABELS.auditMonth}: ${formatAuditMonthShort(auditMonth)}`,
      onRemove: () => {
        setAllMonthsMode(true);
        setPage(1);
      },
    });
  }
  if (selectedCategoryObj) {
    filterChips.push({
      key: 'category',
      label: `Category: ${selectedCategoryObj.name}`,
      onRemove: () => {
        setCategoryFilter('ALL');
        setPage(1);
      },
    });
  }
  if (originFilter !== 'ALL') {
    filterChips.push({
      key: 'origin',
      label: `${FINANCIAL_LABELS.source}: ${originFilterLabelMap[originFilter]}`,
      onRemove: () => {
        setOriginFilter('ALL');
        setPage(1);
      },
    });
  }
  if (channelFilter !== 'ALL') {
    filterChips.push({
      key: 'channel',
      label: `${FINANCIAL_LABELS.channel}: ${formatChannelLabel(channelFilter)}`,
      onRemove: () => {
        setChannelFilter('ALL');
        setPage(1);
      },
    });
  }
  if (hasDateRangeFilter) {
    filterChips.push({
      key: 'date_range',
      label: `Date: ${dateFrom || '…'} to ${dateTo || '…'}`,
      onRemove: () => {
        setDateFrom('');
        setDateTo('');
      },
    });
  }
  if (!isPartner && includeVoided) {
    filterChips.push({
      key: 'voided',
      label: 'Including voided',
      onRemove: () => {
        setIncludeVoided(false);
        setPage(1);
      },
    });
  }
  if (sort !== '-transaction_date') {
    filterChips.push({
      key: 'sort',
      label: `Sort: ${sortLabelMap[sort]}`,
      onRemove: () => {
        setSort('-transaction_date');
        setPage(1);
      },
    });
  }

  const handleClearAllChips = () => {
    handleResetFilters();
    setActiveTab('ALL');
    setAllMonthsMode(true);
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
            Access denied (403): Viewing the financial ledger requires{' '}
            <span className="font-mono">view:financials</span> or{' '}
            <span className="font-mono">manage:financials</span> permission.
          </p>
        </div>
      )}

      {/* Header (dynamic scoped title & context-aware back link) */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)] truncate">
            {headerTitle}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
            {headerSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to={backHref}
            className="h-9 px-3.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="size-3.5 text-[var(--brand)]" />
            <span>{backLabel}</span>
          </Link>

          {canWriteFinancials && (
            <>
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

              {selectedUnitLockInfo?.is_locked ? (
                <button
                  type="button"
                  onClick={() => handleOpenAdjustment()}
                  className="h-9 px-4 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <History className="size-3.5" />
                  <span>Post Adjustment</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="h-9 px-4 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  <span>Add Entry</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Locked Unit-Month Banner */}
      {selectedUnitLockInfo?.is_locked && (
        <div className="shrink-0 p-3 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2 text-[var(--warn-text)]">
            <Lock className="size-4 shrink-0" />
            <span>
              <strong>{formatAuditMonthLabel(auditMonth)}</strong> is{' '}
              <strong>{selectedUnitLockInfo.statement_status}</strong> and locked for direct entries on this unit.
            </span>
          </div>
          {canWriteFinancials && (
            <button
              type="button"
              onClick={() => handleOpenAdjustment()}
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--warn-border)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
            >
              <History className="size-3.5" />
              <span>Post Adjustment in Open Month</span>
            </button>
          )}
        </div>
      )}

      {/* Toolbar: Tabs + Month Picker + Filters + Refresh */}
      <div className="shrink-0 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Treatment / Type Tabs */}
        <div
          role="tablist"
          aria-label="Ledger View Filter"
          className="inline-flex p-1 bg-[var(--bg-subtle)] rounded-xl border border-[var(--border-subtle)] text-xs font-medium overflow-x-auto self-start"
        >
          {(
            [
              { id: 'ALL', label: 'All Entries' },
              { id: 'OPERATING_INCOME', label: 'Money In' },
              { id: 'OPERATING_EXPENSE', label: 'Money Out' },
              { id: 'OWNER_SETTLEMENT', label: 'Partner Payouts' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-2xs border border-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Month Selector + Filter Popover + Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg h-10 px-1 gap-0.5 shadow-2xs">
            <button
              type="button"
              disabled={allMonthsMode}
              onClick={() => {
                setAuditMonth((m) => shiftYearMonth(m, -1));
                setPage(1);
              }}
              className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] disabled:opacity-35 cursor-pointer"
              title="Previous month"
            >
              <ChevronLeft className="size-3.5" />
            </button>
            <input
              type="month"
              value={auditMonth}
              disabled={allMonthsMode}
              onChange={(e) => {
                if (e.target.value) {
                  setAuditMonth(e.target.value);
                  setAllMonthsMode(false);
                  setPage(1);
                }
              }}
              className="h-8 px-1.5 text-xs bg-transparent text-[var(--text-primary)] font-medium tabular-nums focus:outline-none disabled:opacity-45"
            />
            <button
              type="button"
              disabled={allMonthsMode}
              onClick={() => {
                setAuditMonth((m) => shiftYearMonth(m, 1));
                setPage(1);
              }}
              className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] disabled:opacity-35 cursor-pointer"
              title="Next month"
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setAllMonthsMode((prev) => !prev);
              setPage(1);
            }}
            className={`h-10 px-3 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              allMonthsMode
                ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            All Months
          </button>

          <FilterPopover
            activeCount={activeFilterCount}
            onReset={handleResetFilters}
            title="Filters"
          >
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Property
                </label>
                <select
                  value={propertyFilter}
                  onChange={(e) => {
                    const val =
                      e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
                    setPropertyFilter(val);
                    setPage(1);
                  }}
                  className="w-full h-9 px-2.5 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
                >
                  <option value="ALL">All Properties</option>
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Unit
                </label>
                <select
                  value={unitFilter}
                  onChange={(e) => {
                    const val =
                      e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
                    setUnitFilter(val);
                    setPage(1);
                  }}
                  className="w-full h-9 px-2.5 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
                >
                  <option value="ALL">All Units</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.display_code} · {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Category
                </label>
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    const val =
                      e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
                    setCategoryFilter(val);
                    setPage(1);
                  }}
                  className="w-full h-9 px-2.5 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    {FINANCIAL_LABELS.source}
                  </label>
                  <select
                    value={originFilter}
                    onChange={(e) => {
                      setOriginFilter(e.target.value as LedgerOrigin | 'ALL');
                      setPage(1);
                    }}
                    className="w-full h-9 px-2 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
                  >
                    <option value="ALL">All Sources</option>
                    <option value="manual">Manual</option>
                    <option value="booking">Airbnb / Booking Sync</option>
                    <option value="rule">Auto Rule</option>
                    <option value="adjustment">Adjustment</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    {FINANCIAL_LABELS.channel}
                  </label>
                  <select
                    value={channelFilter}
                    onChange={(e) => {
                      setChannelFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full h-9 px-2 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
                  >
                    <option value="ALL">All Channels</option>
                    {LEDGER_CHANNEL_OPTIONS.map((ch) => (
                      <option key={ch.value} value={ch.value}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Sort Order
                </label>
                <select
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value as LedgerSort);
                    setPage(1);
                  }}
                  className="w-full h-9 px-2.5 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
                >
                  <option value="-transaction_date">Transaction Date (Newest)</option>
                  <option value="transaction_date">Transaction Date (Oldest)</option>
                  <option value="-created_at">Created At (Newest)</option>
                  <option value="created_at">Created At (Oldest)</option>
                  <option value="-amount">Amount (Highest)</option>
                  <option value="amount">Amount (Lowest)</option>
                </select>
              </div>

              {!isPartner && (
                <label className="flex items-center gap-2 pt-1 cursor-pointer select-none text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={includeVoided}
                    onChange={(e) => {
                      setIncludeVoided(e.target.checked);
                      setPage(1);
                    }}
                    className="rounded border-[var(--border-strong)] accent-[var(--cta)] cursor-pointer"
                  />
                  <span>Include voided entries</span>
                </label>
              )}
            </div>
          </FilterPopover>

          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="h-10 px-3 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] rounded-lg text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            title="Refresh ledger"
          >
            <RefreshCw
              className={`size-3.5 ${isFetching ? 'animate-spin' : ''}`}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Removable Filter Chips */}
      {filterChips.length > 0 && (
        <div className="shrink-0 flex flex-wrap items-center gap-1.5 text-xs">
          {filterChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--brand-nav-bg)] border border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] text-[11px] font-medium hover:opacity-85 transition-opacity cursor-pointer"
            >
              <span>{chip.label}</span>
              <X className="size-3 shrink-0" />
            </button>
          ))}
          {filterChips.length > 1 && (
            <button
              type="button"
              onClick={handleClearAllChips}
              className="px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>
      )}

      {/* Ledger Table */}
      <StickyHeaderTable
        tableKey="financial-ledger-table"
        wrapperClassName="flex-1 min-h-[340px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col animate-table-enter"
        bodyContainerClassName="min-h-[220px]"
        tableClassName={isSingleUnitFiltered ? 'min-w-[820px]' : 'min-w-[940px]'}
        colgroup={
          <colgroup>
            <col style={{ width: '132px' }} />
            {!isSingleUnitFiltered && <col style={{ width: '175px' }} />}
            <col style={{ width: '185px' }} />
            <col />
            <col style={{ width: '122px' }} />
            <col style={{ width: '108px' }} />
            <col style={{ width: '148px' }} />
            <col style={{ width: '52px' }} />
          </colgroup>
        }
        header={
          <tr className="text-xs font-semibold">
            <th className="py-3 px-4 whitespace-nowrap">Date</th>
            {!isSingleUnitFiltered && (
              <th className="py-3 px-4 whitespace-nowrap">Unit</th>
            )}
            <th className="py-3 px-4 whitespace-nowrap">Category</th>
            <th className="py-3 px-4 whitespace-nowrap">Description</th>
            <th className="py-3 px-4 whitespace-nowrap">{FINANCIAL_LABELS.source}</th>
            <th className="py-3 px-4 whitespace-nowrap">{FINANCIAL_LABELS.channel}</th>
            <th className="py-3 px-4 text-right whitespace-nowrap">Amount</th>
            <th className="py-3 px-4" />
          </tr>
        }
        body={
          isLoading ? (
            Array.from({ length: 6 }).map((_, idx) => (
              <tr key={idx} className="animate-pulse">
                <td className="py-3.5 px-4">
                  <div className="w-24 h-3.5 bg-[var(--bg-subtle)] rounded" />
                </td>
                {!isSingleUnitFiltered && (
                  <td className="py-3.5 px-4">
                    <div className="w-32 h-3.5 bg-[var(--bg-subtle)] rounded" />
                  </td>
                )}
                <td className="py-3.5 px-4">
                  <div className="w-28 h-3.5 bg-[var(--bg-subtle)] rounded" />
                </td>
                <td className="py-3.5 px-4">
                  <div className="w-56 h-3.5 bg-[var(--bg-hover)] rounded" />
                </td>
                <td className="py-3.5 px-4">
                  <div className="w-16 h-3.5 bg-[var(--bg-subtle)] rounded" />
                </td>
                <td className="py-3.5 px-4">
                  <div className="w-14 h-3.5 bg-[var(--bg-hover)] rounded" />
                </td>
                <td className="py-3.5 px-4 text-right">
                  <div className="w-20 h-3.5 bg-[var(--bg-subtle)] rounded ml-auto" />
                </td>
                <td className="py-3.5 px-4" />
              </tr>
            ))
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={isSingleUnitFiltered ? 7 : 8} className="py-16 px-6 text-center">
                <div className="max-w-md mx-auto space-y-3">
                  <div className="size-11 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto">
                    <Receipt className="size-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {isPartner
                        ? 'No published transactions for this month'
                        : activeFilterCount > 0 || activeTab !== 'ALL'
                        ? 'No transactions match these filters'
                        : `No transactions for ${
                            allMonthsMode
                              ? 'any month'
                              : formatAuditMonthLabel(auditMonth)
                          } yet`}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {isPartner
                        ? 'Partners only see transactions from approved or sent monthly statements.'
                        : 'No transactions for this month yet. Add a booking payment, record a utility bill, or generate monthly recurring fees.'}
                    </p>
                  </div>
                  {canWriteFinancials && (
                    <div className="pt-1 flex items-center justify-center gap-2">
                      {(activeFilterCount > 0 || activeTab !== 'ALL') && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('ALL');
                            handleResetFilters();
                          }}
                          className="h-9 px-3.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                        >
                          Reset Filters
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleOpenAdd}
                        className="h-9 px-4 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        <Plus className="size-3.5" />
                        <span>Add Entry</span>
                      </button>
                    </div>
                  )}
                </div>
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const locked = isRowLocked(row);
              const isIncome = row.type === 'income';
              const showPayoutTooltip =
                !isPartner &&
                row.type === 'income' &&
                hasPayoutMeta(row.meta);
              const isCapRow =
                row.origin === 'rule' && row.amount < 0;

              const actionItems: RowActionItem[] = [
                {
                  label: locked || row.is_voided ? 'View Entry' : 'Open & Edit',
                  icon:
                    locked || row.is_voided ? (
                      <Eye className="size-3.5" />
                    ) : (
                      <Edit2 className="size-3.5" />
                    ),
                  onClick: () => setSelectedRow(row),
                },
              ];

              if (row.booking_id) {
                actionItems.push({
                  label: `Inspect Booking #${row.booking_id}`,
                  icon: <ExternalLink className="size-3.5" />,
                  onClick: () => void handleInspectBooking(row.booking_id!),
                });
              }

              if (canWriteFinancials) {
                if (locked && !row.is_voided) {
                  actionItems.push({
                    label: 'Post Adjustment',
                    icon: <History className="size-3.5" />,
                    onClick: () =>
                      handleOpenAdjustment(row.unit_id, row.audit_month),
                  });
                }

                actionItems.push({
                  label: 'Void Entry',
                  icon: <Ban className="size-3.5" />,
                  tone: 'danger',
                  disabled: locked || row.is_voided,
                  disabledTitle: row.is_voided
                    ? 'Already voided'
                    : 'Locked month — post an adjustment instead',
                  onClick: () => setVoidingRow(row),
                });
              }

              return (
                <tr
                  key={row.id}
                  onClick={() => setSelectedRow(row)}
                  className={`transition-colors cursor-pointer ${
                    row.is_voided
                      ? 'bg-[var(--bg-subtle)]/40 opacity-60 hover:bg-[var(--bg-hover)]/60'
                      : 'hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap align-top">
                    <span className="text-[var(--text-primary)] block">
                      {row.transaction_date}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] font-sans block mt-0.5">
                      {formatAuditMonthSubline(row.audit_month)}
                    </span>
                  </td>

                  {!isSingleUnitFiltered && (
                    <td className="py-3 px-4 align-top">
                      <span className="font-mono font-medium text-[var(--brand-nav-text)] block whitespace-nowrap">
                        {row.unit?.display_code || `Unit #${row.unit_id}`}
                      </span>
                      <span className="text-[11px] text-[var(--text-secondary)] block truncate">
                        {row.unit?.name || ''}
                      </span>
                    </td>
                  )}

                  <td className="py-3 px-4 align-top">
                    <span className="font-medium text-[var(--text-primary)] block">
                      {row.category?.name || `Category #${row.category_id}`}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] block mt-0.5">
                      {formatEntryTypeLabel(row.type, row.treatment)}
                      {isCapRow ? ' · Cap credit' : ''}
                    </span>
                  </td>

                  <td className="py-3 px-4 align-top min-w-[220px]">
                    <span className="text-[var(--text-primary)] block leading-snug break-words">
                      {row.description || '—'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] mt-0.5">
                      {row.adjusts_audit_month && (
                        <Link
                          to={`/reports?audit_month=${row.adjusts_audit_month.slice(0, 7)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[var(--warn-text)] font-medium hover:underline inline-flex items-center gap-0.5"
                          title={`Open ${formatAuditMonthLabel(row.adjusts_audit_month)} statement`}
                        >
                          <span>
                            Adjusts {formatAuditMonthShort(row.adjusts_audit_month)}
                          </span>
                          <ExternalLink className="size-2.5" />
                        </Link>
                      )}
                      {row.booking_id && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleInspectBooking(row.booking_id!);
                          }}
                          className="text-[var(--brand)] font-mono hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                          title={`View booking #${row.booking_id}`}
                        >
                          <span>Booking #{row.booking_id}</span>
                        </button>
                      )}
                      {row.is_voided && (
                        <span className="text-[var(--danger-text)] font-medium">
                          Voided
                        </span>
                      )}
                      {locked && !row.is_voided && (
                        <span className="inline-flex items-center gap-0.5 text-[var(--text-muted)]">
                          <Lock className="size-2.5" />
                          <span>Locked</span>
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-4 whitespace-nowrap text-[var(--text-secondary)] align-top">
                    <div className="flex items-center gap-1.5">
                      <span>{formatSourceLabel(row)}</span>
                      {row.is_overridden && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--warn-wash)] border border-[var(--warn-border)] text-[var(--warn-text)] leading-none">
                          edited
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-4 whitespace-nowrap text-[var(--text-secondary)] align-top">
                    {formatChannelLabel(row.channel)}
                  </td>

                  <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap align-top">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <span
                        className={`font-semibold ${
                          row.is_voided
                            ? 'line-through text-[var(--text-muted)]'
                            : isIncome || isCapRow
                            ? 'text-[var(--sage-text)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {isIncome && !row.is_voided
                          ? formatPHP(row.amount, true)
                          : formatPHP(row.amount)}
                      </span>

                      {showPayoutTooltip && row.meta && (
                        <div
                          className="relative group/payout inline-flex"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--brand)] cursor-help focus:outline-none"
                            aria-label="Payout details"
                          >
                            <Info className="size-3.5" />
                          </button>

                          <div
                            role="tooltip"
                            className="pointer-events-none opacity-0 group-hover/payout:opacity-100 group-focus-within/payout:opacity-100 transition-opacity duration-150 absolute right-0 bottom-full mb-2 z-50 w-64 p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-xl text-left font-sans text-[11px] space-y-1.5"
                          >
                            <div className="font-semibold text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-1">
                              Payout Details (Beds24 Net Posted)
                            </div>
                            {row.meta.price !== undefined && row.meta.price !== null && (
                              <div className="flex justify-between">
                                <span className="text-[var(--text-secondary)]">Net Price:</span>
                                <span className="font-mono font-medium text-[var(--text-primary)]">
                                  {formatPHP(row.meta.price)}
                                </span>
                              </div>
                            )}
                            {row.meta.commission !== undefined &&
                              row.meta.commission !== null && (
                                <div className="flex justify-between">
                                  <span className="text-[var(--text-secondary)]">Commission:</span>
                                  <span className="font-mono text-[var(--text-primary)]">
                                    {formatPHP(row.meta.commission)}
                                  </span>
                                </div>
                              )}
                            {row.meta.price_plus_commission !== undefined &&
                              row.meta.price_plus_commission !== null && (
                                <div className="flex justify-between">
                                  <span className="text-[var(--text-secondary)]">
                                    Price + Commission:
                                  </span>
                                  <span className="font-mono text-[var(--text-primary)]">
                                    {formatPHP(row.meta.price_plus_commission)}
                                  </span>
                                </div>
                              )}
                            {row.meta.beds24_booking_id && (
                              <div className="flex justify-between pt-1 border-t border-[var(--border-subtle)]">
                                <span className="text-[var(--text-secondary)]">Beds24 ID:</span>
                                <span className="font-mono text-[var(--text-primary)]">
                                  {String(row.meta.beds24_booking_id)}
                                </span>
                              </div>
                            )}
                            {row.meta.beds24_modified_time && (
                              <div className="flex justify-between">
                                <span className="text-[var(--text-secondary)]">Modified:</span>
                                <span className="font-mono text-[var(--text-muted)]">
                                  {String(row.meta.beds24_modified_time)
                                    .slice(0, 16)
                                    .replace('T', ' ')}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {row.quantity > 1 && (
                      <span className="block text-[10.5px] text-[var(--text-muted)] tabular-nums mt-0.5">
                        {formatPHP(row.unit_amount)} × {row.quantity}
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-4 text-right">
                    <RowActionMenu items={actionItems} />
                  </td>
                </tr>
              );
            })
          )
        }
        footer={
          meta && (
            <TablePaginationFooter
              from={meta.from}
              to={meta.to}
              total={meta.total}
              currentPage={meta.current_page}
              lastPage={meta.last_page}
              perPage={meta.per_page}
              onPageChange={setPage}
              onPerPageChange={(nextPer) => {
                setPerPage(nextPer);
                setPage(1);
              }}
              perPageOptions={[25, 50, 100, 200]}
            />
          )
        }
      />

      {/* Modals */}
      {isEntryModalOpen && (
        <LedgerEntryModal
          key={
            editingRow
              ? `edit-${editingRow.id}`
              : `create-${entryPreset?.unit_id ?? 'any'}-${entryPreset?.category_id ?? 'any'}-${entryPreset?.adjusts_audit_month ?? 'std'}-${entryPreset?.audit_month ?? 'cur'}`
          }
          isOpen={isEntryModalOpen}
          onClose={() => {
            setIsEntryModalOpen(false);
            setEditingRow(null);
            setEntryPreset(null);
          }}
          editingRow={editingRow}
          preset={entryPreset}
          units={units}
          categories={categories}
          onSubmit={handleSubmitEntry}
        />
      )}

      {isBulkModalOpen && (
        <BulkLedgerModal
          key={`bulk-${unitFilter}-${auditMonth}`}
          isOpen={isBulkModalOpen}
          onClose={() => setIsBulkModalOpen(false)}
          units={units}
          categories={categories}
          defaultUnitId={unitFilter !== 'ALL' ? unitFilter : undefined}
          defaultAuditMonth={!allMonthsMode ? auditMonth : undefined}
          onSubmit={async (payload) => {
            await bulkMutation.mutateAsync(payload);
          }}
        />
      )}

      {isGenerateModalOpen && (
        <GenerateMonthlyModal
          key={`gen-${auditMonth}-${unitFilter}`}
          isOpen={isGenerateModalOpen}
          onClose={() => setIsGenerateModalOpen(false)}
          units={units}
          defaultAuditMonth={!allMonthsMode ? auditMonth : undefined}
          defaultUnitId={unitFilter !== 'ALL' ? unitFilter : undefined}
          onGenerate={(payload) => generateMonthlyMutation.mutateAsync(payload)}
        />
      )}

      <VoidLedgerModal
        row={voidingRow}
        onClose={() => setVoidingRow(null)}
        onConfirmVoid={async (id, reason) => {
          await voidMutation.mutateAsync({ id, reason });
        }}
      />

      <LedgerEntryDrawer
        key={selectedRow ? `drawer-${selectedRow.id}-${selectedRow.amount}` : 'drawer-closed'}
        row={selectedRow}
        onClose={() => setSelectedRow(null)}
        canWrite={canWriteFinancials}
        isLocked={selectedRow ? isRowLocked(selectedRow) : false}
        isPartner={isPartner}
        onSave={async (id, payload) => {
          await updateMutation.mutateAsync({ id, payload });
        }}
        onVoid={async (id, reason) => {
          await voidMutation.mutateAsync({ id, reason });
        }}
        onPostAdjustment={(unitId, lockedMonth) =>
          handleOpenAdjustment(unitId, lockedMonth)
        }
        onInspectBooking={(bookingId) => void handleInspectBooking(bookingId)}
      />

      <BookingDetailDrawer
        booking={inspectedBooking}
        isOpen={Boolean(inspectedBooking)}
        onClose={() => setInspectedBooking(null)}
        onBookingUpdated={(updated) => {
          setInspectedBooking(updated);
          invalidateLedgerAndSummary();
        }}
        onBookingCanceled={() => {
          setInspectedBooking(null);
          invalidateLedgerAndSummary();
        }}
      />
    </div>
  );
}