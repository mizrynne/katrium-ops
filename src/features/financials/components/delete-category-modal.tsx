import React, { useState } from 'react';
import { Trash2, X, AlertTriangle, PowerOff } from 'lucide-react';
import { extractApiError } from '@/features/properties/rate-utils';
import type { TransactionCategory } from '../types';

interface DeleteCategoryModalProps {
  category: TransactionCategory | null;
  onClose: () => void;
  onConfirmDelete: (id: number) => Promise<void>;
  onDeactivateInstead: (category: TransactionCategory) => Promise<void>;
}

export const DeleteCategoryModal: React.FC<DeleteCategoryModalProps> = ({
  category,
  onClose,
  onConfirmDelete,
  onDeactivateInstead,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!category) return null;

  const handleDelete = async () => {
    setIsSubmitting(true);
    setConflictMessage(null);
    setErrorMessage(null);
    try {
      await onConfirmDelete(category.id);
      onClose();
    } catch (err: unknown) {
      const extracted = extractApiError(err, 'Unable to delete category.');
      if (extracted.status === 409) {
        setConflictMessage(extracted.message);
      } else {
        setErrorMessage(extracted.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeactivate = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await onDeactivateInstead(category);
      onClose();
    } catch (err: unknown) {
      const extracted = extractApiError(err, 'Unable to deactivate category.');
      setErrorMessage(extracted.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between">
          <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
            Delete Category
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          {conflictMessage ? (
            <div className="p-3.5 rounded-xl bg-[var(--warn-wash)] border border-[var(--warn-border)] text-[var(--warn-text)] space-y-2">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-medium leading-relaxed">{conflictMessage}</p>
                  <p className="text-[11px] opacity-90">
                    Hint: Deactivate it instead to keep existing rules and ledger entries intact.
                  </p>
                </div>
              </div>
            </div>
          ) : errorMessage ? (
            <div className="p-3 rounded-lg bg-[var(--danger-wash)] border border-[var(--danger-border)] text-[var(--danger-text)]">
              {errorMessage}
            </div>
          ) : (
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Delete <strong className="text-[var(--text-primary)]">{category.name}</strong> (
              <span className="font-mono">{category.slug}</span>)? Categories referenced by rules or
              ledger entries cannot be deleted — deactivate them instead.
            </p>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Cancel
          </button>

          {conflictMessage && !category.is_system_locked && category.is_active ? (
            <button
              type="button"
              onClick={handleDeactivate}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <PowerOff className="size-3.5" />
              <span>{isSubmitting ? 'Deactivating...' : 'Deactivate Instead'}</span>
            </button>
          ) : !conflictMessage ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--danger)] hover:bg-[var(--danger-hover)] rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Trash2 className="size-3.5" />
              <span>{isSubmitting ? 'Deleting...' : 'Delete Category'}</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
