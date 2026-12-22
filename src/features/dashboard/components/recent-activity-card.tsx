import { Link } from 'react-router';
import {
  CalendarCheck2,
  CreditCard,
  FileSpreadsheet,
  History,
} from 'lucide-react';
import type { ActivityFeedItem } from '../dashboard-metrics';

interface RecentActivityCardProps {
  items: ActivityFeedItem[];
  isLoading?: boolean;
}

function getActivityMeta(kind: ActivityFeedItem['kind']) {
  switch (kind) {
    case 'payment':
      return {
        Icon: CreditCard,
        tone: 'bg-[var(--sage-wash)] text-[var(--sage-text)]',
      };
    case 'booking':
      return {
        Icon: CalendarCheck2,
        tone: 'bg-[var(--brand-nav-bg)] text-[var(--brand-nav-text)]',
      };
    case 'adjustment':
      return {
        Icon: History,
        tone: 'bg-[var(--warn-wash)] text-[var(--warn-text)]',
      };
    case 'ledger':
      return {
        Icon: FileSpreadsheet,
        tone: 'bg-[var(--brand-subtle)] text-[var(--brand)]',
      };
  }
}

export function RecentActivityCard({
  items,
  isLoading = false,
}: RecentActivityCardProps) {
  return (
    <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col gap-4">
      <div>
        <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] leading-tight">
          Recent Activity
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          Latest updates across bookings and ledger
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-10 rounded-lg bg-[var(--bg-subtle)] animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="py-10 text-center text-xs text-[var(--text-muted)]">
          No recent activity recorded yet.
        </div>
      ) : (
        <div className="space-y-1 -mx-2">
          {items.map((item) => {
            const { Icon, tone } = getActivityMeta(item.kind);
            return (
              <Link
                key={item.id}
                to={item.to}
                className="flex items-start gap-3 px-2 py-2 rounded-lg hover:bg-[var(--bg-hover)]/55 transition-colors"
              >
                <div
                  className={`size-8 rounded-lg shrink-0 flex items-center justify-center mt-0.5 ${tone}`}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[var(--text-primary)] leading-snug truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                    {item.relativeLabel} · {item.subtitle}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
