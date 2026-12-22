import { getOtaConfig } from '@/features/bookings/types';
import {
  formatShortMonthName,
  type BookingSourcesData,
} from '../dashboard-metrics';

interface BookingSourcesCardProps {
  data: BookingSourcesData;
  activeMonth: string;
  isLoading?: boolean;
}

export function BookingSourcesCard({
  data,
  activeMonth,
  isLoading = false,
}: BookingSourcesCardProps) {
  const directDelta = data.directDeltaPct;

  return (
    <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-4">
      <div className="space-y-4">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] leading-tight">
            Booking Sources
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {data.totalBookings} confirmed booking
            {data.totalBookings === 1 ? '' : 's'} ·{' '}
            {formatShortMonthName(activeMonth)}
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            <div className="h-2.5 w-full rounded-full bg-[var(--bg-subtle)] animate-pulse" />
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-4 w-full rounded bg-[var(--bg-subtle)] animate-pulse"
              />
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--text-muted)]">
            No confirmed bookings in {formatShortMonthName(activeMonth)}.
          </div>
        ) : (
          <>
            <div
              className="h-2.5 w-full rounded-full overflow-hidden flex bg-[var(--bg-subtle)]"
              role="img"
              aria-label="Booking channel distribution"
            >
              {data.items.map((item) => {
                const ota = getOtaConfig(item.channel);
                return (
                  <div
                    key={item.channel}
                    className={ota.legendDot}
                    style={{ width: `${item.sharePct}%` }}
                    title={`${item.label}: ${item.sharePct}% (${item.count})`}
                  />
                );
              })}
            </div>

            <div className="space-y-2.5">
              {data.items.map((item) => {
                const ota = getOtaConfig(item.channel);
                return (
                  <div
                    key={item.channel}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`size-2 rounded-full shrink-0 ${ota.legendDot}`}
                        aria-hidden="true"
                      />
                      <span className="text-[var(--text-primary)] truncate">
                        {item.label}
                      </span>
                    </div>
                    <span className="font-semibold text-[var(--text-primary)] tabular-nums shrink-0">
                      {item.sharePct}%
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs gap-2">
        <span className="text-[var(--text-secondary)]">
          Ktrium booking share
        </span>
        <span
          className={`font-semibold tabular-nums ${
            directDelta !== null && directDelta < 0
              ? 'text-[var(--danger-text)]'
              : 'text-[var(--sage-text)]'
          }`}
        >
          {directDelta !== null && directDelta !== 0
            ? `${directDelta > 0 ? '+' : ''}${directDelta}%`
            : `${data.directSharePct}%`}
        </span>
      </div>
    </section>
  );
}
