import React from 'react';
import { Search, X, UserPlus, RefreshCw } from 'lucide-react';
import { FilterPopover } from '@/components/ui/filter-popover';
import type { RoleName } from '../types';

interface UsersFilterBarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  roleFilter: RoleName | 'ALL';
  onRoleFilterChange: (role: RoleName | 'ALL') => void;
  statusFilter: 'ALL' | 'ACTIVE' | 'INACTIVE' | 'INVITED';
  onStatusFilterChange: (status: 'ALL' | 'ACTIVE' | 'INACTIVE' | 'INVITED') => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
  onOpenCreate: () => void;
  totalUsers: number;
}

export const UsersFilterBar: React.FC<UsersFilterBarProps> = ({
  searchTerm,
  onSearchChange,
  roleFilter,
  onRoleFilterChange,
  statusFilter,
  onStatusFilterChange,
  onRefresh,
  isRefreshing = false,
  onOpenCreate,
  totalUsers,
}) => {
  const activeFilterCount =
    (roleFilter !== 'ALL' ? 1 : 0) + (statusFilter !== 'ALL' ? 1 : 0);

  const handleResetFilters = () => {
    onRoleFilterChange('ALL');
    onStatusFilterChange('ALL');
  };

  return (
    <div className="shrink-0 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
      <div className="relative flex-1 max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[var(--text-muted)] pointer-events-none" />
        <input
          type="search"
          name="user-directory-search"
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by name or email..."
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          data-form-type="other"
          className="w-full h-10 pl-10 pr-9 text-xs sm:text-sm bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] transition-colors placeholder:text-[var(--text-muted)] text-[var(--text-primary)] [&::-webkit-search-cancel-button]:appearance-none"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-md hover:bg-[var(--bg-hover)] cursor-pointer"
            title="Clear search"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 self-end md:self-auto">
        <span className="hidden lg:inline text-xs text-[var(--text-secondary)] tabular-nums mr-1.5">
          <strong className="text-[var(--text-primary)] font-semibold">{totalUsers}</strong> accounts
        </span>

        <FilterPopover
          activeCount={activeFilterCount}
          onReset={handleResetFilters}
        >
          <div>
            <span className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-2">
              Role
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(['ALL', 'Superadmin', 'Manager', 'Partner'] as const).map((role) => {
                const label =
                  role === 'ALL'
                    ? 'All Roles'
                    : role === 'Superadmin'
                    ? 'Super Admin'
                    : role === 'Manager'
                    ? 'Chat Agent'
                    : 'Partner';
                const isActive = roleFilter === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => onRoleFilterChange(role)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer text-left ${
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
              Account Status
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(['ALL', 'ACTIVE', 'INACTIVE', 'INVITED'] as const).map((status) => {
                const label =
                  status === 'ALL' ? 'All' : status === 'ACTIVE' ? 'Active' : status === 'INACTIVE' ? 'Inactive' : 'Invited';
                const isActive = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => onStatusFilterChange(status)}
                    className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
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
        </FilterPopover>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="h-10 px-3.5 border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          title="Refresh"
        >
          <RefreshCw className={`size-3.5 ${isRefreshing ? 'animate-spin text-[var(--sage-text)]' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </button>

        <button
          type="button"
          onClick={onOpenCreate}
          className="h-10 px-4 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs sm:text-sm font-medium rounded-lg flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <UserPlus className="size-4" />
          <span>Add User</span>
        </button>
      </div>
    </div>
  );
};
