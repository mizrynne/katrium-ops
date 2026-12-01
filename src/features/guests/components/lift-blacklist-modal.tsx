import React, { useState } from 'react';
import { X, Unlock, AlertTriangle, Loader2 } from 'lucide-react';
import type { Guest } from '../types';

interface LiftBlacklistModalProps {
  isOpen: boolean;
  onClose: () => void;
  guest: Guest | null;
  onConfirm: (guestId: number) => Promise<void>;
}

export const LiftBlacklistModal: React.FC<LiftBlacklistModalProps> = ({
  isOpen,
  onClose,
  guest,
  onConfirm,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !guest) return null;

  const displayName =
    guest.full_name || [guest.first_name, guest.last_name].filter(Boolean).join(' ') || `Guest #${guest.id}`;

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(guest.id);
      onClose();
    } catch (err: unknown) {
      console.error('Failed to lift blacklist:', err);
      setError('Unable to lift blacklist restriction. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-md bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-[var(--warn-wash)] text-[var(--warn-text)] border border-[var(--warn-border)] flex items-center justify-center shrink-0">
              <Unlock className="size-4.5" />
            </div>
            <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)]">Lift Blacklist</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-xl text-xs text-[var(--danger-text)] flex items-start gap-2">
              <AlertTriangle className="size-4 text-[var(--danger)] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <p className="text-[var(--text-secondary)] leading-relaxed">
            Restore standard booking privileges for{' '}
            <strong className="text-[var(--text-primary)] font-medium">{displayName}</strong>? Existing violation records ({guest.violations_count || 0}) will remain in the audit log.
          </p>
        </div>

        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Restoring...</span>
              </>
            ) : (
              <>
                <Unlock className="size-3.5" />
                <span>Lift Restriction</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
