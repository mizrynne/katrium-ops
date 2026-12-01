import React, { useState } from 'react';
import { X, AlertTriangle, ShieldAlert, Building2, Check, Loader2 } from 'lucide-react';
import type { Guest, CreateViolationPayload, ViolationSeverity, ValidationError } from '../types';
import { VIOLATION_SEVERITY_CONFIG } from '../types';
import type { Unit } from '@/features/units/types';

interface RecordViolationModalProps {
  isOpen: boolean;
  onClose: () => void;
  guest: Guest | null;
  units: Unit[];
  onSubmit: (payload: CreateViolationPayload) => Promise<void>;
}

export const RecordViolationModal: React.FC<RecordViolationModalProps> = ({
  isOpen,
  onClose,
  guest,
  units,
  onSubmit,
}) => {
  const [severity, setSeverity] = useState<ViolationSeverity>('medium');
  const [unitId, setUnitId] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [blacklistGuest, setBlacklistGuest] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  if (!isOpen || !guest) return null;

  const displayName =
    guest.full_name || [guest.first_name, guest.last_name].filter(Boolean).join(' ') || `Guest #${guest.id}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setGeneralError(null);

    const trimmedReason = reason.trim();
    if (!trimmedReason || trimmedReason.length < 3) {
      setErrors({ reason: ['Reason must be at least 3 characters long.'] });
      return;
    }
    if (trimmedReason.length > 255) {
      setErrors({ reason: ['Reason cannot exceed 255 characters.'] });
      return;
    }

    const payload: CreateViolationPayload = {
      severity,
      reason: trimmedReason,
      notes: notes.trim() ? notes.trim() : null,
      unit_id: unitId ? Number(unitId) : null,
      blacklist_guest: blacklistGuest,
    };

    setIsSubmitting(true);
    try {
      await onSubmit(payload);
      onClose();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: ValidationError & { message?: string } } };
      if (axiosErr?.response?.status === 422 && axiosErr.response.data?.errors) {
        setErrors(axiosErr.response.data.errors);
      } else if (axiosErr?.response?.data?.message) {
        setGeneralError(axiosErr.response.data.message);
      } else {
        setGeneralError('Failed to record violation.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const severities: ViolationSeverity[] = ['low', 'medium', 'high', 'critical'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-lg bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] flex flex-col overflow-hidden max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--danger-wash)]/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-[var(--danger-wash)] text-[var(--danger-text)] border border-[var(--danger-border)] flex items-center justify-center shrink-0">
              <AlertTriangle className="size-4.5" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)]">Record Violation</h2>
              <p className="text-xs text-[var(--text-secondary)]">{displayName}</p>
            </div>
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {generalError && (
            <div className="p-3 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-xl text-xs text-[var(--danger-text)] flex items-start gap-2">
              <AlertTriangle className="size-4 text-[var(--danger)] shrink-0 mt-0.5" />
              <span>{generalError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-primary)] mb-1.5">
              Severity <span className="text-[var(--danger-text)]">*</span>
            </label>
            <div className="grid grid-cols-4 gap-2">
              {severities.map((sev) => {
                const cfg = VIOLATION_SEVERITY_CONFIG[sev];
                const isSelected = severity === sev;
                return (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => {
                      setSeverity(sev);
                      if (sev === 'critical') setBlacklistGuest(true);
                    }}
                    className={`py-2 px-1 text-center rounded-xl border text-xs font-medium transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                      isSelected
                        ? 'border-[var(--brand-solid)] bg-[var(--brand-solid)] text-[var(--cta-fg)]'
                        : `${cfg.badgeClass} hover:opacity-90`
                    }`}
                  >
                    <span>{cfg.label}</span>
                    {isSelected && <Check className="size-3 text-[var(--cta-fg)]" />}
                  </button>
                );
              })}
            </div>
            {errors.severity && (
              <p className="text-[11px] text-[var(--danger-text)] mt-1">{errors.severity[0]}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-primary)] mb-1.5">
              Property Unit <span className="text-[var(--text-muted)] font-normal">(Optional)</span>
            </label>
            <div className="relative">
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="w-full h-10 text-xs py-2 px-3 pl-8 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] text-[var(--text-primary)]"
              >
                <option value="">General premises</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.property?.name ? `${u.property.name} — ` : ''}
                    {u.name}
                  </option>
                ))}
              </select>
              <Building2 className="size-4 text-[var(--text-muted)] absolute left-2.5 top-3 pointer-events-none" />
            </div>
            {errors.unit_id && (
              <p className="text-[11px] text-[var(--danger-text)] mt-1">{errors.unit_id[0]}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-[var(--text-primary)]">
                Reason <span className="text-[var(--danger-text)]">*</span>
              </label>
              <span className="text-[10.5px] text-[var(--text-muted)] tabular-nums">{reason.length}/255</span>
            </div>
            <input
              type="text"
              required
              maxLength={255}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Unauthorized party past quiet hours..."
              className={`w-full h-10 text-xs px-3 bg-[var(--bg-input)] border rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] ${
                errors.reason ? 'border-[var(--danger)] bg-[var(--danger-wash)]/40' : 'border-[var(--border-strong)]'
              }`}
            />
            {errors.reason && (
              <p className="text-[11px] text-[var(--danger-text)] mt-1">{errors.reason[0]}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-[var(--text-primary)]">
                Incident Notes <span className="text-[var(--text-muted)] font-normal">(Optional)</span>
              </label>
              <span className="text-[10.5px] text-[var(--text-muted)] tabular-nums">{notes.length}/5000</span>
            </div>
            <textarea
              rows={3}
              maxLength={5000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Timeline, damages, or remarks..."
              className={`w-full text-xs p-3 bg-[var(--bg-input)] border rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] leading-relaxed ${
                errors.notes ? 'border-[var(--danger)] bg-[var(--danger-wash)]/40' : 'border-[var(--border-strong)]'
              }`}
            />
            {errors.notes && (
              <p className="text-[11px] text-[var(--danger-text)] mt-1">{errors.notes[0]}</p>
            )}
          </div>

          <div className="p-3.5 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-xl">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={blacklistGuest}
                onChange={(e) => setBlacklistGuest(e.target.checked)}
                className="rounded border-[var(--border-strong)] accent-[var(--danger)] cursor-pointer"
              />
              <div className="flex items-center gap-1.5">
                <ShieldAlert className="size-3.5 text-[var(--danger-text)]" />
                <span className="text-xs font-medium text-[var(--danger-text)]">
                  Blacklist guest immediately
                </span>
              </div>
            </label>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--danger)] hover:bg-[var(--danger-hover)] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Recording...</span>
                </>
              ) : (
                <span>Record Violation</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
