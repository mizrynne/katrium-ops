import React from 'react';
import { Search, X, UserPlus, RefreshCw, Check } from 'lucide-react';
import { FilterPopover } from '@/components/ui/filter-popover';
import type { GuestTag } from '../types';

interface GuestsFilterBarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  tagFilter: GuestTag | 'ALL';
  onTagFilterChange: (tag: GuestTag | 'ALL') => void;
  returningFilter: boolean;
  onReturningFilterChange: (onlyReturning: boolean) => void;
  isStaff: boolean;
  canManageGuests: boolean;
  onOpenCreate: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export const GuestsFilterBar: React.FC<GuestsFilterBarProps> = ({
  searchTerm,
  onSearchChange,
  tagFilter,
  onTagFilterChange,
  returningFilter,
  onReturningFilterChange,
  isStaff,
  canManageGuests,
  onOpenCreate,
  onRefresh,
  isRefreshing = false,
}) => {
  const activeFilterCount =
    (tagFilter !== 'ALL' ? 1 : 0) + (returningFilter ? 1 : 0);

  const handleResetFilters = () => {
    onTagFilterChange('ALL');
    onReturningFilterChange(false);
  };

  return (
    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
      <div className="relative flex-1 max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[var(--text-muted)] pointer-events-none" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={
            isStaff
              ? 'Search guests by name, email, or phone...'
              : 'Search guests by name...'
          }
          className="w-full h-10 pl-10 pr-9 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] transition-colors placeholder:text-[var(--text-muted)]"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-md hover:bg-[var(--bg-subtle)] cursor-pointer"
            title="Clear search"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 self-end md:self-auto">
        {isStaff && (
          <FilterPopover
            activeCount={activeFilterCount}
            onReset={handleResetFilters}
          >
            <div>
              <span className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                Guest Tier
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['ALL', 'regular', 'vip', 'blacklisted'] as const).map((tag) => {
                  const isActive = tagFilter === tag;
                  const label =
                    tag === 'ALL'
                      ? 'All Tiers'
                      : tag === 'regular'
                      ? 'Regular'
                      : tag === 'vip'
                      ? 'VIP'
                      : 'Blacklisted';

                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => onTagFilterChange(tag)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer text-left ${
                        isActive
                          ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] font-semibold'
                          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <span className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                Stay History
              </span>
              <button
                type="button"
                onClick={() => onReturningFilterChange(!returningFilter)}
                className={`w-full px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                  returningFilter
                    ? 'bg-[var(--sage-wash)] border-[var(--sage-border)] text-[var(--sage-text)] font-semibold'
                    : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>Repeat Guests Only</span>
                <span
                  className={`size-4 rounded flex items-center justify-center border ${
                    returningFilter
                      ? 'bg-[var(--cta)] border-[var(--cta)] text-[var(--cta-fg)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-input)]'
                  }`}
                >
                  {returningFilter && <Check className="size-3" />}
                </span>
              </button>
            </div>
          </FilterPopover>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="h-10 px-3 border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
          title="Refresh guest list"
        >
          <RefreshCw className={`size-3.5 ${isRefreshing ? 'animate-spin text-[var(--sage-text)]' : 'text-[var(--text-secondary)]'}`} />
          <span className="hidden sm:inline">Refresh</span>
        </button>

        {canManageGuests && (
          <button
            type="button"
            onClick={onOpenCreate}
            className="h-10 px-4 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs sm:text-sm font-medium rounded-lg flex items-center gap-2 transition-colors shadow-xs cursor-pointer"
          >
            <UserPlus className="size-4" />
            <span>Register Guest</span>
          </button>
        )}
      </div>
    </div>
  );
};
