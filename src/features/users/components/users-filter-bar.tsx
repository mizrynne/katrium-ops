import React from 'react';
import { Search, X, UserPlus, RefreshCw, ChevronDown } from 'lucide-react';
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
  return (
    <div className="shrink-0 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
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

      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
        <span className="hidden xl:inline text-xs text-[var(--text-secondary)] tabular-nums mr-1">
          <strong className="text-[var(--text-primary)] font-semibold">{totalUsers}</strong> accounts
        </span>

        <div className="relative shrink-0">
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => onRoleFilterChange(e.target.value as RoleName | 'ALL')}
            className="h-10 pl-3 pr-8 appearance-none bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] rounded-lg text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] transition-colors cursor-pointer"
          >
            <option value="ALL">All Roles</option>
            <option value="Superadmin">Super Admin</option>
            <option value="Manager">Chat Agent</option>
            <option value="Partner">Partner</option>
          </select>
          <ChevronDown
            className="size-3.5 text-[var(--text-secondary)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
        </div>

        <div className="relative shrink-0">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              onStatusFilterChange(
                e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE' | 'INVITED'
              )
            }
            className="h-10 pl-3 pr-8 appearance-none bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] rounded-lg text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] transition-colors cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="INVITED">Invited</option>
          </select>
          <ChevronDown
            className="size-3.5 text-[var(--text-secondary)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
        </div>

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
