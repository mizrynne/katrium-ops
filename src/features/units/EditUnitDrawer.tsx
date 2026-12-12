import React, { useState, useMemo } from 'react';
import { X, House, Save, AlertCircle, Users, Building2, GitBranch, Lock } from 'lucide-react';
import type { Unit, UpdateUnitRequest } from '@/types/unit.types';
import { PartnerPicker } from './PartnerPicker';
import { extractApiError, formatNightlyRate } from '@/features/properties/rate-utils';

interface EditUnitDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  unit: Unit;
  onSubmit: (id: number, data: UpdateUnitRequest) => Promise<void>;
  existingUnits: Unit[];
  canManageUsers: boolean;
  isPartner?: boolean;
}

export const EditUnitDrawer: React.FC<EditUnitDrawerProps> = ({
  isOpen,
  onClose,
  unit,
  onSubmit,
  existingUnits,
  canManageUsers,
  isPartner = false,
}) => {
  const [name, setName] = useState(unit.name);
  const [ownerCode, setOwnerCode] = useState(unit.owner_code || '');
  const [baseRate, setBaseRate] = useState<string>(
    unit.base_rate !== null && unit.base_rate !== undefined ? String(unit.base_rate) : ''
  );
  const [partnerSharePercent, setPartnerSharePercent] = useState<string>(
    unit.partner_share_percent !== undefined ? String(unit.partner_share_percent) : '70'
  );
  const [parentId, setParentId] = useState<number | null>(unit.parent_id);
  const [qty, setQty] = useState<number>(unit.qty || 1);
  const [capacity, setCapacity] = useState<number>(unit.capacity);
  const [maxAdults, setMaxAdults] = useState<number>(unit.max_adults ?? 1);
  const [maxChildren, setMaxChildren] = useState<number>(unit.max_children ?? 0);
  const [partnerId, setPartnerId] = useState<number | null>(unit.partner_id);
  const [isActive, setIsActive] = useState<boolean>(unit.is_active);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | undefined>(undefined);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const eligibleParentUnits = useMemo(() => {
    return existingUnits.filter(
      (u) =>
        u.property_id === unit.property_id &&
        u.id !== unit.id &&
        u.parent_id !== unit.id &&
        u.is_active
    );
  }, [existingUnits, unit.property_id, unit.id]);

  if (!isOpen) return null;

  const initialOwnerCode = (unit.owner_code || '').toUpperCase();
  const normalizedOwnerCode = ownerCode.trim().toUpperCase();
  const isOwnerCodeDirty = normalizedOwnerCode !== initialOwnerCode && normalizedOwnerCode !== '';
  const partnerChanged = partnerId !== unit.partner_id;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Unit name is required.');
      return;
    }

    if (parentId === unit.id) {
      setError('A unit cannot be its own parent unit.');
      return;
    }

    const parsedRate = baseRate.trim() !== '' ? Number(baseRate) : null;
    if (!isPartner && parsedRate !== null && (Number.isNaN(parsedRate) || parsedRate < 0)) {
      setError('Nightly rate must be a non-negative amount.');
      return;
    }

    const parsedShare =
      partnerSharePercent.trim() !== '' ? Number(partnerSharePercent) : 70;
    if (!isPartner && (Number.isNaN(parsedShare) || parsedShare < 0 || parsedShare > 100)) {
      setError('Partner share percent must be between 0 and 100.');
      setFieldErrors({ partner_share_percent: ['Enter a percentage between 0 and 100.'] });
      return;
    }

    setError(null);
    setErrorStatus(undefined);
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      // Never send `code`, `unit_number`, or `property_id` (immutable).
      // Only send `owner_code` when the user actually changed it, so changing `partner_id`
      // without editing `owner_code` lets the server recompute `owner_code` and `display_code`.
      const payload: UpdateUnitRequest = {
        name: name.trim(),
        ...(isOwnerCodeDirty ? { owner_code: normalizedOwnerCode } : {}),
        ...(!isPartner ? { base_rate: parsedRate, partner_share_percent: parsedShare } : {}),
        parent_id: parentId ? Number(parentId) : null,
        qty: Number(qty) || 1,
        capacity: Number(capacity) || 1,
        max_adults: Number(maxAdults) || 1,
        max_children: Number(maxChildren) || 0,
        partner_id: partnerId ? Number(partnerId) : null,
        is_active: isActive,
      };

      await onSubmit(unit.id, payload);
      onClose();
    } catch (err: unknown) {
      console.error('Failed to update unit:', err);
      const extracted = extractApiError(err, 'Failed to update unit.');
      setError(extracted.message);
      setErrorStatus(extracted.status);
      setFieldErrors(extracted.fieldErrors);
      if (extracted.status === 409) {
        setIsActive(unit.is_active);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const propCurrency = unit.property && 'currency' in unit.property ? unit.property.currency || 'PHP' : 'PHP';
  const propBaseRate = unit.property && 'base_rate' in unit.property ? unit.property.base_rate : undefined;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/55 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div
          className="w-screen max-w-xl bg-[var(--bg-surface)] shadow-2xl border-l border-[var(--border-subtle)] flex flex-col animate-in slide-in-from-right duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-6 py-4.5 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0 bg-[var(--bg-subtle)]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-9 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand)] flex items-center justify-center border border-[var(--brand-nav-border)] shrink-0">
                <House className="size-4.5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight truncate">
                  Edit Unit: {unit.name}
                </h2>
                {unit.display_code && (
                  <p className="text-[11px] font-mono text-[var(--text-secondary)]">
                    {unit.display_code}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
            {error && (
              <div
                className={`p-3 rounded-lg border flex items-start gap-2.5 text-xs ${
                  errorStatus === 409
                    ? 'bg-[var(--warn-wash)] border-[var(--warn-border)] text-[var(--warn-text)]'
                    : 'bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)]'
                }`}
              >
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Status toggle */}
            <div className="p-3.5 bg-[var(--bg-subtle)]/70 rounded-xl border border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-[var(--text-primary)] block">Unit Status</span>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {isActive ? 'Active' : 'Archived'}
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-[var(--border-strong)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[var(--bg-surface)] after:border-[var(--border-strong)] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--cta)]" />
              </label>
            </div>

            {/* Immutable Property & Code Identifiers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Building2 className="size-3.5 text-[var(--text-muted)]" />
                    Assigned Property
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)] flex items-center gap-1 uppercase tracking-wider">
                    <Lock className="size-3" />
                    Read-only
                  </span>
                </label>
                <div className="h-10 px-3 bg-[var(--bg-subtle)]/70 border border-[var(--border-subtle)] rounded-lg flex items-center justify-between text-xs text-[var(--text-secondary)] font-medium">
                  <span className="truncate">{unit.property?.name || `Property #${unit.property_id}`}</span>
                  {unit.property?.code && (
                    <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0 ml-2">
                      {unit.property.code}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                  <span>Unit Code</span>
                  <span className="text-[10px] text-[var(--text-muted)] flex items-center gap-1 uppercase tracking-wider">
                    <Lock className="size-3" />
                    Immutable
                  </span>
                </label>
                <div className="h-10 px-3 bg-[var(--bg-subtle)]/70 border border-[var(--border-subtle)] rounded-lg flex items-center text-xs font-mono font-semibold text-[var(--text-secondary)]">
                  {unit.code}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                  <span>Unit Number</span>
                  <span className="text-[10px] text-[var(--text-muted)] flex items-center gap-1 uppercase tracking-wider">
                    <Lock className="size-3" />
                    Immutable
                  </span>
                </label>
                <div className="h-10 px-3 bg-[var(--bg-subtle)]/70 border border-[var(--border-subtle)] rounded-lg flex items-center text-xs font-mono text-[var(--text-secondary)]">
                  {unit.unit_number}
                </div>
              </div>
            </div>

            {/* Name */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                Unit Name <span className="text-[var(--danger-text)]">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                required
              />
              {fieldErrors.name?.[0] && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">{fieldErrors.name[0]}</p>
              )}
            </div>

            {/* Editable Owner Code */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                <span>Owner Code</span>
                <span className="text-[11px] text-[var(--text-muted)] font-normal">
                  Display: <span className="font-mono">{normalizedOwnerCode || unit.owner_code}-{unit.code}</span>
                </span>
              </label>
              <input
                type="text"
                value={ownerCode}
                onChange={(e) =>
                  setOwnerCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
                }
                maxLength={6}
                placeholder="e.g. KM"
                className="w-full h-10 px-3 text-xs sm:text-sm font-mono bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
              />
              {fieldErrors.owner_code?.[0] ? (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">{fieldErrors.owner_code[0]}</p>
              ) : partnerChanged && !isOwnerCodeDirty ? (
                <p className="mt-1 text-[11px] text-[var(--sage-text)]">
                  Partner changed — owner code and display code will recompute automatically on save.
                </p>
              ) : partnerChanged && isOwnerCodeDirty ? (
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  Custom owner code will override partner initials on save.
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  2–6 chars A-Z0-9 · updates the readable display code
                </p>
              )}
            </div>

            {/* Staff-only Base Nightly Rate & Partner Share */}
            {!isPartner && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between gap-2">
                    <span>Nightly Base Rate</span>
                    <span className="text-[11px] text-[var(--text-muted)] font-normal truncate">
                      {propBaseRate !== null && propBaseRate !== undefined
                        ? `Clear to inherit (${formatNightlyRate(propBaseRate, propCurrency)})`
                        : 'Clear to inherit'}
                    </span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-muted)] pointer-events-none">
                      {propCurrency}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={99999999.99}
                      step="0.01"
                      value={baseRate}
                      onChange={(e) => setBaseRate(e.target.value)}
                      placeholder={
                        propBaseRate !== null && propBaseRate !== undefined
                          ? `Inherits ${propBaseRate}`
                          : 'Inherits property rate'
                      }
                      className="w-full h-10 pl-12 pr-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                    />
                  </div>
                  {fieldErrors.base_rate?.[0] && (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">{fieldErrors.base_rate[0]}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                    <span>Partner Share (%)</span>
                    <span className="text-[11px] text-[var(--text-muted)] font-normal">
                      0–100 · default 70%
                    </span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={partnerSharePercent}
                      onChange={(e) => setPartnerSharePercent(e.target.value)}
                      placeholder="70"
                      className="w-full h-10 pl-3 pr-8 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-muted)] pointer-events-none">
                      %
                    </span>
                  </div>
                  {fieldErrors.partner_share_percent?.[0] && (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                      {fieldErrors.partner_share_percent[0]}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Parent Unit with cycle prevention */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <GitBranch className="size-3.5 text-[var(--text-muted)]" />
                  Parent Unit
                </span>
                <span className="text-[11px] text-[var(--text-muted)] font-normal">Optional</span>
              </label>
              <select
                value={parentId ?? ''}
                onChange={(e) => setParentId(e.target.value ? Number(e.target.value) : null)}
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
              >
                <option value="">None (Standalone Unit)</option>
                {eligibleParentUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    Sub-room of: {u.display_code ? `${u.display_code} · ` : ''}{u.name}
                  </option>
                ))}
              </select>
              {fieldErrors.parent_id?.[0] && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">{fieldErrors.parent_id[0]}</p>
              )}
            </div>

            {/* Capacity & Occupancy Limits */}
            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <h3 className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Users className="size-3.5 text-[var(--text-muted)]" />
                Capacity &amp; Occupancy
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">Quantity</label>
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Capacity <span className="text-[var(--danger-text)]">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={capacity}
                    onChange={(e) => setCapacity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Max Adults <span className="text-[var(--danger-text)]">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={maxAdults}
                    onChange={(e) => setMaxAdults(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Max Children
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={maxChildren}
                    onChange={(e) => setMaxChildren(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                  />
                </div>
              </div>
            </div>

            {/* Partner Assignment */}
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3.5">
              <PartnerPicker
                value={partnerId}
                onChange={setPartnerId}
                canManageUsers={canManageUsers}
              />
            </div>
          </form>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-end gap-2.5 shrink-0">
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
              className="px-4.5 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <div className="size-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="size-3.5" />
                  <span>Update Unit</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
