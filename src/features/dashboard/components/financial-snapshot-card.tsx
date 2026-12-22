import { Link } from 'react-router';
import { ArrowRight, TrendingDown, TrendingUp } from 'lucide-react';
import {
  formatAuditMonthLabel,
  type SummaryTotals,
} from '@/features/financials/ledger-types';
import {
  formatCompactPHP,
  formatShortMonthName,
} from '../dashboard-metrics';

interface FinancialSnapshotCardProps {
  activeMonth: string;
  priorMonth: string;
  totals?: SummaryTotals;
  netDeltaPct: number | null;
  isLoading?: boolean;
}

export function FinancialSnapshotCard({
  activeMonth,
  priorMonth,
  totals,
  netDeltaPct,
  isLoading = false,
}: FinancialSnapshotCardProps) {
  const isPositive = netDeltaPct !== null && netDeltaPct >= 0;

  return (
    <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] leading-tight">
            Financial Snapshot
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Month to date · {formatAuditMonthLabel(activeMonth)}
          </p>
        </div>
        <Link
          to={`/ledger?audit_month=${activeMonth}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand)] hover:text-[var(--brand-nav-text)] hover:underline whitespace-nowrap shrink-0"
        >
          <span>Statement</span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <div className="h-[104px] rounded-xl bg-[var(--bg-subtle)] animate-pulse" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-[68px] rounded-xl bg-[var(--bg-subtle)] animate-pulse" />
            <div className="h-[68px] rounded-xl bg-[var(--bg-subtle)] animate-pulse" />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl px-4 py-4 bg-[var(--cta)] text-[var(--cta-fg)]">
            <span className="text-[11px] font-medium tracking-wider uppercase text-[var(--cta-fg)]/80 block">
              Net operating income
            </span>
            <span className="font-serif text-3xl font-semibold tracking-tight tabular-nums mt-1 block">
              {formatCompactPHP(totals?.net_profit ?? 0)}
            </span>
            <div className="flex items-center gap-1.5 mt-1.5 text-xs">
              {netDeltaPct !== null ? (
                <>
                  {isPositive ? (
                    <TrendingUp
                      className="size-3.5 text-[var(--cta-fg)]/90"
                      aria-hidden="true"
                    />
                  ) : (
                    <TrendingDown
                      className="size-3.5 text-[var(--danger-border)]"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`font-medium tabular-nums ${
                      isPositive
                        ? 'text-[var(--cta-fg)]/90'
                        : 'text-[var(--danger-border)]'
                    }`}
                  >
                    {Math.abs(netDeltaPct).toFixed(1)}%{' '}
                    {isPositive ? 'ahead of' : 'behind'}{' '}
                    {formatShortMonthName(priorMonth)}
                  </span>
                </>
              ) : (
                <span className="text-[var(--cta-fg)]/80">
                  {totals?.units_count ?? 0} active units counted
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl px-3.5 py-3 bg-[var(--sage-wash)]">
              <span className="text-xs font-medium text-[var(--sage-text)] block">
                Money In
              </span>
              <span className="font-serif text-lg font-semibold text-[var(--text-primary)] tabular-nums mt-0.5 block">
                {formatCompactPHP(totals?.income ?? 0)}
              </span>
            </div>

            <div className="rounded-xl px-3.5 py-3 bg-[var(--danger-wash)]">
              <span className="text-xs font-medium text-[var(--danger-text)] block">
                Money Out
              </span>
              <span className="font-serif text-lg font-semibold text-[var(--text-primary)] tabular-nums mt-0.5 block">
                {formatCompactPHP(totals?.expenses ?? 0)}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
