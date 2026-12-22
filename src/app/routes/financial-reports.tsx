import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query';
import {
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Lock,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  FileBarChart2,
  History,
  X,
  FilePlus2,
  ExternalLink,
  Loader2,
  CheckSquare,
} from 'lucide-react';
import { useAuthStore } from '@/stores/use-auth-store';
import { fetchProperties } from '@/features/properties/api';
import { listUnits } from '@/features/units/api';
import { fetchUsers } from '@/features/users/api';
import { listTransactionCategories } from '@/features/financials/api';
import {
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
} from '@/features/financials/statement-api';
import {
  formatAuditMonthLabel,
  formatPHP,
  getCurrentYearMonth,
  type StoreLedgerBody,
  type UpdateLedgerBody,
} from '@/features/financials/ledger-types';
import { formatAuditMonthShort } from '@/features/financials/terminology';
import {
  extractStatementApiError,
  type ApproveBatchResponse,
  type GenerateStatementsBody,
  type SendStatementsBody,
  type Statement,
  type StatementDetail,
  type StatementStatus,
} from '@/features/financials/statement-types';
import type { Property } from '@/types/property.types';
import type { Unit } from '@/types/unit.types';
import { FilterPopover } from '@/components/ui/filter-popover';
import { StatementPreviewPane } from '@/features/financials/components/statement-preview-pane';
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

  // ---- Filters -------------------------------------------------------------
  const [auditMonth, setAuditMonth] = useState<string>(initialAuditMonth);
  const [statusFilter, setStatusFilter] = useState<StatementStatus | 'ALL'>(
    'ALL'
  );
  const [propertyFilter, setPropertyFilter] = useState<number | 'ALL'>('ALL');
  const [unitFilter, setUnitFilter] = useState<number | 'ALL'>('ALL');
  const [partnerFilter, setPartnerFilter] = useState<number | 'ALL'>('ALL');

  // ---- Selection & Modals --------------------------------------------------
  const [selectedStatementId, setSelectedStatementId] = useState<number | null>(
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
  const [sendTargetPartnerId, setSendTargetPartnerId] = useState<
    number | undefined
  >(undefined);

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
    queryKey: ['units', { per_page: 200 }],
    queryFn: () => listUnits({ per_page: 200 }),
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

  const subUnitIds = useMemo(() => {
    const ids = new Set<number>();
    for (const u of units) {
      if (u.parent_id !== null && u.parent_id !== undefined) {
        ids.add(u.id);
      }
    }
    return ids;
  }, [units]);

  const topLevelUnits = useMemo(
    () =>
      units.filter((u) => u.parent_id === null || u.parent_id === undefined),
    [units]
  );

  const categories = categoriesData?.data ?? [];
  const partnerUsers = useMemo(
    () => (usersData?.data ?? []).filter((u) => u.roles.includes('Partner')),
    [usersData?.data]
  );

  // ---- Statements Query ----------------------------------------------------
  const statementsParams = useMemo(
    () => ({
      audit_month: auditMonth,
      ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      ...(propertyFilter !== 'ALL' ? { property_id: propertyFilter } : {}),
      ...(unitFilter !== 'ALL' ? { unit_id: unitFilter } : {}),
      ...(!isPartner && partnerFilter !== 'ALL'
        ? { partner_id: partnerFilter }
        : {}),
      per_page: 200,
      page: 1,
    }),
    [
      auditMonth,
      statusFilter,
      propertyFilter,
      unitFilter,
      isPartner,
      partnerFilter,
    ]
  );

  const {
    data: statementsResponse,
    isLoading,
    isFetching,
    error: statementsError,
    refetch: refetchStatements,
  } = useQuery({
    queryKey: ['statements', statementsParams],
    queryFn: () => listStatements(statementsParams),
    placeholderData: keepPreviousData,
    refetchInterval: (query) => {
      const rows = query.state.data?.data ?? [];
      const hasPendingPdf = rows.some(
        (r) => r.status !== 'draft' && !r.pdf_available
      );
      return hasPendingPdf ? 2500 : false;
    },
  });

  // ---- Open-Month Adjustments Alert ----------------------------------------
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

  const viewedMonthAdjustments = viewedMonthAdjustmentsData?.data ?? [];
  const otherMonthAdjustments =
    auditMonth !== currentOpenMonth ? openMonthAdjustmentsData?.data ?? [] : [];

  // Eliminate sub-units from the unit list (sub-unit activity rolls up to parent)
  const visibleStatements: Statement[] = useMemo(() => {
    const raw = statementsResponse?.data ?? [];
    return raw.filter((stmt) => {
      if (subUnitIds.has(stmt.unit_id)) return false;
      const nested = stmt.unit as
        | { parent_id?: number | null; is_child?: boolean }
        | undefined;
      if (nested?.parent_id !== null && nested?.parent_id !== undefined) {
        return false;
      }
      if (nested?.is_child) return false;
      return true;
    });
  }, [statementsResponse?.data, subUnitIds]);

  // Auto-select first unit cleanly without effect cascades
  const activeStatementId = useMemo(() => {
    if (
      selectedStatementId !== null &&
      visibleStatements.some((s) => s.id === selectedStatementId)
    ) {
      return selectedStatementId;
    }
    return visibleStatements[0]?.id ?? null;
  }, [selectedStatementId, visibleStatements]);

  const isForbidden =
    (statementsError as { response?: { status?: number } } | null)?.response
      ?.status === 403;

  // Eligible drafts for batch approval
  const approvableDrafts = useMemo(
    () =>
      visibleStatements.filter(
        (s) => s.status === 'draft' && Boolean(s.can_approve)
      ),
    [visibleStatements]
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
    mutationFn: (
      items: { statement_id: number; expected_net_profit: number }[]
    ) => approveStatementsBatch({ items }),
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
          `Batch finished: ${res.data.approved} approved, ${res.data.failed} failed. Review flagged units below.`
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

  const handleRetrySend = async (targetMonth: string, partnerId?: number) => {
    await sendStatementsMutation.mutateAsync({
      audit_month: targetMonth,
      ...(partnerId !== undefined ? { partner_id: partnerId } : {}),
    });
  };

  const handleSendToOwner = (detail: StatementDetail) => {
    if (!detail.partner) return;
    setSendTargetPartnerId(detail.partner.id);
    setIsSendModalOpen(true);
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
  };

  const partnerStatusLabel = (status: StatementStatus): string => {
    if (status === 'approved') return isPartner ? 'Ready' : 'Approved';
    if (status === 'sent') return 'Sent';
    return 'Draft';
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-3.5">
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

      {/* Batch Failure Details (409 statement_changed without silent retry) */}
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
                const matched = visibleStatements.find(
                  (s) => s.id === r.statement_id
                );
                return (
                  <li
                    key={r.statement_id}
                    className="flex items-center justify-between gap-3"
                  >
                    <span>
                      <strong>
                        {matched?.unit?.display_code ??
                          `Statement #${r.statement_id}`}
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

      {/* Active-Month Pending-Adjustment Banner (only when viewing the affected month) */}
      {!isPartner && viewedMonthAdjustments.length > 0 && (
        <div className="shrink-0 px-3.5 py-2.5 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2.5 text-[var(--warn-text)] min-w-0">
            <History className="size-4 shrink-0" />
            <div className="min-w-0 truncate">
              <span className="font-semibold">
                {viewedMonthAdjustments.length} post-approval adjustment
                {viewedMonthAdjustments.length === 1 ? '' : 's'} queued in{' '}
                {formatAuditMonthLabel(auditMonth)}
              </span>
              <span className="hidden md:inline text-[11px] opacity-90 ml-2">
                {viewedMonthAdjustments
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
            to={`/financial-ledger?origin=adjustment&audit_month=${auditMonth}&from=reports`}
            className="px-3 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--warn-border)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>Review Adjustments</span>
            <ExternalLink className="size-3" />
          </Link>
        </div>
      )}

      {/* Single-Row Header */}
      <div className="shrink-0 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
          Financial Reports
        </h1>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
          {/* Compact Cross-Month Adjustment Indicator (does not compete above title) */}
          {!isPartner &&
            viewedMonthAdjustments.length === 0 &&
            otherMonthAdjustments.length > 0 && (
              <Link
                to={`/financial-ledger?origin=adjustment&audit_month=${currentOpenMonth}&from=reports`}
                title={`${otherMonthAdjustments.length} post-approval adjustment${
                  otherMonthAdjustments.length === 1 ? '' : 's'
                } queued in ${formatAuditMonthLabel(currentOpenMonth)}`}
                className="h-9 px-2.5 rounded-lg border border-[var(--warn-border)] bg-[var(--warn-wash)] text-[var(--warn-text)] text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
              >
                <History className="size-3.5 shrink-0" />
                <span>
                  {otherMonthAdjustments.length} adj in{' '}
                  {formatAuditMonthShort(currentOpenMonth)}
                </span>
              </Link>
            )}
          {/* Month Stepper */}
          <div className="inline-flex items-center bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg h-9 px-1 gap-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => {
                setAuditMonth((m) => shiftYearMonth(m, -1));
                setSelectedBatchIds([]);
                setSelectedStatementId(null);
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
                  setSelectedStatementId(null);
                }
              }}
              className="h-7 px-1.5 text-xs bg-transparent text-[var(--text-primary)] font-medium tabular-nums focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setAuditMonth((m) => shiftYearMonth(m, 1));
                setSelectedBatchIds([]);
                setSelectedStatementId(null);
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
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as StatementStatus | 'ALL')
                  }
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

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Property
                </label>
                <select
                  value={propertyFilter}
                  onChange={(e) =>
                    setPropertyFilter(
                      e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
                    )
                  }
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
                  onChange={(e) =>
                    setUnitFilter(
                      e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
                    )
                  }
                  className="w-full h-9 px-2.5 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
                >
                  <option value="ALL">All Units</option>
                  {topLevelUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.display_code} · {u.name}
                    </option>
                  ))}
                </select>
              </div>

              {!isPartner && partnerUsers.length > 0 && (
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    Unit Owner
                  </label>
                  <select
                    value={partnerFilter}
                    onChange={(e) =>
                      setPartnerFilter(
                        e.target.value === 'ALL'
                          ? 'ALL'
                          : Number(e.target.value)
                      )
                    }
                    className="w-full h-9 px-2.5 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] cursor-pointer"
                  >
                    <option value="ALL">All Owners</option>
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

          {canApproveFinancials && approvableDrafts.length > 0 && (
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

          <button
            type="button"
            onClick={() => void refetchStatements()}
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

      {/* Master-Detail Split Pane */}
      <div className="flex-1 min-h-[420px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)] overflow-hidden flex flex-col lg:flex-row">
        {/* Left Pane (~40% width): Unit File List */}
        <aside className="w-full lg:w-[40%] lg:min-w-[320px] flex flex-col min-h-[240px] lg:min-h-0 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {/* List Header */}
          <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/75 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5">
              {canApproveFinancials && (
                <input
                  type="checkbox"
                  checked={allApprovableSelected}
                  disabled={approvableDrafts.length === 0}
                  onChange={toggleSelectAllApprovable}
                  title={
                    approvableDrafts.length > 0
                      ? 'Select all ready drafts'
                      : 'No ready drafts'
                  }
                  className="rounded border-[var(--border-strong)] text-[var(--cta)] focus:ring-[var(--cta)] cursor-pointer disabled:opacity-40"
                />
              )}
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Units ({visibleStatements.length})
              </span>
            </div>

            <span className="text-[11px] text-[var(--text-muted)]">
              {formatAuditMonthLabel(auditMonth)}
            </span>
          </div>

          {/* Independently Scrollable List */}
          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="px-4 py-3.5 flex items-center justify-between gap-3 animate-pulse"
                >
                  <div className="space-y-2 flex-1">
                    <div className="h-3.5 w-32 bg-[var(--bg-subtle)] rounded" />
                    <div className="h-3 w-44 bg-[var(--bg-hover)] rounded" />
                  </div>
                  <div className="h-4 w-20 bg-[var(--bg-subtle)] rounded" />
                </div>
              ))
            ) : visibleStatements.length === 0 ? (
              <div className="h-full flex items-center justify-center p-8 text-center">
                <div className="max-w-xs space-y-2.5">
                  <FileBarChart2 className="size-8 mx-auto text-[var(--text-muted)]" />
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    No statements for {formatAuditMonthLabel(auditMonth)}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {isPartner
                      ? 'Published statements appear here once they are ready or sent.'
                      : auditMonth >= currentOpenMonth
                      ? 'This audit month is still open. Statements can be generated once the month ends.'
                      : 'Generate monthly statements once recurring rules and utility bills are entered.'}
                  </p>
                  {canManageFinancials && auditMonth < currentOpenMonth && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setIsGenerateModalOpen(true)}
                        className="h-8 px-3.5 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <FilePlus2 className="size-3.5" />
                        <span>Generate</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              visibleStatements.map((stmt) => {
                const isSelected = activeStatementId === stmt.id;
                const missingCount = !isPartner
                  ? stmt.missing_required_categories?.length ?? 0
                  : 0;
                const isKmOwned = stmt.partner === null;
                const isLocked =
                  stmt.status === 'approved' || stmt.status === 'sent';
                const statusText = partnerStatusLabel(stmt.status);
                const isChecked = selectedBatchIds.includes(stmt.id);

                // Headline figure: Remittance for co-owned, Net Profit for KM-owned
                const headlineAmount = isKmOwned
                  ? stmt.net_profit
                  : stmt.remittance;
                const isNegativeHeadline =
                  headlineAmount !== null && headlineAmount < 0;

                return (
                  <div
                    key={stmt.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedStatementId(stmt.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedStatementId(stmt.id);
                      }
                    }}
                    className={`px-4 py-3 flex items-start gap-2.5 transition-colors cursor-pointer border-l-[3px] focus:outline-none ${
                      isSelected
                        ? 'bg-[var(--brand-nav-bg)] border-l-[var(--brand)]'
                        : 'bg-[var(--bg-surface)] border-l-transparent hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {canApproveFinancials && (
                      <div
                        className="pt-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={!stmt.can_approve}
                          onChange={() => toggleSelectBatchId(stmt.id)}
                          aria-label={`Select ${stmt.unit?.display_code ?? `unit ${stmt.unit_id}`}`}
                          className="rounded border-[var(--border-strong)] text-[var(--cta)] focus:ring-[var(--cta)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                        />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded border whitespace-nowrap shrink-0 ${
                            isSelected
                              ? 'bg-[var(--bg-surface)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)]'
                              : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--brand-nav-text)]'
                          }`}
                        >
                          {stmt.unit?.display_code ?? `UNIT-${stmt.unit_id}`}
                        </span>

                        {!isPartner && missingCount > 0 ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--warn-border)] bg-[var(--warn-wash)] text-[var(--warn-text)] text-[10px] font-medium whitespace-nowrap shrink-0">
                            <AlertTriangle className="size-2.5" />
                            <span>{missingCount} missing</span>
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap shrink-0 ${
                              stmt.status === 'sent'
                                ? 'bg-[var(--sage-wash)] text-[var(--sage-text)] border-[var(--sage-border)]'
                                : stmt.status === 'approved'
                                ? 'bg-[var(--brand-nav-bg)] text-[var(--brand-nav-text)] border-[var(--brand-nav-border)]'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                            }`}
                          >
                            {isLocked && <Lock className="size-2.5" />}
                            <span>{statusText}</span>
                          </span>
                        )}

                        {isLocked && !stmt.pdf_available && (
                          <Loader2
                            className="size-3 animate-spin text-[var(--text-muted)] shrink-0"
                            aria-label="Preparing PDF"
                          />
                        )}
                      </div>

                      <p
                        className={`text-xs font-medium truncate ${
                          isSelected
                            ? 'text-[var(--brand-nav-text)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {stmt.unit?.name ?? `Unit #${stmt.unit_id}`}
                      </p>

                      <div className="flex items-center gap-1.5">
                        {isKmOwned ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)] whitespace-nowrap">
                            KM-owned
                          </span>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)] truncate">
                            {stmt.partner?.name}
                          </span>
                        )}

                        {!isPartner && stmt.send_error && (
                          <span
                            className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[var(--danger-text)] whitespace-nowrap"
                            title={stmt.send_error}
                          >
                            <AlertCircle className="size-2.5 shrink-0" />
                            <span>Send failed</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right-aligned single headline amount (or muted Pending bills when incomplete) */}
                    <div className="shrink-0 text-right tabular-nums pt-0.5">
                      {!isPartner && missingCount > 0 ? (
                        <span className="text-[11px] font-medium text-[var(--text-muted)] block whitespace-nowrap">
                          Pending bills
                        </span>
                      ) : (
                        <>
                          <span
                            className={`font-mono text-xs font-semibold block whitespace-nowrap ${
                              isNegativeHeadline
                                ? 'text-[var(--danger-text)]'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {formatPHP(headlineAmount)}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] block whitespace-nowrap">
                            {isKmOwned
                              ? 'Net Profit'
                              : isNegativeHeadline
                              ? 'Balance due'
                              : 'Remittance'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Pane (~60% width): Scrollable Live Statement Preview */}
        <section className="flex-1 flex flex-col min-h-[380px] lg:min-h-0 bg-[var(--bg-surface)]">
          <StatementPreviewPane
            key={activeStatementId ?? 'empty'}
            statementId={activeStatementId}
            categories={categories}
            canManageFinancials={canManageFinancials}
            canApproveFinancials={canApproveFinancials}
            isPartner={isPartner}
            onPostAdjustment={handlePostAdjustment}
            onApproveStatement={async (statementId, expectedNetProfit) => {
              const res = await approveSingleMutation.mutateAsync({
                statementId,
                expectedNetProfit,
              });
              return res.data;
            }}
            onRequestReopen={(stmt) => setReopeningStatement(stmt)}
            onSendToOwner={handleSendToOwner}
            onRetrySend={handleRetrySend}
            onNotify={showNotification}
          />
        </section>
      </div>

      {/* Generate Statements Modal */}
      {isGenerateModalOpen && (
        <GenerateStatementsModal
          key={`stmt-gen-${auditMonth}-${unitFilter}`}
          isOpen={isGenerateModalOpen}
          onClose={() => setIsGenerateModalOpen(false)}
          units={topLevelUnits}
          defaultAuditMonth={auditMonth}
          defaultUnitId={unitFilter !== 'ALL' ? unitFilter : undefined}
          onGenerate={(payload) => generateStatementsMutation.mutateAsync(payload)}
        />
      )}

      {/* Send Statements Modal */}
      {isSendModalOpen && (
        <SendStatementsModal
          key={`stmt-send-${auditMonth}-${sendTargetPartnerId ?? partnerFilter}`}
          isOpen={isSendModalOpen}
          onClose={() => {
            setIsSendModalOpen(false);
            setSendTargetPartnerId(undefined);
          }}
          partners={partnerUsers}
          defaultAuditMonth={auditMonth}
          defaultPartnerId={
            sendTargetPartnerId ??
            (partnerFilter !== 'ALL' ? partnerFilter : undefined)
          }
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
          units={topLevelUnits}
          categories={categories}
          onSubmit={handleSubmitEntry}
        />
      )}
    </div>
  );
}