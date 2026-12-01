import React from 'react';
import {
  X,
  Mail,
  Shield,
  CheckCircle2,
  Clock,
  Edit2,
  Trash2,
  UserX,
  UserCheck,
} from 'lucide-react';
import type { UserResource, AuthUser } from '../types';
import { ROLE_DEFINITIONS, PERMISSION_METADATA } from '../types';

interface UserDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserResource | null;
  currentUser: AuthUser | null;
  onEdit: (user: UserResource) => void;
  onDeactivate: (user: UserResource) => void;
  onReactivate: (user: UserResource) => void;
  onDelete: (user: UserResource) => void;
}

export const UserDetailModal: React.FC<UserDetailModalProps> = ({
  isOpen,
  onClose,
  user,
  currentUser,
  onEdit,
  onDeactivate,
  onReactivate,
  onDelete,
}) => {
  if (!isOpen || !user) return null;

  const isSelf = currentUser?.id === user.id;
  const primaryRole = user.roles[0] || 'Manager';
  const roleMeta = ROLE_DEFINITIONS[primaryRole] || {
    label: primaryRole,
    description: '',
    badgeColor: '',
  };
  const isSuperadmin = user.roles.includes('Superadmin');

  const getInitials = (name: string) =>
    name
      .split(' ')
      .map((n) => n[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase();

  const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3.5 min-w-0">
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={user.name}
                className="size-12 rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
              />
            ) : (
              <div className="size-12 rounded-full bg-[var(--brand-solid)] text-[var(--cta-fg)] font-semibold text-sm flex items-center justify-center shrink-0">
                {getInitials(user.name)}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] truncate">
                  {user.name}
                </h2>
                {isSelf && (
                  <span className="px-2 py-0.5 rounded-md bg-[var(--sage-wash)] border border-[var(--sage-border)] text-[var(--sage-text)] text-[11px] font-medium">
                    You
                  </span>
                )}
                {user.is_active ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--sage-wash)] border border-[var(--sage-border)] text-[var(--sage-text)] text-[11px] font-medium">
                    <CheckCircle2 className="size-3" />
                    Active
                  </span>
                ) : !user.has_signed_in ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--warn-wash)] border border-[var(--warn-border)] text-[var(--warn-text)] text-[11px] font-medium">
                    <Clock className="size-3" />
                    Invited
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--warn-wash)] border border-[var(--warn-border)] text-[var(--warn-text)] text-[11px] font-medium">
                    <UserX className="size-3" />
                    Inactive
                  </span>
                )}
              </div>

              <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <Mail className="size-3.5 text-[var(--text-muted)] shrink-0" />
                <span className="truncate">{user.email}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          <div className="border border-[var(--border-subtle)] rounded-xl p-4 bg-[var(--bg-subtle)]/30 space-y-2.5">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[var(--text-secondary)] flex items-center gap-1.5">
                <Shield className="size-3.5 text-[var(--brand)]" />
                Assigned Role
              </span>
              <span className="font-semibold text-[var(--text-primary)]">
                {roleMeta.label}
              </span>
            </div>
            {roleMeta.description && (
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                {roleMeta.description}
              </p>
            )}
            <div className="grid grid-cols-2 gap-4 pt-2.5 border-t border-[var(--border-subtle)]">
              <div>
                <span className="text-[11px] text-[var(--text-secondary)] block">Created</span>
                <span className="font-medium text-[var(--text-primary)] tabular-nums">
                  {formatDate(user.created_at)}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--text-secondary)] block">Last Updated</span>
                <span className="font-medium text-[var(--text-primary)] tabular-nums">
                  {formatDate(user.updated_at)}
                </span>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-2">
              {isSuperadmin
                ? 'System Permissions'
                : `Effective Permissions (${user.permissions?.length ?? 0})`}
            </h4>

            {isSuperadmin ? (
              <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                Full administrative access across all modules and system settings.
              </div>
            ) : (user.permissions?.length ?? 0) === 0 ? (
              <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
                No explicit permissions assigned.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {user.permissions.map((perm) => {
                  const isOverride = user.direct_permissions?.includes(perm);
                  const meta = PERMISSION_METADATA[perm];
                  return (
                    <div
                      key={perm}
                      className="px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-2"
                    >
                      <span className="font-medium text-[var(--text-primary)] truncate">
                        {meta?.label || perm}
                      </span>
                      {isOverride && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--sage-wash)] border border-[var(--sage-border)] text-[var(--sage-text)] shrink-0">
                          Override
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex items-center justify-between gap-2 shrink-0">
          {user.is_active ? (
            <button
              type="button"
              disabled={isSelf}
              title={isSelf ? 'Cannot deactivate own account' : 'Deactivate account'}
              onClick={() => {
                if (isSelf) return;
                onClose();
                onDeactivate(user);
              }}
              className={`px-3 py-2 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors ${
                isSelf
                  ? 'text-[var(--text-muted)] opacity-50 cursor-not-allowed'
                  : 'text-[var(--danger-text)] hover:bg-[var(--danger-wash)] cursor-pointer'
              }`}
            >
              <UserX className="size-3.5" />
              <span>Deactivate</span>
            </button>
          ) : !user.has_signed_in ? (
            <button
              type="button"
              disabled={isSelf}
              title={isSelf ? 'Cannot delete own account' : 'Delete account'}
              onClick={() => {
                if (isSelf) return;
                onClose();
                onDelete(user);
              }}
              className={`px-3 py-2 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors ${
                isSelf
                  ? 'text-[var(--text-muted)] opacity-50 cursor-not-allowed'
                  : 'text-[var(--danger-text)] hover:bg-[var(--danger-wash)] cursor-pointer'
              }`}
            >
              <Trash2 className="size-3.5" />
              <span>Delete</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isSelf}
              title={isSelf ? 'Cannot reactivate own account' : 'Reactivate account'}
              onClick={() => {
                if (isSelf) return;
                onClose();
                onReactivate(user);
              }}
              className={`px-3 py-2 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors ${
                isSelf
                  ? 'text-[var(--text-muted)] opacity-50 cursor-not-allowed'
                  : 'text-[var(--sage-text)] hover:bg-[var(--sage-wash)] cursor-pointer'
              }`}
            >
              <UserCheck className="size-3.5" />
              <span>Reactivate</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(user);
              }}
              className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Edit2 className="size-3.5" />
              <span>Edit Account</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
