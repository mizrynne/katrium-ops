import React, { useState, useMemo } from 'react';
import {
  X,
  House,
  Plus,
  AlertCircle,
  Users,
  Building2,
  GitBranch,
  ChevronDown,
  Tag,
} from 'lucide-react';
import type { StoreUnitRequest, Unit } from '@/types/unit.types';
import type { Property } from '@/types/property.types';
import { PartnerPicker } from './PartnerPicker';
import { extractApiError, formatNightlyRate } from '@/features/properties/rate-utils';

interface CreateUnitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: StoreUnitRequest) => Promise<void>;
  properties: Property[];
  existingUnits: Unit[];
  canManageUsers: boolean;
  isPartner?: boolean;
  initialPropertyId?: number;
  initialParentId?: number | null;
}

export const CreateUnitModal: React.FC<CreateUnitModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  properties,
  existingUnits,
  canManageUsers,
  isPartner = false,
  initialPropertyId,
  initialParentId = null,
}) => {
  const activeProperties = useMemo(() => properties.filter((p) => p.is_active), [properties]);

  const [propertyId, setPropertyId] = useState<number>(
    initialPropertyId || (activeProperties[0]?.id ?? 1)
  );
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState<number | null>(initialParentId);
  const [baseRate, setBaseRate] = useState<string>('');
  const [partnerSharePercent, setPartnerSharePercent] = useState<string>('70');
  const [qty, setQty] = useState<number>(1);
  const [capacity, setCapacity] = useState<number>(4);
  const [maxAdults, setMaxAdults] = useState<number>(3);
  const [maxChildren, setMaxChildren] = useState<number>(2);
  const [partnerId, setPartnerId] = useState<number | null>(null);

  // Optional advanced identifier overrides
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [unitNumber, setUnitNumber] = useState('');
  const [ownerCode, setOwnerCode] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const selectedProperty = useMemo(
    () => properties.find((p) => p.id === propertyId),
    [properties, propertyId]
  );

  const availableParentUnits = useMemo(() => {
    return existingUnits.filter(
      (u) => u.property_id === propertyId && u.is_active && u.parent_id === null
    );
  }, [existingUnits, propertyId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Unit name is required.');
      return;
    }
    if (!propertyId) {
      setError('Please select an active property.');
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
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const trimmedUnitNumber = unitNumber.trim().toUpperCase();
      const trimmedOwnerCode = ownerCode.trim().toUpperCase();

      const payload: StoreUnitRequest = {
        property_id: Number(propertyId),
        name: name.trim(),
        ...(trimmedUnitNumber ? { unit_number: trimmedUnitNumber } : {}),
        ...(trimmedOwnerCode ? { owner_code: trimmedOwnerCode } : {}),
        ...(!isPartner && parsedRate !== null ? { base_rate: parsedRate } : {}),
        ...(!isPartner ? { partner_share_percent: parsedShare } : {}),
        parent_id: parentId ? Number(parentId) : null,
        qty: Number(qty) || 1,
        capacity: Number(capacity) || 1,
        max_adults: Number(maxAdults) || 1,
        max_children: Number(maxChildren) || 0,
        partner_id: partnerId ? Number(partnerId) : null,
      };

      await onSubmit(payload);
      onClose();
    } catch (err: unknown) {
      console.error('Failed to create unit:', err);
      const extracted = extractApiError(err, 'Failed to create unit.');
      setError(extracted.message);
      setFieldErrors(extracted.fieldErrors);
      if (extracted.fieldErrors.unit_number || extracted.fieldErrors.owner_code) {
        setIsAdvancedOpen(true);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const propertyRateHint =
    !isPartner &&
    selectedProperty?.base_rate !== null &&
    selectedProperty?.base_rate !== undefined
      ? `Leave blank to inherit property rate (${formatNightlyRate(
          selectedProperty.base_rate,
          selectedProperty.currency
        )})`
      : 'Optional · leave blank to inherit property rate';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0 bg-[var(--bg-subtle)]">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand)] flex items-center justify-center border border-[var(--brand-nav-border)]">
              <House className="size-4.5" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight">
                Add New Unit
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Unit code and display code are generated automatically on save.
              </p>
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
            <div className="p-3 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg flex items-start gap-2.5 text-xs text-[var(--danger-text)]">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Property & Identity */}
          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
                <Building2 className="size-3.5 text-[var(--text-muted)]" />
                Select Property <span className="text-[var(--danger-text)]">*</span>
              </label>
              <select
                value={propertyId}
                onChange={(e) => {
                  setPropertyId(Number(e.target.value));
                  setParentId(null);
                }}
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
                required
              >
                {activeProperties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code ? `[${p.code}] ` : ''}{p.name} ({p.city || p.country})
                  </option>
                ))}
              </select>
              {fieldErrors.property_id?.[0] && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">{fieldErrors.property_id[0]}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                Unit Name <span className="text-[var(--danger-text)]">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Room 201 or Azure Bali Tower 1204"
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                required
              />
              {fieldErrors.name?.[0] && (
                <p className="mt-1 text-[11px] text-[var(--danger-text)]">{fieldErrors.name[0]}</p>
              )}
            </div>

            {!isPartner && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between gap-2">
                    <span>Nightly Base Rate</span>
                    <span className="text-[11px] text-[var(--text-muted)] font-normal truncate">
                      {propertyRateHint}
                    </span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-muted)] pointer-events-none">
                      {selectedProperty?.currency || 'PHP'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={99999999.99}
                      step="0.01"
                      value={baseRate}
                      onChange={(e) => setBaseRate(e.target.value)}
                      placeholder={
                        selectedProperty?.base_rate !== null &&
                        selectedProperty?.base_rate !== undefined
                          ? `Inherits ${selectedProperty.base_rate}`
                          : '0.00'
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
                {availableParentUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    Sub-room of: {u.display_code ? `${u.display_code} · ` : ''}{u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Capacity & Quantities */}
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

          {/* Progressive Disclosure: Optional Advanced Identifiers */}
          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              aria-expanded={isAdvancedOpen}
              onClick={() => setIsAdvancedOpen((prev) => !prev)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 hover:bg-[var(--bg-hover)]/65 transition-colors flex items-center justify-between gap-3 text-xs cursor-pointer"
            >
              <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                <Tag className="size-3.5 text-[var(--sage-text)] shrink-0" />
                <span>Advanced identifiers</span>
              </span>
              <span className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                <span className="text-[var(--text-muted)]">
                  {unitNumber || ownerCode
                    ? [unitNumber, ownerCode].filter(Boolean).join(' · ')
                    : 'Auto-generated'}
                </span>
                <ChevronDown
                  className={`size-4 text-[var(--text-muted)] transition-transform duration-150 ${
                    isAdvancedOpen ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>

            {isAdvancedOpen && (
              <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Unit Number
                  </label>
                  <input
                    type="text"
                    value={unitNumber}
                    onChange={(e) =>
                      setUnitNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20))
                    }
                    maxLength={20}
                    placeholder="Auto-derived (e.g. 201)"
                    className="w-full h-10 px-3 text-xs sm:text-sm font-mono bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                  />
                  {fieldErrors.unit_number?.[0] ? (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                      {fieldErrors.unit_number[0]}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Unique within property · A-Z, 0-9, and dashes
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Owner Code
                  </label>
                  <input
                    type="text"
                    value={ownerCode}
                    onChange={(e) =>
                      setOwnerCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
                    }
                    maxLength={6}
                    placeholder="Auto (KM or initials)"
                    className="w-full h-10 px-3 text-xs sm:text-sm font-mono bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                  />
                  {fieldErrors.owner_code?.[0] ? (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">
                      {fieldErrors.owner_code[0]}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      2–6 chars A-Z0-9 · omit for KM or partner initials
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </form>

        {/* Footer */}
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
            className="px-4.5 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <div className="size-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>Creating...</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                <span>Create Unit</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
