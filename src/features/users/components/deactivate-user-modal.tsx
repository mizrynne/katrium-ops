import React, { useState } from 'react';
import { UserX, X } from 'lucide-react';
import type { UserResource, AuthUser } from '../types';

interface DeactivateUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (userId: number) => Promise<void>;
  user: UserResource | null;
  currentUser: AuthUser | null;
}

export const DeactivateUserModal: React.FC<DeactivateUserModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  user,
  currentUser,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !user) return null;

  const isSelf = currentUser?.id === user.id;
  const isTargetSuperadmin = user.roles.includes('Superadmin');
  const isCallerSuperadmin = currentUser?.roles.includes('Superadmin') ?? false;
  const cannotDeactivateSuperadmin = isTargetSuperadmin && !isCallerSuperadmin;

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const handleDeactivate = async () => {
    if (isSelf) {
      setError('You cannot deactivate your own account.');
      return;
    }
    if (cannotDeactivateSuperadmin) {
      setError('Only Superadmins can deactivate a Superadmin account.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(user.id);
      handleClose();
    } catch (err: unknown) {
      console.error('Failed to deactivate user:', err);
      const resMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(resMsg || (err as Error)?.message || 'Failed to deactivate user.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
      <div
        className="w-full max-w-md bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start justify-between">
            <div className="size-10 rounded-xl bg-[var(--danger-wash)] text-[var(--danger-text)] flex items-center justify-center border border-[var(--danger-border)] shrink-0">
              <UserX className="size-5" />
            </div>
            <button
              onClick={handleClose}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-4">
            <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              Deactivate User
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
              Disable <strong className="text-[var(--text-primary)]">{user.name}</strong> ({user.email}) and revoke all active sessions? Their history will be preserved and the account can be reactivated later.
            </p>

            {isSelf && (
              <div className="mt-3 p-2.5 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg text-xs text-[var(--danger-text)]">
                You cannot deactivate your own account.
              </div>
            )}

            {cannotDeactivateSuperadmin && (
              <div className="mt-3 p-2.5 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg text-xs text-[var(--danger-text)]">
                Only a Superadmin can deactivate another Superadmin account.
              </div>
            )}

            {error && (
              <div className="mt-3 p-2.5 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg text-xs text-[var(--danger-text)]">
                {error}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-3.5 bg-[var(--bg-subtle)] border-t border-[var(--border-subtle)] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDeactivate}
            disabled={isSubmitting || isSelf || cannotDeactivateSuperadmin}
            className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--danger)] hover:bg-[var(--danger-hover)] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            {isSubmitting ? (
              <span>Deactivating...</span>
            ) : (
              <>
                <UserX className="size-3.5" />
                <span>Deactivate</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};