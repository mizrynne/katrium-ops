import React, { useState, useMemo } from 'react';
import { X, House, Save, AlertCircle, Users, Globe, Building2, GitBranch, Lock } from 'lucide-react';
import type { Unit, UpdateUnitRequest } from '@/types/unit.types';
import { PartnerPicker } from './PartnerPicker';

interface EditUnitDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  unit: Unit;
  onSubmit: (id: number, data: UpdateUnitRequest) => Promise<void>;
  existingUnits: Unit[];
  canManageUsers: boolean;
  isPartner: boolean;
}

export const EditUnitDrawer: React.FC<EditUnitDrawerProps> = ({
  isOpen,
  onClose,
  unit,
  onSubmit,
  existingUnits,
  canManageUsers,
  isPartner,
}) => {
  const [name, setName] = useState(unit.name);
  const [parentId, setParentId] = useState<number | null>(unit.parent_id);
  const [qty, setQty] = useState<number>(unit.qty || 1);
  const [capacity, setCapacity] = useState<number>(unit.capacity);
  const [maxAdults, setMaxAdults] = useState<number>(unit.max_adults ?? 1);
  const [maxChildren, setMaxChildren] = useState<number>(unit.max_children ?? 0);
  const [partnerId, setPartnerId] = useState<number | null>(unit.partner_id);
  const [beds24RoomId, setBeds24RoomId] = useState<string>(
    unit.beds24_room_id ? String(unit.beds24_room_id) : ''
  );
  const [isActive, setIsActive] = useState<boolean>(unit.is_active);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

    setError(null);
    setIsSubmitting(true);
    try {
      const payload: UpdateUnitRequest = {
        name: name.trim(),
        parent_id: parentId ? Number(parentId) : null,
        qty: Number(qty) || 1,
        capacity: Number(capacity) || 1,
        max_adults: Number(maxAdults) || 1,
        max_children: Number(maxChildren) || 0,
        partner_id: partnerId ? Number(partnerId) : null,
        is_active: isActive,
      };

      if (!isPartner) {
        payload.beds24_room_id = beds24RoomId.trim() ? beds24RoomId.trim() : null;
      }

      await onSubmit(unit.id, payload);
      onClose();
    } catch (err: unknown) {
      console.error('Failed to update unit:', err);
      const resData = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data;
      if (resData?.errors?.parent_id) {
        setError(resData.errors.parent_id[0]);
      } else if (resData?.message) {
        setError(resData.message);
      } else {
        setError((err as Error)?.message || 'Failed to update unit.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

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
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight truncate">
                Edit Unit: {unit.name}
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

            {/* Immutable Property Display */}
            <div>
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
              <div className="h-10 px-3 bg-[var(--bg-subtle)]/70 border border-[var(--border-subtle)] rounded-lg flex items-center text-xs text-[var(--text-secondary)] font-medium">
                {unit.property?.name || `Property #${unit.property_id}`}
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
            </div>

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
                    Sub-room of: {u.name}
                  </option>
                ))}
              </select>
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
