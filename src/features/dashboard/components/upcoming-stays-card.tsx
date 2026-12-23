import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import {
  formatCompactPHP,
  type UpcomingStayItem,
} from '../dashboard-metrics';

interface UpcomingStaysCardProps {
  stays: UpcomingStayItem[];
  canViewCalendar: boolean;
  isLoading?: boolean;
}

export function UpcomingStaysCard({
  stays,
  canViewCalendar,
  isLoading = false,
}: UpcomingStaysCardProps) {
  return (
    <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden flex flex-col">
      <div className="p-5 pb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] leading-tight">
            Upcoming Stays
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Next arrivals and departures across the portfolio
          </p>
        </div>
        {canViewCalendar && (
          <Link
            to="/calendar"
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand)] hover:text-[var(--brand-nav-text)] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Open calendar</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>

      {isLoading ? (
        <div className="p-5 pt-2 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-11 rounded-lg bg-[var(--bg-subtle)] animate-pulse"
            />
          ))}
        </div>
      ) : stays.length === 0 ? (
        <div className="p-8 text-center text-xs text-[var(--text-muted)]">
          No upcoming stays scheduled.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-y border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 text-[11px] font-semibold text-[var(--text-secondary)]">
                <th className="py-2.5 pl-5 pr-3 whitespace-nowrap">Guest</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Unit</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Stay dates</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Booking Source</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  Booking value
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                <th className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
              {stays.map((stay) => (
                <tr
                  key={stay.id}
                  className="hover:bg-[var(--bg-hover)]/35 transition-colors"
                >
                  <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                    <span className="font-semibold text-[var(--text-primary)] block">
                      {stay.guestName}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] tabular-nums block">
                      {stay.guestContact}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[var(--text-primary)] max-w-[200px] truncate">
                    {stay.unitName}
                  </td>
                  <td className="py-3 px-3 text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                    {stay.stayLabel}
                  </td>
                  <td className="py-3 px-3 text-[var(--text-primary)] whitespace-nowrap">
                    {stay.channel}
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                    {formatCompactPHP(stay.bookingValue)}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {stay.readiness === 'ready' ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--sage-text)]">
                        <span className="size-1.5 rounded-full bg-[var(--sage-text)] shrink-0" aria-hidden="true" />
                        <span>{stay.readinessLabel}</span>
                      </span>
                    ) : stay.readiness === 'sync_issue' ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--danger-text)]">
                        <span className="size-1.5 rounded-full bg-[var(--danger-text)] shrink-0" aria-hidden="true" />
                        <span>{stay.readinessLabel}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--warn-text)]">
                        <span className="size-1.5 rounded-full bg-[var(--warn-text)] shrink-0" aria-hidden="true" />
                        <span>{stay.readinessLabel}</span>
                      </span>
                    )}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                    {canViewCalendar && (
                      <Link
                        to={stay.to}
                        className="inline-flex items-center justify-center h-7 px-3 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] transition-colors"
                      >
                        View
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
