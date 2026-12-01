import React, { useState, useMemo } from 'react';
import { X, Lock, Plus, RotateCcw, AlertCircle, ShieldAlert, Check } from 'lucide-react';
import type {
  UserResource,
  RoleName,
  PermissionSlug,
  AccessCatalogResource,
  StoreUserRequest,
  UpdateUserRequest,
  AuthUser,
} from '../types';
import { ROLE_DEFINITIONS, PERMISSION_METADATA } from '../types';

interface UserFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: StoreUserRequest | UpdateUserRequest, userId?: number) => Promise<void>;
  editingUser: UserResource | null;
  catalog: AccessCatalogResource;
  currentUser: AuthUser | null;
}

export const UserFormModal: React.FC<UserFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  editingUser,
  catalog,
  currentUser,
}) => {
  const isEditing = !!editingUser;
  const isSelf = isEditing && currentUser?.id === editingUser.id;
  const currentUserIsSuperadmin = currentUser?.roles.includes('Superadmin') ?? false;

  const [name, setName] = useState(editingUser?.name ?? '');
  const [email, setEmail] = useState(editingUser?.email ?? '');
  const [selectedRole, setSelectedRole] = useState<RoleName>(
    (editingUser?.roles[0] as RoleName) || 'Manager'
  );
  const [directOverrides, setDirectOverrides] = useState<PermissionSlug[]>(
    editingUser?.direct_permissions ?? []
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<{ message?: string; errors?: Record<string, string[]> } | null>(null);

  const roleBasePermissions = useMemo<PermissionSlug[]>(() => {
    const roleDef = catalog.roles.find((r) => r.name === selectedRole);
    return roleDef ? roleDef.permissions : [];
  }, [catalog.roles, selectedRole]);

  const categorizedPermissions = useMemo(() => {
    const groups: Record<string, PermissionSlug[]> = {};
    catalog.permissions.forEach((perm) => {
      const cat = PERMISSION_METADATA[perm]?.category || 'General';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(perm);
    });
    return groups;
  }, [catalog.permissions]);

  if (!isOpen) return null;

  const toggleOverride = (permission: PermissionSlug) => {
    if (isSelf) return;
    if (roleBasePermissions.includes(permission)) return;

    setDirectOverrides((prev) =>
      prev.includes(permission) ? prev.filter((p) => p !== permission) : [...prev, permission]
    );
  };

  const handleClearOverrides = () => {
    if (!isSelf) {
      setDirectOverrides([]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    if (!name.trim()) {
      setApiError({ errors: { name: ['Name is required.'] } });
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setApiError({ errors: { email: ['A valid Google Workspace email is required.'] } });
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing) {
        const payload: UpdateUserRequest = {};
        if (name.trim() !== editingUser.name) payload.name = name.trim();
        if (email.trim().toLowerCase() !== editingUser.email.toLowerCase()) {
          payload.email = email.trim().toLowerCase();
        }
        if (!isSelf && selectedRole !== editingUser.roles[0]) {
          payload.role = selectedRole;
        }
        if (!isSelf) {
          payload.permissions = directOverrides;
        }

        await onSubmit(payload, editingUser.id);
      } else {
        const payload: StoreUserRequest = {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          role: selectedRole,
          permissions: directOverrides.length > 0 ? directOverrides : undefined,
        };
        await onSubmit(payload);
      }
      onClose();
    } catch (err: unknown) {
      console.error('Submit user error:', err);
      const resData = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data;
      if (resData) {
        setApiError(resData);
      } else {
        setApiError({
          message: (err as Error)?.message || 'An unexpected error occurred.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0 bg-[var(--bg-subtle)]">
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight">
            {isEditing ? `Edit ${editingUser?.name}` : 'Add User'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {apiError?.message && (
            <div className="p-3 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg flex items-start gap-2.5 text-xs text-[var(--danger-text)]">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{apiError.message}</span>
            </div>
          )}

          {isSelf && (
            <div className="p-3 bg-[var(--brand-nav-bg)] border border-[var(--brand-nav-border)] rounded-lg flex items-start gap-2.5 text-xs text-[var(--brand-nav-text)]">
              <ShieldAlert className="size-4 shrink-0 mt-0.5" />
              <span>You can update your name and email, but cannot alter your own role or overrides.</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                Full Name <span className="text-[var(--danger-text)]">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Maria Santos"
                className={`w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] transition-colors ${
                  apiError?.errors?.name ? 'border-[var(--danger)]' : 'border-[var(--border-strong)]'
                }`}
              />
              {apiError?.errors?.name && (
                <p className="text-[11px] text-[var(--danger-text)] mt-1">{apiError.errors.name[0]}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                Google Email <span className="text-[var(--danger-text)]">*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@kmstaycations.com"
                className={`w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] transition-colors ${
                  apiError?.errors?.email ? 'border-[var(--danger)]' : 'border-[var(--border-strong)]'
                }`}
              />
              {apiError?.errors?.email && (
                <p className="text-[11px] text-[var(--danger-text)] mt-1">{apiError.errors.email[0]}</p>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Role <span className="text-[var(--danger-text)]">*</span>
              </label>
              {isSelf && (
                <span className="text-[11px] text-[var(--warn-text)] font-medium">Locked</span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['Superadmin', 'Manager', 'Partner'] as RoleName[]).map((role) => {
                const meta = ROLE_DEFINITIONS[role];
                const isSelected = selectedRole === role;
                const isDisallowedForCaller = role === 'Superadmin' && !currentUserIsSuperadmin;
                const isDisabled = isSelf || isDisallowedForCaller;

                return (
                  <button
                    key={role}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => setSelectedRole(role)}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'border-[var(--cta)] bg-[var(--sage-wash)] ring-1 ring-[var(--cta)]'
                        : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-input)]'
                    } ${isDisabled ? 'opacity-60 cursor-not-allowed bg-[var(--bg-subtle)]' : 'cursor-pointer'}`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">{meta.label}</span>
                        {isSelected && <Check className="size-3.5 text-[var(--sage-text)]" />}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-snug line-clamp-2">
                        {meta.description}
                      </p>
                    </div>

                    {isDisallowedForCaller && (
                      <span className="text-[10px] text-[var(--danger-text)] mt-2 font-medium">
                        Requires Superadmin
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {apiError?.errors?.role && (
              <p className="text-[11px] text-[var(--danger-text)] mt-1">{apiError.errors.role[0]}</p>
            )}
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-[var(--text-primary)]">Permission Overrides</h3>
              {!isSelf && directOverrides.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearOverrides}
                  className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 px-2 py-1 rounded hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                >
                  <RotateCcw className="size-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            {apiError?.errors?.permissions && (
              <p className="text-[11px] text-[var(--danger-text)] mb-2">{apiError.errors.permissions[0]}</p>
            )}

            <div className="space-y-4">
              {Object.entries(categorizedPermissions).map(([category, perms]) => (
                <div key={category} className="bg-[var(--bg-subtle)]/70 rounded-xl p-3 border border-[var(--border-subtle)]">
                  <h4 className="text-[11px] font-medium text-[var(--text-secondary)] mb-2">
                    {category}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {perms.map((slug) => {
                      const isFromRole = roleBasePermissions.includes(slug);
                      const isDirectOverride = directOverrides.includes(slug);
                      const callerHolds =
                        currentUserIsSuperadmin || (currentUser?.permissions.includes(slug) ?? false);
                      const canToggle = !isSelf && !isFromRole && callerHolds;

                      return (
                        <div
                          key={slug}
                          onClick={() => {
                            if (canToggle) toggleOverride(slug);
                          }}
                          className={`p-2.5 rounded-lg border text-xs flex items-start gap-2.5 transition-all ${
                            isFromRole
                              ? 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)] cursor-default'
                              : isDirectOverride
                              ? 'bg-[var(--sage-wash)] border-[var(--sage-border)] text-[var(--sage-text)] font-medium'
                              : canToggle
                              ? 'bg-[var(--bg-input)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)] cursor-pointer'
                              : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-muted)] cursor-not-allowed opacity-60'
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {isFromRole ? (
                              <div className="size-4 rounded bg-[var(--bg-hover)] text-[var(--text-secondary)] flex items-center justify-center">
                                <Lock className="size-2.5" />
                              </div>
                            ) : (
                              <input
                                type="checkbox"
                                checked={isDirectOverride}
                                disabled={!canToggle}
                                onChange={() => {}}
                                className="size-4 accent-[var(--cta)] rounded border-[var(--border-strong)] cursor-pointer"
                              />
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-medium truncate">
                                {PERMISSION_METADATA[slug]?.label || slug}
                              </span>
                              {isFromRole ? (
                                <span className="text-[10px] text-[var(--text-muted)] shrink-0">Role</span>
                              ) : isDirectOverride ? (
                                <span className="text-[10px] font-medium text-[var(--sage-text)] shrink-0">
                                  Override
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>

        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <div className="size-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                <span>{isEditing ? 'Save Changes' : 'Add User'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
