import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  Calculator,
  FileBarChart2,
  House,
  History,
  ExternalLink,
  ArrowRight,
} from 'lucide-react';
import { useAuthStore } from '@/stores/use-auth-store';
import { listLedger, getFinancialSummary } from '@/features/financials/ledger-api';
import {
  formatAuditMonthLabel,
  formatPHP,
  getCurrentYearMonth,
} from '@/features/financials/ledger-types';

export default function Dashboard() {
  const { user } = useAuthStore();

  const isSuperadmin = Boolean(user?.roles.includes('Superadmin'));
  const isPartner = Boolean(user?.roles.includes('Partner')) && !isSuperadmin;
  const canViewFinancials =
    isSuperadmin ||
    Boolean(user?.permissions.includes('view:financials')) ||
    Boolean(user?.permissions.includes('manage:financials'));
  const canViewCalendar =
    isSuperadmin ||
    Boolean(user?.permissions.includes('view:calendar')) ||
    Boolean(user?.permissions.includes('manage:calendar'));
  const canViewUnits =
    isSuperadmin ||
    Boolean(user?.permissions.includes('view:units')) ||
    Boolean(user?.permissions.includes('manage:units'));

  const openMonth = getCurrentYearMonth();

  // Check for adjustments posted into the current open month
  const { data: openAdjustmentsData } = useQuery({
    queryKey: ['ledger', 'dashboard-adjustments', openMonth],
    queryFn: () =>
      listLedger({
        origin: 'adjustment',
        audit_month: openMonth,
        per_page: 25,
      }),
    enabled: canViewFinancials,
  });

  // Load summary for the open month (or latest active reporting month)
  const { data: openSummaryData } = useQuery({
    queryKey: ['financial-summary', 'dashboard', openMonth],
    queryFn: () => getFinancialSummary({ audit_month: openMonth }),
    enabled: canViewFinancials,
  });

  const openAdjustments = openAdjustmentsData?.data ?? [];
  const totals = openSummaryData?.totals;

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Dashboard
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Welcome back{user?.name ? `, ${user.name}` : ''}.{' '}
            {formatAuditMonthLabel(openMonth)} is the current open reporting month.
          </p>
        </div>

        {canViewFinancials && (
          <Link
            to={`/reports?audit_month=${openMonth}`}
            className="h-9 px-3.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto transition-colors"
          >
            <FileBarChart2 className="size-3.5 text-[var(--brand)]" />
            <span>Open Audit Review</span>
          </Link>
        )}
      </div>

      {/* Open-Month Adjustments Alert */}
      {canViewFinancials && !isPartner && openAdjustments.length > 0 && (
        <div className="p-4 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-wash)] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2.5 text-[var(--warn-text)]">
              <History className="size-4.5 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold">
                  {openAdjustments.length} Adjustment
                  {openAdjustments.length === 1 ? '' : 's'} Posted to{' '}
                  {formatAuditMonthLabel(openMonth)}
                </h2>
                <p className="text-xs opacity-90 mt-0.5">
                  Booking or rule changes touched locked statements and posted corrective adjustment rows into the open month.
                </p>
              </div>
            </div>

            <Link
              to={`/financial-ledger?origin=adjustment&audit_month=${openMonth}`}
              className="px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--warn-border)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <span>Inspect in Ledger</span>
              <ExternalLink className="size-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden text-xs">
            {openAdjustments.slice(0, 5).map((adj) => (
              <div
                key={adj.id}
                className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-[var(--brand-nav-text)]">
                      {adj.unit?.display_code || `Unit #${adj.unit_id}`}
                    </span>
                    <span className="text-[var(--text-primary)] font-medium truncate">
                      {adj.description || adj.category?.name || 'Adjustment'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] mt-0.5">
                    {adj.adjusts_audit_month && (
                      <Link
                        to={`/reports?audit_month=${adj.adjusts_audit_month.slice(0, 7)}`}
                        className="text-[var(--warn-text)] hover:underline inline-flex items-center gap-0.5"
                      >
                        <span>
                          Original month:{' '}
                          {formatAuditMonthLabel(adj.adjusts_audit_month)}
                        </span>
                        <ExternalLink className="size-2.5" />
                      </Link>
                    )}
                    {adj.booking_id && (
                      <>
                        <span aria-hidden="true">·</span>
                        <Link
                          to={`/financial-ledger?origin=adjustment&audit_month=${openMonth}&unit_id=${adj.unit_id}`}
                          className="text-[var(--brand)] font-mono hover:underline"
                        >
                          Booking #{adj.booking_id}
                        </Link>
                      </>
                    )}
                  </div>
                </div>

                <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)] shrink-0">
                  {formatPHP(adj.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Open Month Financial Snapshot */}
      {canViewFinancials && totals && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <span className="text-xs text-[var(--text-secondary)] block">
              {formatAuditMonthLabel(openMonth)} Income
            </span>
            <span className="font-serif text-2xl font-semibold text-[var(--sage-text)] tabular-nums mt-1 block">
              {formatPHP(totals.income)}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <span className="text-xs text-[var(--text-secondary)] block">
              {formatAuditMonthLabel(openMonth)} Expenses
            </span>
            <span className="font-serif text-2xl font-semibold text-[var(--text-primary)] tabular-nums mt-1 block">
              {formatPHP(totals.expenses)}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <span className="text-xs text-[var(--text-secondary)] block">
              Net Profit (MTD)
            </span>
            <span className="font-serif text-2xl font-semibold text-[var(--text-primary)] tabular-nums mt-1 block">
              {formatPHP(totals.net_profit)}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <span className="text-xs text-[var(--text-secondary)] block">
              Active Units
            </span>
            <span className="font-serif text-2xl font-semibold text-[var(--text-primary)] tabular-nums mt-1 block">
              {totals.units_count}
            </span>
          </div>
        </div>
      )}

      {/* Quick Navigation Workspace Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {canViewCalendar && (
          <Link
            to="/calendar"
            className="group p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]/45 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <div className="size-9 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand)] border border-[var(--brand-nav-border)] flex items-center justify-center">
                <Calendar className="size-4.5" />
              </div>
              <ArrowRight className="size-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />
            </div>
            <div>
              <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">
                Booking Calendar
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Inspect reservations, direct folios, and channel syncs.
              </p>
            </div>
          </Link>
        )}

        {canViewFinancials && (
          <Link
            to="/ledger"
            className="group p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]/45 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <div className="size-9 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand)] border border-[var(--brand-nav-border)] flex items-center justify-center">
                <Calculator className="size-4.5" />
              </div>
              <ArrowRight className="size-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />
            </div>
            <div>
              <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">
                Financial Statement
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Review income, expenses, and net profit across owned and co-owned properties.
              </p>
            </div>
          </Link>
        )}

        {canViewFinancials && (
          <Link
            to="/reports"
            className="group p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]/45 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <div className="size-9 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand)] border border-[var(--brand-nav-border)] flex items-center justify-center">
                <FileBarChart2 className="size-4.5" />
              </div>
              <ArrowRight className="size-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />
            </div>
            <div>
              <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">
                Financial Reports
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Audit statements, required entries, and owner remittance.
              </p>
            </div>
          </Link>
        )}

        {canViewUnits && (
          <Link
            to="/units"
            className="group p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]/45 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <div className="size-9 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand)] border border-[var(--brand-nav-border)] flex items-center justify-center">
                <House className="size-4.5" />
              </div>
              <ArrowRight className="size-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />
            </div>
            <div>
              <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">
                Property Management
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Manage unit codes, rates, and partner ownership shares.
              </p>
            </div>
          </Link>
        )}
      </div>
    </div>
  );
}