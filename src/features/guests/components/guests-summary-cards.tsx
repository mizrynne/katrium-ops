import React from 'react';
import {
  TactileGuestBookIcon,
  TactileKeycardIcon,
  TactileCrownIcon,
  TactileShieldAlertIcon,
} from '@/components/icons/tactile-micro-icons';
import type { Guest } from '../types';

interface GuestsSummaryCardsProps {
  guests: Guest[];
  totalCount?: number;
  isStaff: boolean;
}

export const GuestsSummaryCards: React.FC<GuestsSummaryCardsProps> = ({
  guests,
  totalCount,
  isStaff,
}) => {
  const totalGuests = totalCount ?? guests.length;
  const returningGuests = guests.filter(
    (g) => g.is_returning_guest ?? (g.total_stays !== undefined && g.total_stays >= 1)
  ).length;
  const vipGuests = guests.filter((g) => g.tag === 'vip').length;
  const blacklistedGuests = guests.filter((g) => g.tag === 'blacklisted').length;
  const returningPct = guests.length > 0 ? Math.round((returningGuests / guests.length) * 100) : 0;

  return (
    <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
      <div className="px-4 sm:px-5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)]">
        <h2 className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
          Guest Statistics
        </h2>
      </div>

      <div
        className={`grid gap-px bg-[var(--border-subtle)] ${
          isStaff ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1'
        }`}
      >
        <div className="bg-[var(--bg-surface)] px-4 sm:px-5 py-4 flex items-center gap-3.5">
          <TactileGuestBookIcon className="size-10 shrink-0" />
          <div className="min-w-0">
            <div className="font-serif text-2xl font-semibold text-[var(--text-primary)] tabular-nums leading-none">
              {totalGuests}
            </div>
            <span className="mt-1.5 block text-xs text-[var(--text-secondary)] truncate">
              Registered Guests
            </span>
          </div>
        </div>

        {isStaff && (
          <>
            <div className="bg-[var(--bg-surface)] px-4 sm:px-5 py-4 flex items-center gap-3.5">
              <TactileKeycardIcon className="size-10 shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-serif text-2xl font-semibold text-[var(--text-primary)] tabular-nums leading-none">
                    {returningGuests}
                  </span>
                  {totalGuests > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md text-[11px] font-medium bg-[var(--sage-wash)] border border-[var(--sage-border)] text-[var(--sage-text)] tabular-nums leading-none">
                      {returningPct}%
                    </span>
                  )}
                </div>
                <span className="mt-1.5 block text-xs text-[var(--text-secondary)] truncate">
                  Returning Guests
                </span>
              </div>
            </div>

            <div className="bg-[var(--bg-surface)] px-4 sm:px-5 py-4 flex items-center gap-3.5">
              <TactileCrownIcon className="size-10 shrink-0" />
              <div className="min-w-0">
                <div className="font-serif text-2xl font-semibold text-[var(--sage-text)] tabular-nums leading-none">
                  {vipGuests}
                </div>
                <span className="mt-1.5 block text-xs text-[var(--text-secondary)] truncate">
                  VIP Guests
                </span>
              </div>
            </div>

            <div className="bg-[var(--bg-surface)] px-4 sm:px-5 py-4 flex items-center gap-3.5">
              <TactileShieldAlertIcon
                className="size-10 shrink-0"
                active={blacklistedGuests > 0}
              />
              <div className="min-w-0">
                <div
                  className={`font-serif text-2xl font-semibold tabular-nums leading-none ${
                    blacklistedGuests > 0 ? 'text-[var(--danger-text)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  {blacklistedGuests}
                </div>
                <span className="mt-1.5 block text-xs text-[var(--text-secondary)] truncate">
                  Blacklisted
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
