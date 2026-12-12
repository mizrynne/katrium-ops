import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query';
import {
  Receipt,
  SlidersHorizontal,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Lock,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  FileBarChart2,
  Eye,
  History,
  X,
  FilePlus2,
  ExternalLink,
  Send,
  RotateCcw,
  FileDown,
  Loader2,
  CheckSquare,
} from 'lucide-react';
import { useAuthStore } from '@/stores/use-auth-store';
import { fetchProperties } from '@/features/properties/api';
import { listUnits } from '@/features/units/api';
import { fetchUsers } from '@/features/users/api';
import { listTransactionCategories } from '@/features/financials/api';
import {
  getFinancialSummary,
  listLedger,
  createLedgerEntry,
} from '@/features/financials/ledger-api';
import {
  listStatements,
  generateStatements,
  approveStatement,
  approveStatementsBatch,
  reopenStatement,
  sendStatements,
  getStatementPdfUrl,
} from '@/features/financials/statement-api';
import {
  STATEMENT_STATUS_LABELS,
  formatAuditMonthLabel,
  formatPHP,
  getCurrentYearMonth,
  type StoreLedgerBody,
  type UnitFinancialSummary,
  type UpdateLedgerBody,
} from '@/features/financials/ledger-types';
import {
  extractStatementApiError,
  type ApproveBatchResponse,
  type GenerateStatementsBody,
  type SendStatementsBody,
  type Statement,
  type StatementStatus,
} from '@/features/financials/statement-types';
import type { Property } from '@/types/property.types';
import type { Unit } from '@/types/unit.types';
import { StickyHeaderTable } from '@/components/ui/sticky-header-table';
import { TablePaginationFooter } from '@/components/ui/table-pagination-footer';
import { FilterPopover } from '@/components/ui/filter-popover';
import { RowActionMenu, type RowActionItem } from '@/components/ui/row-action-menu';
import { StatementDetailDrawer } from '@/features/financials/components/statement-detail-drawer';
import { UnitStatementDrawer } from '@/features/financials/components/unit-statement-drawer';
import { GenerateStatementsModal } from '@/features/financials/components/generate-statements-modal';
import { SendStatementsModal } from '@/features/financials/components/send-statements-modal';
import { ReopenStatementModal } from '@/features/financials/components/reopen-statement-modal';
import {
  LedgerEntryModal,
  type LedgerEntryPreset,
} from '@/features/financials/components/ledger-entry-modal';

function shiftYearMonth(ym: string, deltaMonths: number): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return '2026-11';
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function openExternalUrlSafely(url: string): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

type ViewTab = 'statements' | 'live_summary';

