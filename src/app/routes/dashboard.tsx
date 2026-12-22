import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  Banknote,
  Calendar,
  CalendarCheck2,
  ChevronRight,
  Home,
  Plus,
  Users,
} from 'lucide-react';
import { useAuthStore } from '@/stores/use-auth-store';
import { listBookings } from '@/features/bookings/api';
import { BookingFormModal } from '@/features/bookings/components/booking-form-modal';
import { listProperties, listUnits } from '@/features/units/api';
import {
  getFinancialSummary,
  listLedger,
} from '@/features/financials/ledger-api';
import {
  formatAuditMonthLabel,
  getCurrentYearMonth,
} from '@/features/financials/ledger-types';
import {
  buildBookingSources,
  buildNeedsAttentionItems,
  buildPortfolioHealth,
  buildRecentActivity,
  buildRevenuePerformance,
  buildUpcomingStays,
  computePercentDelta,
  formatCompactPHP,
  formatShortMonthName,
  getEffectiveFinancialDelta,
  getPriorYearMonth,
  resolveDashboardMonthAndAnchor,
  type RevenueRange,
} from '@/features/dashboard/dashboard-metrics';
import { RevenuePerformanceCard } from '@/features/dashboard/components/revenue-performance-card';
import { PortfolioHealthCard } from '@/features/dashboard/components/portfolio-health-card';
import { NeedsAttentionCard } from '@/features/dashboard/components/needs-attention-card';
import { FinancialSnapshotCard } from '@/features/dashboard/components/financial-snapshot-card';
import { BookingSourcesCard } from '@/features/dashboard/components/booking-sources-card';
import { UpcomingStaysCard } from '@/features/dashboard/components/upcoming-stays-card';
import { RecentActivityCard } from '@/features/dashboard/components/recent-activity-card';
import {
  KpiBreakdownDrawer,
  type DashboardKpiKey,
} from '@/features/dashboard/components/kpi-breakdown-drawer';

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [revenueRange, setRevenueRange] = useState<RevenueRange>('30d');
  const [activeKpi, setActiveKpi] = useState<DashboardKpiKey | null>(null);
  const [isCreateBookingOpen, setIsCreateBookingOpen] = useState(false);

  const isSuperadmin = Boolean(user?.roles.includes('Superadmin'));
  const canViewFinancials =
    isSuperadmin ||
    Boolean(user?.permissions.includes('view:financials')) ||
    Boolean(user?.permissions.includes('manage:financials'));
  const canViewCalendar =
    isSuperadmin ||
    Boolean(user?.permissions.includes('view:calendar')) ||
    Boolean(user?.permissions.includes('manage:calendar'));
  const canManageBookings =
    isSuperadmin || Boolean(user?.permissions.includes('manage:bookings'));
  const canViewUnits =
    isSuperadmin ||
    Boolean(user?.permissions.includes('view:units')) ||
    Boolean(user?.permissions.includes('manage:units')) ||
    Boolean(user?.permissions.includes('manage:property'));

  const now = useMemo(() => new Date(), []);
  const openMonth = getCurrentYearMonth();
  const todayLabel = format(now, 'EEEE, MMMM d, yyyy');
  const firstName = user?.name?.trim().split(/\s+/)[0] || '';
  const greeting = getGreeting(now.getHours());

  // Core data queries
  const { data: bookingsData, isLoading: isBookingsLoading } = useQuery({
    queryKey: ['bookings', 'dashboard'],
    queryFn: () => listBookings({ per_page: 200, sort: 'check_in' }),
    enabled: canViewCalendar || canManageBookings || canViewUnits || isSuperadmin,
  });

  const { data: unitsData, isLoading: isUnitsLoading } = useQuery({
    queryKey: ['units', 'dashboard'],
    queryFn: () => listUnits({ per_page: 100 }),
    enabled: canViewUnits || canViewCalendar || canManageBookings || isSuperadmin,
  });

  const { data: propertiesData } = useQuery({
    queryKey: ['properties', 'dashboard'],
    queryFn: () => listProperties({ per_page: 100 }),
    enabled: canViewUnits || canViewCalendar || canManageBookings || isSuperadmin,
  });

  const bookings = useMemo(
    () => bookingsData?.data ?? [],
    [bookingsData?.data]
  );
  const units = useMemo(() => unitsData?.data ?? [], [unitsData?.data]);
  const properties = useMemo(
    () => propertiesData?.data ?? [],
    [propertiesData?.data]
  );

  const { activeMonth, anchorDate, isHistoricalFallback } = useMemo(
    () => resolveDashboardMonthAndAnchor(bookings, openMonth, now),
    [bookings, openMonth, now]
  );
  const priorMonth = useMemo(
    () => getPriorYearMonth(activeMonth),
    [activeMonth]
  );

  const { data: summaryData, isLoading: isSummaryLoading } = useQuery({
    queryKey: ['financial-summary', 'dashboard', activeMonth],
    queryFn: () => getFinancialSummary({ audit_month: activeMonth }),
    enabled: canViewFinancials,
  });

  const { data: priorSummaryData } = useQuery({
    queryKey: ['financial-summary', 'dashboard-prior', priorMonth],
    queryFn: () => getFinancialSummary({ audit_month: priorMonth }),
    enabled: canViewFinancials,
  });

  const { data: recentLedgerData, isLoading: isLedgerLoading } = useQuery({
    queryKey: ['ledger', 'dashboard-recent'],
    queryFn: () =>
      listLedger({
        sort: '-created_at',
        per_page: 12,
      }),
    enabled: canViewFinancials,
  });

  const recentLedger = useMemo(
    () => recentLedgerData?.data ?? [],
    [recentLedgerData?.data]
  );

  const totals = summaryData?.totals;
  const priorTotals = priorSummaryData?.totals;

  const revenueData = useMemo(
    () => buildRevenuePerformance(bookings, revenueRange, anchorDate),
    [bookings, revenueRange, anchorDate]
  );

  const portfolioHealth = useMemo(
    () =>
      buildPortfolioHealth(
        units,
        bookings,
        activeMonth,
        anchorDate,
        properties
      ),
    [units, bookings, activeMonth, anchorDate, properties]
  );

  const bookingSources = useMemo(
    () => buildBookingSources(bookings, activeMonth),
    [bookings, activeMonth]
  );

  const staysSummary = useMemo(
    () => buildUpcomingStays(bookings, anchorDate),
    [bookings, anchorDate]
  );

  const attentionItems = useMemo(
    () =>
      buildNeedsAttentionItems({
        units,
        bookings,
        activeMonth,
        anchorDate,
        canViewUnits,
        canViewCalendar,
      }),
    [units, bookings, activeMonth, anchorDate, canViewUnits, canViewCalendar]
  );

  const activityItems = useMemo(
    () =>
      buildRecentActivity({
        bookings,
        ledgerRows: recentLedger,
        anchorDate,
        canViewFinancials,
      }),
    [bookings, recentLedger, anchorDate, canViewFinancials]
  );

  const incomeDeltaPct = useMemo(
    () =>
      totals && priorTotals
        ? computePercentDelta(totals.income, priorTotals.income)
        : null,
    [totals, priorTotals]
  );

  const netProfitDeltaPct = useMemo(
    () => getEffectiveFinancialDelta(totals, priorTotals),
    [totals, priorTotals]
  );

  const monthMtdRevenue =
    canViewFinancials && totals ? totals.income : revenueData.total;

  const showMiddleThreeCol = canViewFinancials;

  const kpiCardClass =
    'group text-left rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]/25 p-5 flex items-start justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]';

  return (
    <div className="space-y-5 pb-8">
      {/* Greeting Header & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wider uppercase text-[var(--brand)]">
            {todayLabel}
            {isHistoricalFallback && (
              <span className="normal-case tracking-normal font-medium text-[var(--text-muted)]">
                {' '}
                · Showing latest activity ({formatAuditMonthLabel(activeMonth)})
              </span>
            )}
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)] mt-1">
            {greeting}
            {firstName ? `, ${firstName}` : ''}.
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Here is what is happening across KatriuM Staycations today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canViewCalendar && (
            <Link
              to="/calendar"
              className="h-9 px-3.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Calendar
                className="size-3.5 text-[var(--brand)]"
                aria-hidden="true"
              />
              <span>View Calendar</span>
            </Link>
          )}
          {canManageBookings && (
            <button
              type="button"
              onClick={() => setIsCreateBookingOpen(true)}
              className="h-9 px-3.5 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Create Booking</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 1: 4 Interactive KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Revenue MTD */}
        <button
          type="button"
          onClick={() => setActiveKpi('revenue')}
          className={kpiCardClass}
        >
          <div className="min-w-0">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--text-secondary)] inline-flex items-center gap-1">
              Revenue MTD
              <ChevronRight
                className="size-3 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 transition-all"
                aria-hidden="true"
              />
            </span>
            <span className="font-serif text-3xl font-semibold text-[var(--text-primary)] tabular-nums mt-2 block leading-none">
              {isSummaryLoading && canViewFinancials
                ? '—'
                : formatCompactPHP(monthMtdRevenue)}
            </span>
            <p className="text-xs text-[var(--text-secondary)] mt-2.5 tabular-nums">
              {incomeDeltaPct !== null ? (
                <>
                  <span
                    className={`font-semibold ${
                      incomeDeltaPct >= 0
                        ? 'text-[var(--sage-text)]'
                        : 'text-[var(--danger-text)]'
                    }`}
                  >
                    {incomeDeltaPct >= 0 ? '+' : ''}
                    {incomeDeltaPct.toFixed(1)}%
                  </span>{' '}
                  vs. {formatShortMonthName(priorMonth)}
                </>
              ) : (
                formatAuditMonthLabel(activeMonth)
              )}
            </p>
          </div>
          <div className="size-9 rounded-lg bg-[var(--brand-subtle)] text-[var(--brand)] flex items-center justify-center shrink-0">
            <Banknote className="size-4.5" aria-hidden="true" />
          </div>
        </button>

        {/* Occupancy */}
        <button
          type="button"
          onClick={() => setActiveKpi('occupancy')}
          className={kpiCardClass}
        >
          <div className="min-w-0">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--text-secondary)] inline-flex items-center gap-1">
              Occupancy
              <ChevronRight
                className="size-3 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 transition-all"
                aria-hidden="true"
              />
            </span>
            <span className="font-serif text-3xl font-semibold text-[var(--text-primary)] tabular-nums mt-2 block leading-none">
              {isUnitsLoading || isBookingsLoading
                ? '—'
                : `${portfolioHealth.averageOccupancy}%`}
            </span>
            <p className="text-xs text-[var(--text-secondary)] mt-2.5 tabular-nums">
              {portfolioHealth.averageDelta !== 0 ? (
                <>
                  <span
                    className={`font-semibold ${
                      portfolioHealth.averageDelta >= 0
                        ? 'text-[var(--sage-text)]'
                        : 'text-[var(--danger-text)]'
                    }`}
                  >
                    {portfolioHealth.averageDelta > 0 ? '+' : ''}
                    {portfolioHealth.averageDelta}%
                  </span>{' '}
                  portfolio average
                </>
              ) : (
                'portfolio average'
              )}
            </p>
          </div>
          <div className="size-9 rounded-lg bg-[var(--brand-subtle)] text-[var(--brand)] flex items-center justify-center shrink-0">
            <Home className="size-4.5" aria-hidden="true" />
          </div>
        </button>

        {/* Active Stays */}
        <button
          type="button"
          onClick={() => setActiveKpi('active_stays')}
          className={kpiCardClass}
        >
          <div className="min-w-0">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--text-secondary)] inline-flex items-center gap-1">
              Active Stays
              <ChevronRight
                className="size-3 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 transition-all"
                aria-hidden="true"
              />
            </span>
            <span className="font-serif text-3xl font-semibold text-[var(--text-primary)] tabular-nums mt-2 block leading-none">
              {isBookingsLoading ? '—' : staysSummary.activeGuestsCount}
            </span>
            <p className="text-xs text-[var(--text-secondary)] mt-2.5">
              {staysSummary.activeGuestsCount === 1
                ? 'guest staying today'
                : 'guests staying today'}
            </p>
          </div>
          <div className="size-9 rounded-lg bg-[var(--brand-subtle)] text-[var(--brand)] flex items-center justify-center shrink-0">
            <Users className="size-4.5" aria-hidden="true" />
          </div>
        </button>

        {/* Next 7 Days */}
        <button
          type="button"
          onClick={() => setActiveKpi('next_7_days')}
          className={kpiCardClass}
        >
          <div className="min-w-0">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--text-secondary)] inline-flex items-center gap-1">
              Next 7 Days
              <ChevronRight
                className="size-3 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 transition-all"
                aria-hidden="true"
              />
            </span>
            <span className="font-serif text-3xl font-semibold text-[var(--text-primary)] tabular-nums mt-2 block leading-none">
              {isBookingsLoading ? '—' : staysSummary.next7DaysCount}
            </span>
            <p className="text-xs text-[var(--text-secondary)] mt-2.5 tabular-nums">
              <span className="font-semibold text-[var(--sage-text)]">
                {staysSummary.next7DaysReadyCount} ready
              </span>{' '}
              upcoming arrival{staysSummary.next7DaysCount === 1 ? '' : 's'}
            </p>
          </div>
          <div className="size-9 rounded-lg bg-[var(--brand-subtle)] text-[var(--brand)] flex items-center justify-center shrink-0">
            <CalendarCheck2 className="size-4.5" aria-hidden="true" />
          </div>
        </button>
      </div>

      {/* Row 2: Needs Attention + Revenue Performance (swapped positions) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-5 flex flex-col [&>section]:flex-1">
          <NeedsAttentionCard
            items={attentionItems}
            isLoading={isBookingsLoading || isUnitsLoading}
          />
        </div>
        <div className="xl:col-span-7 flex flex-col [&>section]:flex-1">
          <RevenuePerformanceCard
            data={revenueData}
            range={revenueRange}
            onRangeChange={setRevenueRange}
            isLoading={isBookingsLoading}
          />
        </div>
      </div>

      {/* Row 3: Property Health + Financial Snapshot + Booking Sources */}
      <div
        className={`grid grid-cols-1 gap-4 items-stretch ${
          showMiddleThreeCol
            ? 'lg:grid-cols-2 xl:grid-cols-3'
            : 'lg:grid-cols-2'
        }`}
      >
        <div className="flex flex-col [&>section]:flex-1">
          <PortfolioHealthCard
            data={portfolioHealth}
            activeMonth={activeMonth}
            canViewUnits={canViewUnits}
            isLoading={isUnitsLoading || isBookingsLoading}
          />
        </div>

        {canViewFinancials && (
          <div className="flex flex-col [&>section]:flex-1">
            <FinancialSnapshotCard
              activeMonth={activeMonth}
              priorMonth={priorMonth}
              totals={totals}
              netDeltaPct={netProfitDeltaPct}
              isLoading={isSummaryLoading}
            />
          </div>
        )}

        <div className="flex flex-col [&>section]:flex-1">
          <BookingSourcesCard
            data={bookingSources}
            activeMonth={activeMonth}
            isLoading={isBookingsLoading}
          />
        </div>
      </div>

      {/* Row 4: Upcoming Stays + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-8 flex flex-col [&>section]:flex-1">
          <UpcomingStaysCard
            stays={staysSummary.stays}
            canViewCalendar={canViewCalendar}
            isLoading={isBookingsLoading}
          />
        </div>
        <div className="xl:col-span-4 flex flex-col [&>section]:flex-1">
          <RecentActivityCard
            items={activityItems}
            isLoading={
              isBookingsLoading || (canViewFinancials && isLedgerLoading)
            }
          />
        </div>
      </div>

      {/* KPI Breakdown Slide-Over Drawer */}
      <KpiBreakdownDrawer
        activeKpi={activeKpi}
        onClose={() => setActiveKpi(null)}
        activeMonth={activeMonth}
        priorMonth={priorMonth}
        anchorDate={anchorDate}
        canViewFinancials={canViewFinancials}
        canViewCalendar={canViewCalendar}
        canViewUnits={canViewUnits}
        monthMtdRevenue={monthMtdRevenue}
        incomeDeltaPct={incomeDeltaPct}
        summaryData={summaryData}
        priorSummaryData={priorSummaryData}
        revenueData={revenueData}
        portfolioHealth={portfolioHealth}
        activeGuestsCount={staysSummary.activeGuestsCount}
        activeInHouseCount={staysSummary.activeInHouseCount}
        activeStays={staysSummary.activeStays}
        next7DaysCount={staysSummary.next7DaysCount}
        next7DaysReadyCount={staysSummary.next7DaysReadyCount}
        next7DaysStays={staysSummary.next7DaysStays}
      />

      {/* Create Booking Modal */}
      <BookingFormModal
        isOpen={isCreateBookingOpen}
        onClose={() => setIsCreateBookingOpen(false)}
        units={units}
        onBookingCreated={() => {
          queryClient.invalidateQueries({ queryKey: ['bookings'] });
          queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
          queryClient.invalidateQueries({ queryKey: ['ledger'] });
        }}
      />
    </div>
  );
}