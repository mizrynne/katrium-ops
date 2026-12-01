import React, { useState, useMemo } from 'react';
import { X, House, Plus, AlertCircle, Users, Globe, Building2, GitBranch } from 'lucide-react';
import type { StoreUnitRequest, Unit } from '@/types/unit.types';
import type { Property } from '@/types/property.types';
import { PartnerPicker } from './PartnerPicker';

interface CreateUnitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: StoreUnitRequest) => Promise<void>;
  properties: Property[];
  existingUnits: Unit[];
  canManageUsers: boolean;
  isPartner: boolean;
  initialPropertyId?: number;
}

export const CreateUnitModal: React.FC<CreateUnitModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  properties,
  existingUnits,
  canManageUsers,
  isPartner,
  initialPropertyId,
}) => {
  const activeProperties = useMemo(() => properties.filter((p) => p.is_active), [properties]);

  const [propertyId, setPropertyId] = useState<number>(
    initialPropertyId || (activeProperties[0]?.id ?? 1)
  );
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState<number | null>(null);
  const [qty, setQty] = useState<number>(1);
  const [capacity, setCapacity] = useState<number>(4);
  const [maxAdults, setMaxAdults] = useState<number>(3);
  const [maxChildren, setMaxChildren] = useState<number>(2);
  const [partnerId, setPartnerId] = useState<number | null>(null);
  const [beds24RoomId, setBeds24RoomId] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

    setError(null);
    setIsSubmitting(true);
    try {
      const payload: StoreUnitRequest = {
        property_id: Number(propertyId),
        name: name.trim(),
        parent_id: parentId ? Number(parentId) : null,
        qty: Number(qty) || 1,
        capacity: Number(capacity) || 1,
        max_adults: Number(maxAdults) || 1,
        max_children: Number(maxChildren) || 0,
        partner_id: partnerId ? Number(partnerId) : null,
        beds24_room_id: !isPartner && beds24RoomId.trim() ? beds24RoomId.trim() : null,
      };

      await onSubmit(payload);
      onClose();
    } catch (err: unknown) {
      console.error('Failed to create unit:', err);
      const resMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(resMsg || (err as Error)?.message || 'Failed to create unit.');
    } finally {
      setIsSubmitting(false);
    }
  };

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
            <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              Add New Unit
            </h2>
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
                    {p.name} ({p.city || p.country})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                Unit Name <span className="text-[var(--danger-text)]">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Azure Bali Tower 1204 - Deluxe Studio"
                className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                required
              />
            </div>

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
                    Sub-room of: {u.name}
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

          {/* Partner Assignment & Beds24 */}
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3.5">
            <PartnerPicker
              value={partnerId}
              onChange={setPartnerId}
              canManageUsers={canManageUsers}
            />

            {!isPartner && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
                  <Globe className="size-3.5 text-[var(--text-muted)]" />
                  Beds24 Room ID
                </label>
                <input
                  type="text"
                  value={beds24RoomId}
                  onChange={(e) => setBeds24RoomId(e.target.value)}
                  placeholder="e.g. 80911"
                  className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
                />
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