export default function FinancialReports() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const { user } = useAuthStore();

  const isSuperadmin = Boolean(user?.roles.includes('Superadmin'));
  const isPartner = Boolean(user?.roles.includes('Partner')) && !isSuperadmin;
  const canManageFinancials =
    !isPartner &&
    (isSuperadmin || Boolean(user?.permissions.includes('manage:financials')));
  const canApproveFinancials =
    !isPartner &&
    (isSuperadmin || Boolean(user?.permissions.includes('approve:financials')));
  const canFetchUsers =
    !isPartner &&
    (isSuperadmin || Boolean(user?.permissions.includes('manage:users')));

  const urlMonth = searchParams.get('audit_month');
  const initialAuditMonth =
    urlMonth && /^\d{4}-\d{2}/.test(urlMonth)
      ? urlMonth.slice(0, 7)
      : '2026-11';

  const currentOpenMonth = getCurrentYearMonth();

  // ---- View Tab & Filters --------------------------------------------------
  const [activeTab, setActiveTab] = useState<ViewTab>('statements');
  const effectiveTab: ViewTab = isPartner ? 'statements' : activeTab;

  const [auditMonth, setAuditMonth] = useState<string>(initialAuditMonth);
  const [statusFilter, setStatusFilter] = useState<StatementStatus | 'ALL'>(
    'ALL'
  );
  const [propertyFilter, setPropertyFilter] = useState<number | 'ALL'>('ALL');
  const [unitFilter, setUnitFilter] = useState<number | 'ALL'>('ALL');
  const [partnerFilter, setPartnerFilter] = useState<number | 'ALL'>('ALL');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(50);

  // ---- Drawers, Selection & Modals -----------------------------------------
  const [selectedStatementId, setSelectedStatementId] = useState<number | null>(
    null
  );
  const [selectedLiveUnitId, setSelectedLiveUnitId] = useState<number | null>(
    null
  );
  const [selectedBatchIds, setSelectedBatchIds] = useState<number[]>([]);
  const [reopeningStatement, setReopeningStatement] =
    useState<Statement | null>(null);

  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [entryPreset, setEntryPreset] = useState<LedgerEntryPreset | null>(
    null
  );
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);

  const [batchSummary, setBatchSummary] = useState<
    ApproveBatchResponse['data'] | null
  >(null);

  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    window.setTimeout(() => {
      setNotification((curr) => (curr?.message === message ? null : curr));
    }, 6000);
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

  const { data: usersData } = useQuery({
    queryKey: ['users', 'partners-filter'],
    queryFn: () => fetchUsers({ per_page: 100 }),
    enabled: canFetchUsers,
  });

  const properties: Property[] = propertiesData?.data ?? [];
  const units: Unit[] = useMemo(
    () => (unitsData?.data ?? []) as unknown as Unit[],
    [unitsData?.data]
  );
  const categories = categoriesData?.data ?? [];
  const partnerUsers = useMemo(
    () => (usersData?.data ?? []).filter((u) => u.roles.includes('Partner')),
    [usersData?.data]
  );

  // ---- Statements Query (Primary Audit Review) -----------------------------
  const statementsParams = useMemo(
    () => ({
      audit_month: auditMonth,
      ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      ...(propertyFilter !== 'ALL' ? { property_id: propertyFilter } : {}),
      ...(unitFilter !== 'ALL' ? { unit_id: unitFilter } : {}),
      ...(!isPartner && partnerFilter !== 'ALL'
        ? { partner_id: partnerFilter }
        : {}),
      per_page: perPage,
      page,
    }),
    [
      auditMonth,
      statusFilter,
      propertyFilter,
      unitFilter,
      isPartner,
      partnerFilter,
      perPage,
      page,
    ]
  );

  const {
    data: statementsResponse,
    isLoading: isStatementsLoading,
    isFetching: isStatementsFetching,
    error: statementsError,
    refetch: refetchStatements,
  } = useQuery({
    queryKey: ['statements', statementsParams],
    queryFn: () => listStatements(statementsParams),
    placeholderData: keepPreviousData,
    enabled: effectiveTab === 'statements',
    refetchInterval: (query) => {
      const rows = query.state.data?.data ?? [];
      const hasPendingPdf = rows.some(
        (r) => r.status !== 'draft' && !r.pdf_available
      );
      return hasPendingPdf ? 2500 : false;
    },
  });

  // ---- Live Financial Summary Query (Secondary Tab for Current Open Month) -
  const summaryParams = useMemo(
    () => ({
      audit_month: auditMonth,
      ...(propertyFilter !== 'ALL' ? { property_id: propertyFilter } : {}),
      ...(unitFilter !== 'ALL' ? { unit_id: unitFilter } : {}),
      ...(!isPartner && partnerFilter !== 'ALL'
        ? { partner_id: partnerFilter }
        : {}),
    }),
    [auditMonth, propertyFilter, unitFilter, isPartner, partnerFilter]
  );

  const {
    data: summaryResponse,
    isLoading: isSummaryLoading,
    isFetching: isSummaryFetching,
    error: summaryError,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: ['financial-summary', summaryParams],
    queryFn: () => getFinancialSummary(summaryParams),
    placeholderData: keepPreviousData,
    enabled: effectiveTab === 'live_summary',
  });

  // ---- Adjustments Alerts --------------------------------------------------
  const { data: viewedMonthAdjustmentsData } = useQuery({
    queryKey: ['ledger', 'adjustments-alert', auditMonth],
    queryFn: () =>
      listLedger({
        origin: 'adjustment',
        audit_month: auditMonth,
        per_page: 50,
      }),
    enabled: !isPartner,
  });

  const { data: openMonthAdjustmentsData } = useQuery({
    queryKey: ['ledger', 'adjustments-alert', currentOpenMonth],
    queryFn: () =>
      listLedger({
        origin: 'adjustment',
        audit_month: currentOpenMonth,
        per_page: 50,
      }),
    enabled: !isPartner && auditMonth !== currentOpenMonth,
  });

  const activeAlertMonth =
    (viewedMonthAdjustmentsData?.data?.length ?? 0) > 0
      ? auditMonth
      : currentOpenMonth;
  const activeAdjustments =
    (viewedMonthAdjustmentsData?.data?.length ?? 0) > 0
      ? viewedMonthAdjustmentsData?.data ?? []
      : openMonthAdjustmentsData?.data ?? [];

  const statements: Statement[] = useMemo(
    () => statementsResponse?.data ?? [],
    [statementsResponse?.data]
  );
  const statementsMeta = statementsResponse?.meta;

  const summaries: UnitFinancialSummary[] = useMemo(
    () => summaryResponse?.data ?? [],
    [summaryResponse?.data]
  );
  const summaryTotals = summaryResponse?.totals;

  const activeLiveDrawerSummary = useMemo(() => {
    if (selectedLiveUnitId === null) return null;
    return summaries.find((s) => s.unit.id === selectedLiveUnitId) ?? null;
  }, [summaries, selectedLiveUnitId]);

  // Compute totals strip for visible statements page
  const statementTotals = useMemo(() => {
    return statements.reduce(
      (acc, s) => {
        acc.units_count += 1;
        acc.check_ins += s.check_ins ?? 0;
        acc.nights += s.nights ?? 0;
        acc.income += s.gross_income ?? 0;
        acc.expenses += s.total_expenses ?? 0;
        acc.net_profit += s.net_profit ?? 0;
        acc.partner_share += s.partner_share ?? 0;
        acc.km_share += s.km_share ?? 0;
        acc.remittance += s.remittance ?? 0;
        return acc;
      },
      {
        units_count: 0,
        check_ins: 0,
        nights: 0,
        income: 0,
        expenses: 0,
        net_profit: 0,
        partner_share: 0,
        km_share: 0,
        remittance: 0,
      }
    );
  }, [statements]);

  const activeTotals =
    effectiveTab === 'statements' ? statementTotals : summaryTotals;
  const totalsRemittanceNegative = (activeTotals?.remittance ?? 0) < 0;

  const activeError =
    effectiveTab === 'statements' ? statementsError : summaryError;
  const isForbidden =
    (activeError as { response?: { status?: number } } | null)?.response
      ?.status === 403;

  // Eligible drafts for batch approval
  const approvableDrafts = useMemo(
    () => statements.filter((s) => s.status === 'draft' && Boolean(s.can_approve)),
    [statements]
  );

  const selectedApprovableStatements = useMemo(() => {
    const idSet = new Set(selectedBatchIds);
    return approvableDrafts.filter((s) => idSet.has(s.id));
  }, [approvableDrafts, selectedBatchIds]);

  const batchTargets =
    selectedApprovableStatements.length > 0
      ? selectedApprovableStatements
      : approvableDrafts;

  // ---- Mutations -----------------------------------------------------------
  const createEntryMutation = useMutation({
    mutationFn: (payload: StoreLedgerBody) => createLedgerEntry(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['statements'] });
      queryClient.invalidateQueries({ queryKey: ['statement'] });
      queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
      queryClient.invalidateQueries({ queryKey: ['ledger'] });
      showNotification(
        'success',
        `Posted ${res.data.category?.name ?? 'entry'} (${formatPHP(res.data.amount)}).`
      );
    },
  });

  const generateStatementsMutation = useMutation({
    mutationFn: (payload: GenerateStatementsBody) => generateStatements(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['statements'] });
      queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
      queryClient.invalidateQueries({ queryKey: ['ledger'] });
      const d = res.data;
      showNotification(
        'success',
        `Statements for ${formatAuditMonthLabel(d.audit_month)}: ${d.created} created, ${d.existing} existing, ${d.skipped_empty} skipped.`
      );
    },
  });

  const approveSingleMutation = useMutation({
    mutationFn: ({
      statementId,
      expectedNetProfit,
    }: {
      statementId: number;
      expectedNetProfit: number;
    }) =>
      approveStatement(statementId, { expected_net_profit: expectedNetProfit }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['statements'] });
      queryClient.invalidateQueries({ queryKey: ['statement', res.data.id] });
      queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
      queryClient.invalidateQueries({ queryKey: ['ledger'] });
      setSelectedBatchIds((prev) => prev.filter((id) => id !== res.data.id));
      showNotification(
        'success',
        `Approved ${res.data.unit?.display_code ?? `Statement #${res.data.id}`} for ${formatAuditMonthLabel(res.data.audit_month)}. Preparing PDF…`
      );
    },
  });

  const approveBatchMutation = useMutation({
    mutationFn: (items: { statement_id: number; expected_net_profit: number }[]) =>
      approveStatementsBatch({ items }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['statements'] });
      queryClient.invalidateQueries({ queryKey: ['statement'] });
      queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
      queryClient.invalidateQueries({ queryKey: ['ledger'] });
      setSelectedBatchIds([]);
      setBatchSummary(res.data);

      if (res.data.failed === 0) {
        showNotification(
          'success',
          `Batch approved ${res.data.approved} statement${res.data.approved === 1 ? '' : 's'}. Preparing PDFs…`
        );
      } else {
        showNotification(
          'error',
          `Batch finished: ${res.data.approved} approved, ${res.data.failed} failed. Review flagged rows below.`
        );
      }
    },
    onError: (err: unknown) => {
      const extracted = extractStatementApiError(
        err,
        'Batch approval failed.'
      );
      showNotification('error', extracted.message);
    },
  });

  const reopenMutation = useMutation({
    mutationFn: ({
      statementId,
      reason,
    }: {
      statementId: number;
      reason: string;
    }) => reopenStatement(statementId, { reason }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['statements'] });
      queryClient.invalidateQueries({ queryKey: ['statement', res.data.id] });
      queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
      queryClient.invalidateQueries({ queryKey: ['ledger'] });
      showNotification(
        'success',
        `Reopened ${res.data.unit?.display_code ?? `Statement #${res.data.id}`} back to Draft.`
      );
    },
  });

  const sendStatementsMutation = useMutation({
    mutationFn: (payload: SendStatementsBody) => sendStatements(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['statements'] });
      queryClient.invalidateQueries({ queryKey: ['statement'] });
      queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
      const d = res.data;
      showNotification(
        'success',
        `Queued ${d.statements_queued} statement${d.statements_queued === 1 ? '' : 's'} across ${d.partners_queued} partner${d.partners_queued === 1 ? '' : 's'}.`
      );
    },
  });

  // ---- Handlers ------------------------------------------------------------
  const handleEnterMissingCategory = (
    unitId: number,
    targetAuditMonth: string,
    categoryId: number
  ) => {
    const ym = targetAuditMonth.slice(0, 7);
    setEntryPreset({
      unit_id: unitId,
      category_id: categoryId,
      audit_month: ym,
      transaction_date: `${ym}-28`,
    });
    setIsEntryModalOpen(true);
  };

  const handlePostAdjustment = (unitId: number, lockedAuditMonth: string) => {
    setEntryPreset({
      unit_id: unitId,
      adjusts_audit_month: lockedAuditMonth,
    });
    setIsEntryModalOpen(true);
  };

  const handleSubmitEntry = async (
    payload: StoreLedgerBody | UpdateLedgerBody
  ) => {
    await createEntryMutation.mutateAsync(payload as StoreLedgerBody);
  };

  const handleRowApprove = async (stmt: Statement) => {
    if (stmt.net_profit === null) return;
    try {
      await approveSingleMutation.mutateAsync({
        statementId: stmt.id,
        expectedNetProfit: stmt.net_profit,
      });
    } catch (err: unknown) {
      const extracted = extractStatementApiError(
        err,
        'Unable to approve statement.'
      );
      if (extracted.code === 'statement_changed') {
        queryClient.invalidateQueries({ queryKey: ['statements'] });
        showNotification(
          'error',
          `${stmt.unit?.display_code ?? 'Statement'} figures changed while waiting for approval. Totals have been refreshed — open the statement to confirm.`
        );
      } else {
        showNotification('error', extracted.message);
      }
    }
  };

  const handleBatchApprove = () => {
    if (batchTargets.length === 0) return;
    setBatchSummary(null);
    approveBatchMutation.mutate(
      batchTargets.map((s) => ({
        statement_id: s.id,
        expected_net_profit: s.net_profit ?? 0,
      }))
    );
  };

  const handleOpenRowPdf = async (stmt: Statement) => {
    try {
      const res = await getStatementPdfUrl(stmt.id);
      openExternalUrlSafely(res.data.url);
    } catch (err: unknown) {
      const extracted = extractStatementApiError(
        err,
        'Unable to open statement PDF.'
      );
      showNotification('error', extracted.message);
      if (extracted.code === 'pdf_pending') {
        void refetchStatements();
      }
    }
  };

  const handleRetrySend = async (targetMonth: string, partnerId?: number) => {
    await sendStatementsMutation.mutateAsync({
      audit_month: targetMonth,
      ...(partnerId !== undefined ? { partner_id: partnerId } : {}),
    });
  };

  const toggleSelectBatchId = (id: number) => {
    setSelectedBatchIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const allApprovableSelected =
    approvableDrafts.length > 0 &&
    approvableDrafts.every((s) => selectedBatchIds.includes(s.id));

  const toggleSelectAllApprovable = () => {
    if (allApprovableSelected) {
      setSelectedBatchIds([]);
    } else {
      setSelectedBatchIds(approvableDrafts.map((s) => s.id));
    }
  };

  const activeFilterCount =
    (statusFilter !== 'ALL' ? 1 : 0) +
    (propertyFilter !== 'ALL' ? 1 : 0) +
    (unitFilter !== 'ALL' ? 1 : 0) +
    (!isPartner && partnerFilter !== 'ALL' ? 1 : 0);

  const handleResetFilters = () => {
    setStatusFilter('ALL');
    setPropertyFilter('ALL');
    setUnitFilter('ALL');
    setPartnerFilter('ALL');
    setPage(1);
  };

  const isLoading =
    effectiveTab === 'statements' ? isStatementsLoading : isSummaryLoading;
  const isFetching =
    effectiveTab === 'statements' ? isStatementsFetching : isSummaryFetching;

  const partnerStatusLabel = (status: StatementStatus): string => {
    if (status === 'approved') return isPartner ? 'Ready' : 'Approved';
    if (status === 'sent') return 'Sent';
    return 'Draft';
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

      {/* Batch Failure Details (e.g., 409 statement_changed without silent retry) */}
      {batchSummary && batchSummary.failed > 0 && (
        <div className="shrink-0 p-3.5 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)] text-[var(--warn-text)] text-xs space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="size-4 shrink-0" />
              <span>
                {batchSummary.failed} statement
                {batchSummary.failed === 1 ? '' : 's'} could not be approved in batch
              </span>
            </div>
            <button
              type="button"
              onClick={() => setBatchSummary(null)}
              className="p-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <ul className="space-y-1 text-[11px] opacity-95">
            {batchSummary.results
              .filter((r) => r.status === 'failed')
              .map((r) => {
                if (r.status !== 'failed') return null;
                const matched = statements.find((s) => s.id === r.statement_id);
                return (
                  <li key={r.statement_id} className="flex items-center justify-between gap-3">
                    <span>
                      <strong>
                        {matched?.unit?.display_code ?? `Statement #${r.statement_id}`}
                      </strong>
                      : {r.message}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedStatementId(r.statement_id)}
                      className="underline font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Inspect
                    </button>
                  </li>
                );
              })}
          </ul>
        </div>
      )}

      {isForbidden && (
        <div className="shrink-0 p-3.5 rounded-xl border bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)] flex items-start gap-2.5">
          <ShieldAlert className="size-4 shrink-0 mt-0.5" />
          <p className="text-xs font-medium">
            Access denied (403): Viewing financial statements requires{' '}
            <span className="font-mono">view:financials</span> or{' '}
            <span className="font-mono">manage:financials</span> permission.
          </p>
        </div>
      )}

      {/* Open-Month Adjustments Alert */}
      {!isPartner && activeAdjustments.length > 0 && (
        <div className="shrink-0 p-3.5 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-[var(--warn-text)] min-w-0">
            <History className="size-4 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="font-semibold block">
                {activeAdjustments.length} post-approval adjustment
                {activeAdjustments.length === 1 ? '' : 's'} queued in{' '}
                {formatAuditMonthLabel(activeAlertMonth)}
              </span>
              <span className="text-[11px] opacity-90 block truncate">
                {activeAdjustments
                  .slice(0, 2)
                  .map(
                    (a) =>
                      `${a.unit?.display_code || `Unit #${a.unit_id}`}: ${
                        a.description || a.category?.name || 'Adjustment'
                      } (${formatPHP(a.amount)})`
                  )
                  .join(' · ')}
              </span>
            </div>
          </div>

          <Link
            to={`/ledger?origin=adjustment&audit_month=${activeAlertMonth}`}
            className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--warn-border)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>Review Adjustments</span>
            <ExternalLink className="size-3" />
          </Link>
        </div>
      )}

      {/* Header & Controls */}
      <div className="shrink-0 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 sm:gap-5">
          <div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
              {isPartner ? 'Owner Statements' : 'Statements & Audit Review'}
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {isPartner
                ? `Published statements and PDF downloads for ${formatAuditMonthLabel(auditMonth)}.`
                : `Generate, audit, approve, and dispatch owner statements for ${formatAuditMonthLabel(auditMonth)}.`}
            </p>
          </div>

          {!isPartner && (
            <div className="inline-flex rounded-lg bg-[var(--bg-subtle)] p-0.5 border border-[var(--border-subtle)] self-start">
              <button
                type="button"
                onClick={() => setActiveTab('statements')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  effectiveTab === 'statements'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Statements
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('live_summary')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  effectiveTab === 'live_summary'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Live Summary
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Month Stepper */}
          <div className="inline-flex items-center bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg h-9 px-1 gap-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => {
                setAuditMonth((m) => shiftYearMonth(m, -1));
                setSelectedBatchIds([]);
                setPage(1);
              }}
              className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
              title="Previous month"
            >
              <ChevronLeft className="size-3.5" />
            </button>
            <input
              type="month"
              value={auditMonth}
              onChange={(e) => {
                if (e.target.value) {
                  setAuditMonth(e.target.value);
                  setSelectedBatchIds([]);
                  setPage(1);
                }
              }}
              className="h-7 px-1.5 text-xs bg-transparent text-[var(--text-primary)] font-medium tabular-nums focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setAuditMonth((m) => shiftYearMonth(m, 1));
                setSelectedBatchIds([]);
                setPage(1);
              }}
              className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
              title="Next month"
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>

          <FilterPopover
            activeCount={activeFilterCount}
            onReset={handleResetFilters}
            title="Filters"
          >
            <div className="space-y-3 text-xs">
              {effectiveTab === 'statements' && (
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    Status
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(
                        e.target.value as StatementStatus | 'ALL'
                      );
                      setPage(1);
                    }}
                    className="w-full h-9 px-2.5 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
                  >
                    <option value="ALL">All Statuses</option>
                    {!isPartner && <option value="draft">Draft</option>}
                    <option value="approved">
                      {isPartner ? 'Ready' : 'Approved'}
                    </option>
                    <option value="sent">Sent</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Property
                </label>
                <select
                  value={propertyFilter}
                  onChange={(e) => {
                    setPropertyFilter(
                      e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
                    );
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
                    setUnitFilter(
                      e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
                    );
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

              {!isPartner && partnerUsers.length > 0 && (
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    Unit Owner (Partner)
                  </label>
                  <select
                    value={partnerFilter}
                    onChange={(e) => {
                      setPartnerFilter(
                        e.target.value === 'ALL'
                          ? 'ALL'
                          : Number(e.target.value)
                      );
                      setPage(1);
                    }}
                    className="w-full h-9 px-2.5 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
                  >
                    <option value="ALL">All Partners</option>
                    {partnerUsers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </FilterPopover>

          {canManageFinancials && (
            <button
              type="button"
              onClick={() => setIsGenerateModalOpen(true)}
              className="h-9 px-3.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <FilePlus2 className="size-3.5 text-[var(--brand)]" />
              <span>Generate</span>
            </button>
          )}

          {effectiveTab === 'statements' &&
            canApproveFinancials &&
            approvableDrafts.length > 0 && (
              <button
                type="button"
                onClick={handleBatchApprove}
                disabled={approveBatchMutation.isPending}
                className="h-9 px-3.5 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60"
              >
                <CheckSquare className="size-3.5" />
                <span>
                  {approveBatchMutation.isPending
                    ? 'Approving...'
                    : selectedApprovableStatements.length > 0
                    ? `Approve Selected (${selectedApprovableStatements.length})`
                    : `Approve Ready (${approvableDrafts.length})`}
                </span>
              </button>
            )}

          {canApproveFinancials && (
            <button
              type="button"
              onClick={() => setIsSendModalOpen(true)}
              className="h-9 px-3.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Send className="size-3.5 text-[var(--sage-text)]" />
              <span>Send</span>
            </button>
          )}

          <Link
            to={`/ledger?audit_month=${auditMonth}`}
            className="h-9 px-3.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Receipt className="size-3.5 text-[var(--brand)]" />
            <span>Ledger</span>
          </Link>

          {canManageFinancials && (
            <Link
              to="/financial-rules"
              className="h-9 px-3.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <SlidersHorizontal className="size-3.5 text-[var(--brand)]" />
              <span>Rules</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() =>
              void (effectiveTab === 'statements'
                ? refetchStatements()
                : refetchSummary())
            }
            disabled={isFetching}
            className="h-9 px-3 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] rounded-lg text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            title="Refresh"
          >
            <RefreshCw
              className={`size-3.5 ${isFetching ? 'animate-spin' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Portfolio Totals Strip */}
      {activeTotals && (
        <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
              Units &amp; Stays
            </span>
            <span className="font-serif text-lg font-semibold text-[var(--text-primary)] tabular-nums mt-0.5 block">
              {activeTotals.units_count} unit
              {activeTotals.units_count === 1 ? '' : 's'}
            </span>
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {activeTotals.check_ins} check-ins · {activeTotals.nights} nights
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
              Gross Income
            </span>
            <span className="font-serif text-lg font-semibold text-[var(--sage-text)] tabular-nums mt-0.5 block">
              {formatPHP(activeTotals.income)}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
              Expenses
            </span>
            <span className="font-serif text-lg font-semibold text-[var(--text-primary)] tabular-nums mt-0.5 block">
              {formatPHP(activeTotals.expenses)}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
              Net Profit
            </span>
            <span className="font-serif text-lg font-semibold text-[var(--text-primary)] tabular-nums mt-0.5 block">
              {formatPHP(activeTotals.net_profit)}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
              Owner Share
            </span>
            <span className="font-serif text-lg font-semibold text-[var(--text-primary)] tabular-nums mt-0.5 block">
              {formatPHP(activeTotals.partner_share)}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
              KM Share
            </span>
            <span className="font-serif text-lg font-semibold text-[var(--text-primary)] tabular-nums mt-0.5 block">
              {formatPHP(activeTotals.km_share)}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] col-span-2 sm:col-span-1">
            <span
              className={`text-[11px] font-medium block ${
                totalsRemittanceNegative
                  ? 'text-[var(--danger-text)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {totalsRemittanceNegative
                ? 'Balance Due from Owners'
                : 'Total Remittance'}
            </span>
            <span
              className={`font-serif text-lg font-semibold tabular-nums mt-0.5 block ${
                totalsRemittanceNegative
                  ? 'text-[var(--danger-text)]'
                  : 'text-[var(--brand-nav-text)]'
              }`}
            >
              {formatPHP(activeTotals.remittance)}
            </span>
          </div>
        </div>
      )}

      {/* Primary Statements Audit Review Table */}
      {effectiveTab === 'statements' ? (
        <StickyHeaderTable
          tableKey="financial-statements-table"
          wrapperClassName="flex-1 min-h-[320px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col animate-table-enter"
          bodyContainerClassName="min-h-[220px]"
          tableClassName="min-w-[1040px]"
          colgroup={
            <colgroup>
              {canApproveFinancials && <col style={{ width: '42px' }} />}
              <col />
              <col style={{ width: '165px' }} />
              <col style={{ width: '110px' }} />
              <col style={{ width: '125px' }} />
              <col style={{ width: '125px' }} />
              <col style={{ width: '125px' }} />
              <col style={{ width: '125px' }} />
              <col style={{ width: '120px' }} />
              <col style={{ width: '155px' }} />
              <col style={{ width: '56px' }} />
            </colgroup>
          }
          header={
            <tr className="text-xs font-semibold">
              {canApproveFinancials && (
                <th
                  className="py-3 pl-4 pr-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    checked={allApprovableSelected}
                    disabled={approvableDrafts.length === 0}
                    onChange={toggleSelectAllApprovable}
                    title={
                      approvableDrafts.length > 0
                        ? 'Select all ready drafts'
                        : 'No ready drafts on this page'
                    }
                    className="rounded border-[var(--border-strong)] text-[var(--cta)] focus:ring-[var(--cta)] cursor-pointer disabled:opacity-40"
                  />
                </th>
              )}
              <th className="py-3 px-4 whitespace-nowrap">Unit</th>
              <th className="py-3 px-4 whitespace-nowrap">Status</th>
              <th className="py-3 px-4 whitespace-nowrap">Stays</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Income</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">
                Expenses
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap">
                Net Profit
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap">
                Owner Share
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap">
                KM Share
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap">
                Remittance
              </th>
              <th className="py-3 px-4" />
            </tr>
          }
          body={
            isLoading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  {canApproveFinancials && <td className="py-3.5 pl-4 pr-1" />}
                  <td className="py-3.5 px-4">
                    <div className="w-40 h-3.5 bg-[var(--bg-subtle)] rounded" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="w-24 h-3.5 bg-[var(--bg-subtle)] rounded" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="w-20 h-3.5 bg-[var(--bg-hover)] rounded" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="w-20 h-3.5 bg-[var(--bg-subtle)] rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="w-20 h-3.5 bg-[var(--bg-hover)] rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="w-20 h-3.5 bg-[var(--bg-subtle)] rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="w-20 h-3.5 bg-[var(--bg-hover)] rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="w-20 h-3.5 bg-[var(--bg-hover)] rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="w-24 h-3.5 bg-[var(--bg-subtle)] rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4" />
                </tr>
              ))
            ) : statements.length === 0 ? (
              <tr>
                <td
                  colSpan={canApproveFinancials ? 11 : 10}
                  className="py-14 px-6 text-center"
                >
                  <div className="max-w-md mx-auto space-y-2.5">
                    <FileBarChart2 className="size-8 mx-auto text-[var(--text-muted)]" />
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      No statements generated for {formatAuditMonthLabel(auditMonth)}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {isPartner
                        ? 'Statements appear here once they are ready or sent for that reporting month.'
                        : auditMonth >= currentOpenMonth
                        ? 'Current or future months cannot generate statements yet. Switch to the Live Summary tab to inspect open-month activity.'
                        : 'Click Generate above to create draft statements and run recurring monthly rules for this ended month.'}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              statements.map((stmt) => {
                const missingCount = !isPartner
                  ? stmt.missing_required_categories?.length ?? 0
                  : 0;
                const isLocked =
                  stmt.status === 'approved' || stmt.status === 'sent';
                const isKmOwned = stmt.partner === null;
                const isNegativeRemittance =
                  stmt.remittance !== null && stmt.remittance < 0;
                const statusText = partnerStatusLabel(stmt.status);
                const isChecked = selectedBatchIds.includes(stmt.id);

                const actionItems: RowActionItem[] = [
                  {
                    label: 'Open Statement',
                    icon: <Eye className="size-3.5" />,
                    onClick: () => setSelectedStatementId(stmt.id),
                  },
                ];

                if (stmt.status !== 'draft' && stmt.pdf_available) {
                  actionItems.push({
                    label: 'Open PDF',
                    icon: <FileDown className="size-3.5" />,
                    onClick: () => void handleOpenRowPdf(stmt),
                  });
                }

                if (canApproveFinancials && stmt.status === 'draft') {
                  actionItems.push({
                    label: 'Approve Statement',
                    icon: <CheckCircle2 className="size-3.5" />,
                    disabled: !stmt.can_approve,
                    disabledTitle: !stmt.month_ended
                      ? 'Cannot approve before month ends'
                      : missingCount > 0
                      ? 'Complete required monthly entries before approving'
                      : 'Not eligible for approval',
                    onClick: () => void handleRowApprove(stmt),
                  });
                }

                if (canApproveFinancials && stmt.status === 'approved') {
                  actionItems.push({
                    label: 'Reopen Draft',
                    icon: <RotateCcw className="size-3.5" />,
                    onClick: () => setReopeningStatement(stmt),
                  });
                }

                if (canApproveFinancials && !isPartner && stmt.send_error) {
                  actionItems.push({
                    label: 'Retry Send',
                    icon: <Send className="size-3.5" />,
                    onClick: () =>
                      void handleRetrySend(stmt.audit_month, stmt.partner?.id),
                  });
                }

                if (canManageFinancials && isLocked) {
                  actionItems.push({
                    label: 'Post Adjustment',
                    icon: <History className="size-3.5" />,
                    onClick: () =>
                      handlePostAdjustment(stmt.unit_id, stmt.audit_month),
                  });
                }

                return (
                  <tr
                    key={stmt.id}
                    onClick={() => setSelectedStatementId(stmt.id)}
                    className="hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                  >
                    {canApproveFinancials && (
                      <td
                        className="py-3 pl-4 pr-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={!stmt.can_approve}
                          onChange={() => toggleSelectBatchId(stmt.id)}
                          className="rounded border-[var(--border-strong)] text-[var(--cta)] focus:ring-[var(--cta)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                        />
                      </td>
                    )}

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-[var(--brand-nav-text)]">
                          {stmt.unit?.display_code ?? `UNIT-${stmt.unit_id}`}
                        </span>
                        {isKmOwned && (
                          <span className="text-[11px] text-[var(--text-muted)]">
                            · KM-owned
                          </span>
                        )}
                      </div>
                      <span className="text-[var(--text-primary)] font-medium block truncate">
                        {stmt.unit?.name ?? `Unit #${stmt.unit_id}`}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] block truncate">
                        {stmt.partner?.name ?? 'Internal P&L only'}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            stmt.status === 'sent'
                              ? 'text-[var(--sage-text)]'
                              : stmt.status === 'approved'
                              ? 'text-[var(--brand)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {isLocked && <Lock className="size-3" />}
                          <span>{statusText}</span>
                        </span>
                        {isLocked && !stmt.pdf_available && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]"
                            title="Preparing PDF"
                          >
                            <Loader2 className="size-3 animate-spin" />
                            <span>Preparing PDF…</span>
                          </span>
                        )}
                      </div>

                      {!isPartner && missingCount > 0 && (
                        <span className="flex items-center gap-1 text-[11px] text-[var(--warn-text)] font-medium mt-0.5">
                          <AlertTriangle className="size-3 shrink-0" />
                          <span>{missingCount} missing</span>
                        </span>
                      )}

                      {!isPartner && stmt.status === 'draft' && !stmt.month_ended && (
                        <span className="text-[11px] text-[var(--text-muted)] block mt-0.5">
                          Month open
                        </span>
                      )}

                      {!isPartner && stmt.send_error && (
                        <span
                          className="flex items-center gap-1 text-[11px] text-[var(--danger-text)] font-medium mt-0.5 truncate"
                          title={stmt.send_error}
                        >
                          <AlertCircle className="size-3 shrink-0" />
                          <span className="truncate">Send failed</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 tabular-nums whitespace-nowrap text-[var(--text-secondary)]">
                      <span className="block text-[var(--text-primary)]">
                        {stmt.check_ins ?? 0} check-in
                        {(stmt.check_ins ?? 0) === 1 ? '' : 's'}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {stmt.nights ?? 0} night
                        {(stmt.nights ?? 0) === 1 ? '' : 's'}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--sage-text)] font-medium whitespace-nowrap">
                      {formatPHP(stmt.gross_income)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                      {formatPHP(stmt.total_expenses)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {formatPHP(stmt.net_profit)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {isKmOwned ? (
                        <span className="text-[var(--text-muted)]">—</span>
                      ) : (
                        <div>
                          <span className="text-[var(--text-primary)] block">
                            {formatPHP(stmt.partner_share)}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {stmt.partner_share_percent ?? 0}%
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {formatPHP(stmt.km_share)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {isKmOwned ? (
                        <span className="text-[var(--text-muted)]">—</span>
                      ) : (
                        <div>
                          <span
                            className={`font-semibold block ${
                              isNegativeRemittance
                                ? 'text-[var(--danger-text)]'
                                : 'text-[var(--brand-nav-text)]'
                            }`}
                          >
                            {formatPHP(stmt.remittance)}
                          </span>
                          {isNegativeRemittance && (
                            <span className="font-sans text-[10px] font-medium text-[var(--danger-text)] block">
                              Balance due from owner
                            </span>
                          )}
                        </div>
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
            statementsMeta && (
              <TablePaginationFooter
                from={statementsMeta.from}
                to={statementsMeta.to}
                total={statementsMeta.total}
                currentPage={statementsMeta.current_page}
                lastPage={statementsMeta.last_page}
                perPage={statementsMeta.per_page}
                onPageChange={setPage}
                onPerPageChange={(nextPerPage) => {
                  setPerPage(nextPerPage);
                  setPage(1);
                }}
                perPageOptions={[15, 50, 100, 200]}
              />
            )
          }
        />
      ) : (
        /* Live Summary Tab (Staff Open-Month Monitoring) */
        <StickyHeaderTable
          tableKey="financial-live-summary-table"
          wrapperClassName="flex-1 min-h-[320px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col animate-table-enter"
          bodyContainerClassName="min-h-[220px]"
          tableClassName="min-w-[980px]"
          colgroup={
            <colgroup>
              <col />
              <col style={{ width: '130px' }} />
              <col style={{ width: '115px' }} />
              <col style={{ width: '125px' }} />
              <col style={{ width: '125px' }} />
              <col style={{ width: '125px' }} />
              <col style={{ width: '125px' }} />
              <col style={{ width: '120px' }} />
              <col style={{ width: '150px' }} />
              <col style={{ width: '56px' }} />
            </colgroup>
          }
          header={
            <tr className="text-xs font-semibold">
              <th className="py-3 px-4 whitespace-nowrap">Unit</th>
              <th className="py-3 px-4 whitespace-nowrap">Status</th>
              <th className="py-3 px-4 whitespace-nowrap">Stays</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Income</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">
                Expenses
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap">
                Net Profit
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap">
                Owner Share
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap">
                KM Share
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap">
                Remittance
              </th>
              <th className="py-3 px-4" />
            </tr>
          }
          body={
            isLoading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="py-3.5 px-4">
                    <div className="w-40 h-3.5 bg-[var(--bg-subtle)] rounded" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="w-20 h-3.5 bg-[var(--bg-subtle)] rounded" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="w-20 h-3.5 bg-[var(--bg-hover)] rounded" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="w-20 h-3.5 bg-[var(--bg-subtle)] rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="w-20 h-3.5 bg-[var(--bg-hover)] rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="w-20 h-3.5 bg-[var(--bg-subtle)] rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="w-20 h-3.5 bg-[var(--bg-hover)] rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="w-20 h-3.5 bg-[var(--bg-hover)] rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="w-24 h-3.5 bg-[var(--bg-subtle)] rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4" />
                </tr>
              ))
            ) : summaries.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-14 px-6 text-center">
                  <div className="max-w-sm mx-auto space-y-2">
                    <FileBarChart2 className="size-8 mx-auto text-[var(--text-muted)]" />
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      No live summary data available
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Try selecting another reporting month or resetting filters.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              summaries.map((item) => {
                const missingCount =
                  item.missing_required_categories?.length ?? 0;
                const isKmOwned = item.unit.partner_id === null;
                const isNegativeRemittance =
                  item.remittance !== null && item.remittance < 0;
                const statusLabel = item.statement_status
                  ? STATEMENT_STATUS_LABELS[item.statement_status]
                  : 'Draft';

                const actionItems: RowActionItem[] = [
                  {
                    label: 'Inspect Live Breakdown',
                    icon: <Eye className="size-3.5" />,
                    onClick: () => setSelectedLiveUnitId(item.unit.id),
                  },
                ];

                if (canManageFinancials && item.is_locked) {
                  actionItems.push({
                    label: 'Post Adjustment',
                    icon: <History className="size-3.5" />,
                    onClick: () =>
                      handlePostAdjustment(item.unit.id, item.audit_month),
                  });
                }

                return (
                  <tr
                    key={item.unit.id}
                    onClick={() => setSelectedLiveUnitId(item.unit.id)}
                    className="hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-[var(--brand-nav-text)]">
                          {item.unit.display_code}
                        </span>
                        {isKmOwned && (
                          <span className="text-[11px] text-[var(--text-muted)]">
                            · KM-owned
                          </span>
                        )}
                      </div>
                      <span className="text-[var(--text-primary)] font-medium block truncate">
                        {item.unit.name}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] block truncate">
                        {item.unit.property?.name || ''}
                      </span>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          item.statement_status === 'sent'
                            ? 'text-[var(--sage-text)]'
                            : item.statement_status === 'approved'
                            ? 'text-[var(--brand)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {item.is_locked && <Lock className="size-3" />}
                        <span>{statusLabel}</span>
                      </span>
                      {missingCount > 0 && (
                        <span className="flex items-center gap-1 text-[11px] text-[var(--warn-text)] font-medium mt-0.5">
                          <AlertTriangle className="size-3 shrink-0" />
                          <span>{missingCount} missing</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 tabular-nums whitespace-nowrap text-[var(--text-secondary)]">
                      <span className="block text-[var(--text-primary)]">
                        {item.check_ins} check-in
                        {item.check_ins === 1 ? '' : 's'}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {item.nights} night{item.nights === 1 ? '' : 's'}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--sage-text)] font-medium whitespace-nowrap">
                      {formatPHP(item.income.total)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                      {formatPHP(item.expenses.total)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {formatPHP(item.net_profit)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {isKmOwned ? (
                        <span className="text-[var(--text-muted)]">—</span>
                      ) : (
                        <div>
                          <span className="text-[var(--text-primary)] block">
                            {formatPHP(item.partner_share)}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {item.partner_share_percent ?? 0}%
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {formatPHP(item.km_share)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {isKmOwned ? (
                        <span className="text-[var(--text-muted)]">—</span>
                      ) : (
                        <div>
                          <span
                            className={`font-semibold block ${
                              isNegativeRemittance
                                ? 'text-[var(--danger-text)]'
                                : 'text-[var(--brand-nav-text)]'
                            }`}
                          >
                            {formatPHP(item.remittance)}
                          </span>
                          {isNegativeRemittance && (
                            <span className="font-sans text-[10px] font-medium text-[var(--danger-text)] block">
                              Balance due from owner
                            </span>
                          )}
                        </div>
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
        />
      )}

      {/* Statement Detail Drawer (/statements/{id}) */}
      <StatementDetailDrawer
        key={selectedStatementId ?? 'closed'}
        statementId={selectedStatementId}
        onClose={() => setSelectedStatementId(null)}
        canManageFinancials={canManageFinancials}
        canApproveFinancials={canApproveFinancials}
        isPartner={isPartner}
        onEnterMissingCategory={handleEnterMissingCategory}
        onPostAdjustment={handlePostAdjustment}
        onApproveStatement={async (statementId, expectedNetProfit) => {
          const res = await approveSingleMutation.mutateAsync({
            statementId,
            expectedNetProfit,
          });
          return res.data;
        }}
        onRequestReopen={(stmt) => setReopeningStatement(stmt)}
        onRetrySend={handleRetrySend}
      />

      {/* Live Summary Drawer (for Current Un-ended Month tab) */}
      <UnitStatementDrawer
        summary={activeLiveDrawerSummary}
        onClose={() => setSelectedLiveUnitId(null)}
        canWrite={canManageFinancials}
        isPartner={isPartner}
        onEnterMissingCategory={handleEnterMissingCategory}
        onPostAdjustment={handlePostAdjustment}
      />

      {/* Generate Statements Modal */}
      {isGenerateModalOpen && (
        <GenerateStatementsModal
          key={`stmt-gen-${auditMonth}-${unitFilter}`}
          isOpen={isGenerateModalOpen}
          onClose={() => setIsGenerateModalOpen(false)}
          units={units}
          defaultAuditMonth={auditMonth}
          defaultUnitId={unitFilter !== 'ALL' ? unitFilter : undefined}
          onGenerate={(payload) => generateStatementsMutation.mutateAsync(payload)}
        />
      )}

      {/* Send Statements Modal */}
      {isSendModalOpen && (
        <SendStatementsModal
          key={`stmt-send-${auditMonth}-${partnerFilter}`}
          isOpen={isSendModalOpen}
          onClose={() => setIsSendModalOpen(false)}
          partners={partnerUsers}
          defaultAuditMonth={auditMonth}
          defaultPartnerId={partnerFilter !== 'ALL' ? partnerFilter : undefined}
          onSend={(payload) => sendStatementsMutation.mutateAsync(payload)}
        />
      )}

      {/* Reopen Statement Modal */}
      {reopeningStatement && (
        <ReopenStatementModal
          key={`stmt-reopen-${reopeningStatement.id}`}
          statement={reopeningStatement}
          onClose={() => setReopeningStatement(null)}
          onConfirm={async (statementId, reason) => {
            await reopenMutation.mutateAsync({ statementId, reason });
          }}
        />
      )}

      {/* Ledger Entry / Adjustment Modal */}
      {isEntryModalOpen && (
        <LedgerEntryModal
          key={`report-entry-${entryPreset?.unit_id ?? 'any'}-${entryPreset?.category_id ?? 'any'}-${entryPreset?.adjusts_audit_month ?? 'std'}-${entryPreset?.audit_month ?? 'cur'}`}
          isOpen={isEntryModalOpen}
          onClose={() => {
            setIsEntryModalOpen(false);
            setEntryPreset(null);
          }}
          editingRow={null}
          preset={entryPreset}
          units={units}
          categories={categories}
          onSubmit={handleSubmitEntry}
        />
      )}
    </div>
  );
}