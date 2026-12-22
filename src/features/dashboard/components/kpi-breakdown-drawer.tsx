import { useEffect, useMemo } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { format, addDays } from 'date-fns';
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CalendarCheck2,
  Check,
  Clock,
  Home,
  Users,
  X,
} from 'lucide-react';
import {
  formatAuditMonthLabel,
  type SummaryResponse,
} from '@/features/financials/ledger-types';
import {
  formatCompactPHP,
  formatShortMonthName,
  type ActiveStayBreakdownItem,
  type PortfolioHealthData,
  type RevenuePerformanceData,
  type UpcomingStayItem,
} from '../dashboard-metrics';

export type DashboardKpiKey =
  | 'revenue'
  | 'occupancy'
  | 'active_stays'
  | 'next_7_days';

interface KpiBreakdownDrawerProps {
  activeKpi: DashboardKpiKey | null;
  onClose: () => void;
  activeMonth: string;
  priorMonth: string;
  anchorDate: Date;
  canViewFinancials: boolean;
  canViewCalendar: boolean;
  canViewUnits: boolean;
  monthMtdRevenue: number;
  incomeDeltaPct: number | null;
  summaryData?: SummaryResponse;
  priorSummaryData?: SummaryResponse;
  revenueData: RevenuePerformanceData;
  portfolioHealth: PortfolioHealthData;
  activeGuestsCount: number;
  activeInHouseCount: number;
  activeStays: ActiveStayBreakdownItem[];
  next7DaysCount: number;
  next7DaysReadyCount: number;
  next7DaysStays: UpcomingStayItem[];
}

const KPI_META: Record<
  DashboardKpiKey,
  { title: string; icon: typeof Banknote }
> = {
  revenue: { title: 'Revenue MTD Breakdown', icon: Banknote },
  occupancy: { title: 'Occupancy Breakdown', icon: Home },
  active_stays: { title: 'Active Stays Breakdown', icon: Users },
  next_7_days: { title: 'Next 7 Days Arrivals', icon: CalendarCheck2 },
};

