import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { formatAuditMonthLabel } from '@/features/financials/ledger-types';
import type { PortfolioHealthData } from '../dashboard-metrics';

interface PortfolioHealthCardProps {
  data: PortfolioHealthData;
  activeMonth: string;
  canViewUnits: boolean;
  isLoading?: boolean;
}

function getBarColorClass(occupancyPct: number): string {
  if (occupancyPct >= 65) return 'bg-[var(--cta)]';
  if (occupancyPct >= 30) return 'bg-[var(--cta)]/70';
  if (occupancyPct > 0) return 'bg-[var(--warn-text)]/55';
  return 'bg-[var(--border-strong)]';
}

export function PortfolioHealthCard({
  data,
  activeMonth,
  canViewUnits,
  isLoading = false,
}: PortfolioHealthCardProps) {
  return (
    <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-5">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] leading-tight">
              Portfolio Health
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Occupancy by unit · {formatAuditMonthLabel(activeMonth)}
            </p>
          </div>
          {canViewUnits && (
            <Link
              to="/units"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand)] hover:text-[var(--brand-nav-text)] hover:underline whitespace-nowrap shrink-0"
            >
              <span>All units</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="h-3.5 w-2/3 rounded bg-[var(--bg-subtle)] animate-pulse" />
                <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] animate-pulse" />
              </div>
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--text-muted)]">
            No active units found in portfolio.
          </div>
        ) : (
          <div className="space-y-3.5">
            {data.items.slice(0, 6).map((item) => {
              const deltaPositive = item.deltaPct >= 0;
              return (
                <div key={item.unitId} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span
                      className="font-medium text-[var(--text-primary)] truncate min-w-0"
                      title={`${item.name} (${item.displayCode})`}
                    >
                      {item.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span
                        className={`text-[11px] font-medium ${
                          item.deltaPct === 0
                            ? 'text-[var(--text-muted)]'
                            : deltaPositive
                            ? 'text-[var(--sage-text)]'
                            : 'text-[var(--danger-text)]'
                        }`}
                      >
                        {item.deltaPct > 0 ? '+' : ''}
                        {item.deltaPct}%
                      </span>
                      <span className="font-semibold text-[var(--text-primary)] w-9 text-right">
                        {item.occupancyPct}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${getBarColorClass(
                        item.occupancyPct
                      )}`}
                      style={{
                        width: `${Math.max(item.occupancyPct > 0 ? 4 : 0, item.occupancyPct)}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-3 gap-3">
        <div>
          <span className="font-serif text-xl font-semibold text-[var(--text-primary)] tabular-nums block leading-tight">
            {data.averageOccupancy}%
          </span>
          <span className="text-[11px] text-[var(--text-secondary)]">
            Average
          </span>
        </div>
        <div>
          <span className="font-serif text-xl font-semibold text-[var(--text-primary)] tabular-nums block leading-tight">
            {data.activeCount}
          </span>
          <span className="text-[11px] text-[var(--text-secondary)]">
            Active
          </span>
        </div>
        <div>
          <span className="font-serif text-xl font-semibold text-[var(--text-primary)] tabular-nums block leading-tight">
            {data.idleCount}
          </span>
          <span className="text-[11px] text-[var(--text-secondary)]">Idle</span>
        </div>
      </div>
    </section>
  );
}
