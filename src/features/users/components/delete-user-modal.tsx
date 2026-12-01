import React, { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import type { UserResource, AuthUser } from '../types';

interface DeleteUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (userId: number) => Promise<void>;
  user: UserResource | null;
  currentUser: AuthUser | null;
}

export const DeleteUserModal: React.FC<DeleteUserModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  user,
  currentUser,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !user) return null;

  const isSelf = currentUser?.id === user.id;
  const isTargetSuperadmin = user.roles.includes('Superadmin');
  const isCallerSuperadmin = currentUser?.roles.includes('Superadmin') ?? false;
  const cannotDeleteSuperadmin = isTargetSuperadmin && !isCallerSuperadmin;

  const handleDelete = async () => {
    if (isSelf) {
      setError('You cannot delete your own account.');
      return;
    }
    if (cannotDeleteSuperadmin) {
      setError('Only Superadmins can delete a Superadmin account.');
      return;
    }

    setIsDeleting(true);
    setError(null);
    try {
      await onConfirm(user.id);
      onClose();
    } catch (err: unknown) {
      console.error('Failed to delete user:', err);
      const resMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(resMsg || (err as Error)?.message || 'Failed to delete user.');
    } finally {
      setIsDeleting(false);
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
              <AlertTriangle className="size-5" />
            </div>
            <button
              onClick={onClose}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-4">
            <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              Cancel Invitation
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
              Remove <strong className="text-[var(--text-primary)]">{user.name}</strong> ({user.email}) and revoke invitation?
            </p>

            {isSelf && (
              <div className="mt-3 p-2.5 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg text-xs text-[var(--danger-text)]">
                You cannot delete your own account.
              </div>
            )}

            {cannotDeleteSuperadmin && (
              <div className="mt-3 p-2.5 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg text-xs text-[var(--danger-text)]">
                Only a Superadmin can delete another Superadmin account.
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
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting || isSelf || cannotDeleteSuperadmin}
            className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--danger)] hover:bg-[var(--danger-hover)] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            {isDeleting ? (
              <span>Deleting...</span>
            ) : (
              <>
                <Trash2 className="size-3.5" />
                <span>Delete</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