export function KpiBreakdownDrawer({
  activeKpi,
  onClose,
  activeMonth,
  priorMonth,
  anchorDate,
  canViewFinancials,
  canViewCalendar,
  canViewUnits,
  monthMtdRevenue,
  incomeDeltaPct,
  summaryData,
  priorSummaryData,
  revenueData,
  portfolioHealth,
  activeGuestsCount,
  activeInHouseCount,
  activeStays,
  next7DaysCount,
  next7DaysReadyCount,
  next7DaysStays,
}: KpiBreakdownDrawerProps) {
  useEffect(() => {
    if (!activeKpi) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeKpi, onClose]);

  const incomeByCategory = useMemo(() => {
    if (!summaryData?.data) return [];
    const map = new Map<string, number>();
    for (const unitSummary of summaryData.data) {
      for (const line of unitSummary.income.lines) {
        if (line.amount === 0) continue;
        map.set(line.name, (map.get(line.name) ?? 0) + line.amount);
      }
    }
    return Array.from(map.entries())
      .map(([label, amount]) => ({ label, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [summaryData]);

  const incomeByUnit = useMemo(() => {
    if (!summaryData?.data) return [];
    return [...summaryData.data]
      .filter((u) => u.income.total > 0)
      .sort((a, b) => b.income.total - a.income.total);
  }, [summaryData]);

  const totalAdults = useMemo(
    () => activeStays.reduce((acc, s) => acc + s.adults, 0),
    [activeStays]
  );
  const totalChildren = useMemo(
    () => activeStays.reduce((acc, s) => acc + s.children, 0),
    [activeStays]
  );

  const pendingArrivalsCount = useMemo(
    () => next7DaysStays.filter((s) => s.readiness === 'pending_payment').length,
    [next7DaysStays]
  );
  const syncIssueArrivalsCount = useMemo(
    () => next7DaysStays.filter((s) => s.readiness === 'sync_issue').length,
    [next7DaysStays]
  );

  const meta = activeKpi ? KPI_META[activeKpi] : null;
  const HeaderIcon = meta?.icon ?? Banknote;

  return (
    <AnimatePresence>
      {activeKpi && meta && (
        <>
          <motion.div
            key="kpi-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.45 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black z-40"
          />

          <motion.aside
            key="kpi-drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label={meta.title}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="fixed inset-y-0 right-0 w-full max-w-lg bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] shadow-2xl z-50 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="size-8 rounded-lg bg-[var(--brand-subtle)] text-[var(--brand)] flex items-center justify-center shrink-0">
                  <HeaderIcon className="size-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] leading-tight truncate">
                    {meta.title}
                  </h2>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {activeKpi === 'active_stays'
                      ? `As of ${format(anchorDate, 'MMMM d, yyyy')}`
                      : activeKpi === 'next_7_days'
                      ? `${format(anchorDate, 'MMM d')} – ${format(
                          addDays(anchorDate, 7),
                          'MMM d, yyyy'
                        )}`
                      : formatAuditMonthLabel(activeMonth)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="size-8 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                aria-label="Close breakdown drawer"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {activeKpi === 'revenue' && (
                <>
                  <div className="rounded-xl bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] p-4">
                    <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                      {canViewFinancials ? 'Total Money In' : 'Confirmed Booking Value'}
                    </span>
                    <div className="flex items-baseline justify-between gap-3 mt-1">
                      <span className="font-serif text-3xl font-semibold text-[var(--text-primary)] tabular-nums">
                        {formatCompactPHP(monthMtdRevenue)}
                      </span>
                      {incomeDeltaPct !== null && (
                        <span
                          className={`text-xs font-semibold tabular-nums ${
                            incomeDeltaPct >= 0
                              ? 'text-[var(--sage-text)]'
                              : 'text-[var(--danger-text)]'
                          }`}
                        >
                          {incomeDeltaPct >= 0 ? '+' : ''}
                          {incomeDeltaPct.toFixed(1)}% vs.{' '}
                          {formatShortMonthName(priorMonth)}
                        </span>
                      )}
                    </div>
                    {canViewFinancials && priorSummaryData?.totals && (
                      <p className="text-xs text-[var(--text-secondary)] mt-2 tabular-nums">
                        Calculated from {formatAuditMonthLabel(activeMonth)} ledger
                        Money In ({formatCompactPHP(monthMtdRevenue)}) compared to{' '}
                        {formatShortMonthName(priorMonth)} (
                        {formatCompactPHP(priorSummaryData.totals.income)}).
                      </p>
                    )}
                    {!canViewFinancials && (
                      <p className="text-xs text-[var(--text-secondary)] mt-2 tabular-nums">
                        Sum of confirmed booking value across{' '}
                        {revenueData.bookingCount} booking
                        {revenueData.bookingCount === 1 ? '' : 's'} in the active
                        timeframe.
                      </p>
                    )}
                  </div>

                  {canViewFinancials && incomeByCategory.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        Money In by Category
                      </h3>
                      <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                        {incomeByCategory.map((cat) => {
                          const share =
                            monthMtdRevenue > 0
                              ? Math.round((cat.amount / monthMtdRevenue) * 100)
                              : 0;
                          return (
                            <div
                              key={cat.label}
                              className="py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <span className="text-[var(--text-primary)] truncate">
                                {cat.label}
                              </span>
                              <div className="flex items-center gap-3 shrink-0 tabular-nums">
                                <span className="text-[11px] text-[var(--text-muted)]">
                                  {share}%
                                </span>
                                <span className="font-semibold text-[var(--text-primary)] w-24 text-right">
                                  {formatCompactPHP(cat.amount)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {canViewFinancials && incomeByUnit.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        Money In by Unit
                      </h3>
                      <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                        {incomeByUnit.map((unitSummary) => (
                          <div
                            key={unitSummary.unit.id}
                            className="py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[var(--text-primary)] truncate">
                                {unitSummary.unit.name}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                                {unitSummary.unit.display_code} ·{' '}
                                {unitSummary.check_ins} check-in
                                {unitSummary.check_ins === 1 ? '' : 's'} ·{' '}
                                {unitSummary.nights} night
                                {unitSummary.nights === 1 ? '' : 's'}
                              </p>
                            </div>
                            <span className="font-semibold text-[var(--text-primary)] tabular-nums shrink-0">
                              {formatCompactPHP(unitSummary.income.total)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {canViewFinancials && incomeByUnit.length === 0 && (
                    <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                      No Money In entries recorded for{' '}
                      {formatAuditMonthLabel(activeMonth)}.
                    </p>
                  )}
                </>
              )}

              {activeKpi === 'occupancy' && (
                <>
                  <div className="rounded-xl bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] p-4">
                    <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                      Portfolio Average Occupancy
                    </span>
                    <div className="flex items-baseline justify-between gap-3 mt-1">
                      <span className="font-serif text-3xl font-semibold text-[var(--text-primary)] tabular-nums">
                        {portfolioHealth.averageOccupancy}%
                      </span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          portfolioHealth.averageDelta === 0
                            ? 'text-[var(--text-muted)]'
                            : portfolioHealth.averageDelta > 0
                            ? 'text-[var(--sage-text)]'
                            : 'text-[var(--danger-text)]'
                        }`}
                      >
                        {portfolioHealth.averageDelta > 0 ? '+' : ''}
                        {portfolioHealth.averageDelta}% vs.{' '}
                        {formatShortMonthName(priorMonth)}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-2 tabular-nums">
                      Average across {portfolioHealth.items.length} active
                      top-level unit{portfolioHealth.items.length === 1 ? '' : 's'}{' '}
                      ({portfolioHealth.totalNightsBooked} booked nights out of{' '}
                      {portfolioHealth.totalAvailableNights} available). Child-unit
                      bookings are rolled into their parent unit.
                    </p>
                  </div>

                  {portfolioHealth.properties.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        By Property
                      </h3>
                      <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                        {portfolioHealth.properties.map((prop) => (
                          <div
                            key={prop.propertyId}
                            className="py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[var(--text-primary)] truncate">
                                {prop.name}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                                {prop.nightsBooked} / {prop.availableNights}{' '}
                                nights · {prop.contributionPct}% of total booked
                              </p>
                            </div>
                            <span className="font-semibold text-[var(--text-primary)] tabular-nums shrink-0">
                              {prop.occupancyPct}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {portfolioHealth.items.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        By Unit
                      </h3>
                      <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                        {portfolioHealth.items.map((unit) => (
                          <div
                            key={unit.unitId}
                            className="py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[var(--text-primary)] truncate">
                                {unit.name}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                                {unit.displayCode} · {unit.nightsBooked} /{' '}
                                {unit.availableNights} nights
                              </p>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                              <span
                                className={`text-[11px] font-medium ${
                                  unit.deltaPct === 0
                                    ? 'text-[var(--text-muted)]'
                                    : unit.deltaPct > 0
                                    ? 'text-[var(--sage-text)]'
                                    : 'text-[var(--danger-text)]'
                                }`}
                              >
                                {unit.deltaPct > 0 ? '+' : ''}
                                {unit.deltaPct}%
                              </span>
                              <span className="font-semibold text-[var(--text-primary)] w-9 text-right">
                                {unit.occupancyPct}%
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {activeKpi === 'active_stays' && (
                <>
                  <div className="rounded-xl bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] p-4">
                    <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                      Guests Staying Today
                    </span>
                    <div className="flex items-baseline gap-2.5 mt-1">
                      <span className="font-serif text-3xl font-semibold text-[var(--text-primary)] tabular-nums">
                        {activeGuestsCount}
                      </span>
                      <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                        across {activeInHouseCount} active booking
                        {activeInHouseCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-2 tabular-nums">
                      Total headcount of {totalAdults} adult
                      {totalAdults === 1 ? '' : 's'}
                      {totalChildren > 0
                        ? ` + ${totalChildren} child${
                            totalChildren === 1 ? '' : 'ren'
                          }`
                        : ''}{' '}
                      checked in on {format(anchorDate, 'MMMM d, yyyy')}.
                    </p>
                  </div>

                  {activeStays.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-8 text-center">
                      No guests are currently staying on{' '}
                      {format(anchorDate, 'MMMM d, yyyy')}.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        Active Bookings Contributing to Headcount
                      </h3>
                      <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                        {activeStays.map((stay) => (
                          <div
                            key={stay.id}
                            className="py-3 flex items-start justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[var(--text-primary)] truncate">
                                {stay.guestName}
                              </p>
                              <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                                {stay.unitName} · {stay.channel}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                                {stay.stayLabel}
                              </p>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              <span className="font-semibold text-[var(--text-primary)] block">
                                {stay.guestCount}{' '}
                                {stay.guestCount === 1 ? 'guest' : 'guests'}
                              </span>
                              <span className="text-[11px] text-[var(--text-muted)] block mt-0.5">
                                {stay.adults}A
                                {stay.children > 0 ? ` + ${stay.children}C` : ''}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {activeKpi === 'next_7_days' && (
                <>
                  <div className="rounded-xl bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] p-4">
                    <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                      Upcoming Arrivals (7-Day Window)
                    </span>
                    <span className="font-serif text-3xl font-semibold text-[var(--text-primary)] tabular-nums mt-1 block">
                      {next7DaysCount}
                    </span>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs mt-2 tabular-nums">
                      <span className="text-[var(--sage-text)] font-medium">
                        {next7DaysReadyCount} ready
                      </span>
                      <span className="text-[var(--warn-text)] font-medium">
                        {pendingArrivalsCount} payment due
                      </span>
                      {syncIssueArrivalsCount > 0 && (
                        <span className="text-[var(--danger-text)] font-medium">
                          {syncIssueArrivalsCount} sync issue
                        </span>
                      )}
                    </div>
                  </div>

                  {next7DaysStays.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-8 text-center">
                      No arrivals scheduled in the next 7 days.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        Scheduled Check-Ins
                      </h3>
                      <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                        {next7DaysStays.map((stay) => (
                          <div
                            key={stay.id}
                            className="py-3 flex items-start justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[var(--text-primary)] truncate">
                                {stay.guestName}
                              </p>
                              <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                                {stay.unitName} · {stay.channel}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                                {stay.stayLabel}
                              </p>
                            </div>
                            <div className="text-right shrink-0 tabular-nums space-y-1">
                              <span className="font-semibold text-[var(--text-primary)] block">
                                {formatCompactPHP(stay.bookingValue)}
                              </span>
                              {stay.readiness === 'ready' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--sage-text)]">
                                  <Check className="size-3" aria-hidden="true" />
                                  {stay.readinessLabel}
                                </span>
                              ) : stay.readiness === 'sync_issue' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--danger-text)]">
                                  <AlertCircle
                                    className="size-3"
                                    aria-hidden="true"
                                  />
                                  {stay.readinessLabel}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--warn-text)]">
                                  <Clock className="size-3" aria-hidden="true" />
                                  {stay.readinessLabel}
                                  {stay.balanceDue > 0
                                    ? ` (${formatCompactPHP(stay.balanceDue)})`
                                    : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 flex items-center justify-between gap-3 shrink-0">
              {activeKpi === 'revenue' && canViewFinancials ? (
                <div className="flex items-center gap-4">
                  <Link
                    to={`/ledger?audit_month=${activeMonth}`}
                    onClick={onClose}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand)] hover:underline"
                  >
                    <span>Financial Statement</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    to={`/financial-ledger?audit_month=${activeMonth}`}
                    onClick={onClose}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
                  >
                    <span>View Ledger</span>
                  </Link>
                </div>
              ) : activeKpi === 'occupancy' && canViewUnits ? (
                <Link
                  to="/units"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand)] hover:underline"
                >
                  <span>Open Property Management</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              ) : canViewCalendar ? (
                <Link
                  to="/calendar"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand)] hover:underline"
                >
                  <span>Open Booking Calendar</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={onClose}
                className="h-8 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
