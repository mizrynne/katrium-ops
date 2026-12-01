import React, { useState } from 'react';
import { Edit2, Trash2, User, UserX, UserCheck, ChevronLeft, ChevronRight, CheckCircle2, Clock } from 'lucide-react';
import { RowActionMenu } from '@/components/ui/row-action-menu';
import type { UserResource, AuthUser, PaginatedMeta } from '../types';
import { ROLE_DEFINITIONS, PERMISSION_METADATA } from '../types';

interface UsersTableProps {
  users: UserResource[];
  isLoading: boolean;
  meta?: PaginatedMeta;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
  onViewUser: (user: UserResource) => void;
  onEditUser: (user: UserResource) => void;
  onDeactivateUser: (user: UserResource) => void;
  onReactivateUser: (user: UserResource) => void;
  onDeleteUser: (user: UserResource) => void;
  currentUser: AuthUser | null;
}

export const UsersTable: React.FC<UsersTableProps> = ({
  users,
  isLoading,
  meta,
  onPageChange,
  onPerPageChange,
  onViewUser,
  onEditUser,
  onDeactivateUser,
  onReactivateUser,
  onDeleteUser,
  currentUser,
}) => {
  const [activeTooltipUser, setActiveTooltipUser] = useState<number | null>(null);

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const formatDate = (isoString: string | null) => {
    if (!isoString) return '—';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-secondary)]">
              <th className="py-3 px-4 sm:px-6">Account</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Overrides</th>
              <th className="py-3 px-4 hidden md:table-cell">Created</th>
              <th className="py-3 px-4 sm:px-6 w-12" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] text-xs text-[var(--text-primary)]">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td className="py-4 px-4 sm:px-6">
                    <div className="flex items-center gap-3">
                      <div className="size-9 rounded-full bg-[var(--bg-subtle)]" />
                      <div className="space-y-1.5">
                        <div className="w-28 h-3.5 bg-[var(--bg-subtle)] rounded" />
                        <div className="w-40 h-3 bg-[var(--bg-hover)] rounded" />
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <div className="w-20 h-4 bg-[var(--bg-subtle)] rounded" />
                  </td>
                  <td className="py-4 px-4">
                    <div className="w-16 h-4 bg-[var(--bg-subtle)] rounded" />
                  </td>
                  <td className="py-4 px-4">
                    <div className="w-24 h-4 bg-[var(--bg-hover)] rounded" />
                  </td>
                  <td className="py-4 px-4 hidden md:table-cell">
                    <div className="w-20 h-3 bg-[var(--bg-hover)] rounded" />
                  </td>
                  <td className="py-4 px-4 sm:px-6 text-right">
                    <div className="size-7 bg-[var(--bg-subtle)] rounded-lg ml-auto" />
                  </td>
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 px-6 text-center">
                  <div className="size-11 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto mb-3">
                    <User className="size-5" />
                  </div>
                  <h4 className="text-sm font-medium text-[var(--text-primary)]">No users found</h4>
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const isSelf = currentUser?.id === user.id;
                const primaryRole = user.roles[0] || 'Manager';
                const roleMeta = ROLE_DEFINITIONS[primaryRole] || {
                  label: primaryRole,
                  badgeColor: '',
                };
                const hasOverrides = user.direct_permissions && user.direct_permissions.length > 0;
                const isSuperadmin = user.roles.includes('Superadmin');

                return (
                  <tr
                    key={user.id}
                    onClick={() => onViewUser(user)}
                    className={`cursor-pointer hover:bg-[var(--bg-hover)]/60 transition-colors ${
                      isSelf ? 'bg-[var(--sage-wash)]/45' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        {user.avatar ? (
                          <img
                            src={user.avatar}
                            alt={user.name}
                            className="size-9 rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
                          />
                        ) : (
                          <div className="size-9 rounded-full bg-[var(--brand-solid)] text-[var(--cta-fg)] font-medium text-xs flex items-center justify-center shrink-0">
                            {getInitials(user.name)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-[var(--text-primary)] truncate">
                              {user.name}
                            </span>
                            {isSelf && (
                              <span className="text-[11px] font-medium text-[var(--sage-text)]">
                                · You
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[var(--text-secondary)] block truncate">
                            {user.email}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="text-[var(--text-primary)] font-medium">{roleMeta.label}</span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {user.is_active ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--sage-text)] font-medium">
                          <CheckCircle2 className="size-3.5 shrink-0" />
                          <span>Active</span>
                        </span>
                      ) : user.has_signed_in ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--warn-text)] font-medium">
                          <UserX className="size-3.5 shrink-0" />
                          <span>Inactive</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--warn-text)] font-medium">
                          <Clock className="size-3.5 shrink-0" />
                          <span>Invited</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      {isSuperadmin ? (
                        <span className="text-[var(--text-muted)] text-xs">All permissions</span>
                      ) : hasOverrides ? (
                        <div className="relative inline-block">
                          <button
                            type="button"
                            onClick={(e) => e.stopPropagation()}
                            onMouseEnter={() => setActiveTooltipUser(user.id)}
                            onMouseLeave={() => setActiveTooltipUser(null)}
                            className="text-xs font-medium text-[var(--sage-text)] hover:underline cursor-pointer tabular-nums"
                          >
                            +{user.direct_permissions.length} override{user.direct_permissions.length > 1 ? 's' : ''}
                          </button>

                          {activeTooltipUser === user.id && (
                            <div className="absolute left-0 bottom-full mb-1.5 z-30 w-60 p-2.5 bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)] rounded-lg shadow-lg text-[11px] space-y-1">
                              {user.direct_permissions.map((p) => (
                                <div key={p} className="text-[var(--text-secondary)]">
                                  {PERMISSION_METADATA[p]?.label || p}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-[var(--text-muted)] text-xs">Default</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 hidden md:table-cell text-[var(--text-secondary)] text-xs whitespace-nowrap tabular-nums">
                      {formatDate(user.created_at)}
                    </td>

                    <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                      <RowActionMenu
                        label={`Actions for ${user.name}`}
                        items={[
                          {
                            label: 'Edit Account',
                            icon: <Edit2 className="size-3.5" />,
                            onClick: () => onEditUser(user),
                          },
                          ...(user.is_active
                            ? [
                                {
                                  label: 'Deactivate Account',
                                  icon: <UserX className="size-3.5" />,
                                  tone: 'danger' as const,
                                  disabled: isSelf,
                                  disabledTitle: 'Cannot deactivate own account',
                                  onClick: () => onDeactivateUser(user),
                                },
                              ]
                            : !user.has_signed_in
                              ? [
                                  {
                                    label: 'Remove Account',
                                    icon: <Trash2 className="size-3.5" />,
                                    tone: 'danger' as const,
                                    disabled: isSelf,
                                    disabledTitle: 'Cannot delete own account',
                                    onClick: () => onDeleteUser(user),
                                  },
                                ]
                              : [
                                  {
                                    label: 'Reactivate Account',
                                    icon: <UserCheck className="size-3.5" />,
                                    disabled: isSelf,
                                    disabledTitle: 'Cannot reactivate own account',
                                    onClick: () => onReactivateUser(user),
                                  },
                                ]),
                        ]}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {meta && (
        <div className="px-4 sm:px-6 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-secondary)] tabular-nums">
          <div className="flex items-center gap-3">
            <span>
              <strong className="text-[var(--text-primary)]">{meta.from ?? 0}</strong>–
              <strong className="text-[var(--text-primary)]">{meta.to ?? 0}</strong> of{' '}
              <strong className="text-[var(--text-primary)]">{meta.total}</strong>
            </span>

            <div className="hidden sm:flex items-center gap-1.5">
              <span>Per page</span>
              <select
                value={meta.per_page}
                onChange={(e) => onPerPageChange(Number(e.target.value))}
                className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded px-2 py-0.5 text-xs text-[var(--text-primary)] focus:outline-none"
              >
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => onPageChange(meta.current_page - 1)}
              disabled={meta.current_page <= 1}
              className="p-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--text-primary)] transition-colors cursor-pointer"
              title="Previous page"
            >
              <ChevronLeft className="size-4" />
            </button>

            <span className="px-2.5 font-medium text-[var(--text-primary)]">
              {meta.current_page} / {Math.max(1, meta.last_page)}
            </span>

            <button
              onClick={() => onPageChange(meta.current_page + 1)}
              disabled={meta.current_page >= meta.last_page}
              className="p-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--text-primary)] transition-colors cursor-pointer"
              title="Next page"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
