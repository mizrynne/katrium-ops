import React from 'react';
import type { UserResource } from '../types';

export type UserStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'INVITED';

interface UsersSummaryCardsProps {
  users: UserResource[];
  isLoading?: boolean;
  activeFilter: UserStatusFilter;
  onSelectStatus: (status: Exclude<UserStatusFilter, 'ALL'>) => void;
}

export const UsersSummaryCards: React.FC<UsersSummaryCardsProps> = ({
  users,
  isLoading = false,
  activeFilter,
  onSelectStatus,
}) => {
  const activeCount = users.filter((u) => u.is_active).length;
  const inactiveCount = users.filter((u) => !u.is_active && u.has_signed_in).length;
  const invitedCount = users.filter((u) => !u.is_active && !u.has_signed_in).length;

  const cards: {
    key: Exclude<UserStatusFilter, 'ALL'>;
    label: string;
    caption: string;
    count: number;
    dotClass: string;
    valueClass: string;
    activeClass: string;
  }[] = [
    {
      key: 'ACTIVE',
      label: 'Active',
      caption: 'Active accounts',
      count: activeCount,
      dotClass: 'bg-[var(--sage-text)]',
      valueClass: 'text-[var(--sage-text)]',
      activeClass: 'border-[var(--sage-border)] bg-[var(--sage-wash)]/45',
    },
    {
      key: 'INACTIVE',
      label: 'Inactive',
      caption: 'Deactivated accounts',
      count: inactiveCount,
      dotClass: 'bg-[var(--border-strong)]',
      valueClass: 'text-[var(--text-primary)]',
      activeClass: 'border-[var(--border-strong)] bg-[var(--bg-subtle)]/70',
    },
    {
      key: 'INVITED',
      label: 'Invited',
      caption: 'Pending first sign-in',
      count: invitedCount,
      dotClass: 'bg-[var(--warn-text)]',
      valueClass: 'text-[var(--warn-text)]',
      activeClass: 'border-[var(--warn-border)] bg-[var(--warn-wash)]/45',
    },
  ];

  return (
    <section
      aria-label="User status summary"
      className="shrink-0 grid grid-cols-1 sm:grid-cols-3 gap-3.5"
    >
      {cards.map((card) => {
        const isSelected = activeFilter === card.key;
        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelectStatus(card.key)}
            aria-pressed={isSelected}
            className={`text-left rounded-xl border px-4 sm:px-5 py-4 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 ${
              isSelected
                ? card.activeClass
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:bg-[var(--bg-hover)]/50 hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                <span
                  className={`size-2 rounded-full shrink-0 ${card.dotClass}`}
                  aria-hidden="true"
                />
                <span>{card.label}</span>
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                {card.caption}
              </span>
            </div>

            <div className="mt-2.5">
              {isLoading ? (
                <div className="h-8 w-12 rounded bg-[var(--bg-subtle)] animate-pulse" />
              ) : (
                <span
                  className={`font-serif text-3xl font-semibold tabular-nums leading-none ${card.valueClass}`}
                >
                  {card.count}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </section>
  );
};
