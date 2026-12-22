import { Link } from 'react-router';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  FileWarning,
  History,
  RefreshCw,
} from 'lucide-react';
import type { AttentionItem } from '../dashboard-metrics';

interface NeedsAttentionCardProps {
  items: AttentionItem[];
  isLoading?: boolean;
}

function getItemIcon(kind: AttentionItem['kind']) {
  switch (kind) {
    case 'adjustment':
      return History;
    case 'missing_bill':
      return FileWarning;
    case 'pending_booking':
      return AlertCircle;
    case 'sync_error':
      return RefreshCw;
    case 'idle_unit':
      return CalendarClock;
  }
}

function getItemTone(severity: AttentionItem['severity']): string {
  switch (severity) {
    case 'danger':
      return 'bg-[var(--danger-wash)] text-[var(--danger-text)]';
    case 'warn':
      return 'bg-[var(--warn-wash)] text-[var(--warn-text)]';
    case 'info':
      return 'bg-[var(--brand-subtle)] text-[var(--brand)]';
  }
}

export function NeedsAttentionCard({
  items,
  isLoading = false,
}: NeedsAttentionCardProps) {
  return (
    <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col gap-4">
      <div>
        <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] leading-tight">
          Needs Attention
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          {items.length === 0
            ? 'All units active'
            : `${items.length} unit${items.length === 1 ? '' : 's'} with no booking for 3+ days`}
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-14 rounded-lg bg-[var(--bg-subtle)] animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex-1 min-h-[140px] flex flex-col items-center justify-center text-center gap-2 px-4">
          <CheckCircle2
            className="size-7 text-[var(--sage-text)]"
            aria-hidden="true"
          />
          <p className="text-xs font-medium text-[var(--text-primary)]">
            No idle units
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Parent units with no booking for 3+ days will appear here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-subtle)] -mx-2">
          {items.map((item) => {
            const Icon = getItemIcon(item.kind);
            return (
              <Link
                key={item.id}
                to={item.to}
                className="group flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-[var(--bg-hover)]/55 transition-colors"
              >
                <div
                  className={`size-9 rounded-lg shrink-0 flex items-center justify-center ${getItemTone(
                    item.severity
                  )}`}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[var(--text-primary)] leading-snug truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                    {item.subtitle}
                  </p>
                </div>
                <ChevronRight
                  className="size-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0 transition-colors"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
