import React, { useState } from 'react';
import { X, Plus, Home, AlertCircle, Building2, User, Link2 } from 'lucide-react';
import type {
  Unit,
  Property,
  CreateUnitPayload,
  UpdateUnitPayload,
} from '../types';

interface UnitFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateUnitPayload | UpdateUnitPayload, unitId?: number) => Promise<void>;
  editingUnit: Unit | null;
  initialParentUnit?: Unit | null;
  properties: Property[];
  availableUnits: Unit[];
  partnerUsers: { id: number; name: string; email: string }[];
  isStaff: boolean;
}

export const UnitFormModal: React.FC<UnitFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  editingUnit,
  initialParentUnit,
  properties,
  availableUnits,
  partnerUsers,
  isStaff,
}) => {
  const isEditing = !!editingUnit;

  // Active properties only for creation
  const activeProperties = properties.filter((p) => p.is_active || (editingUnit && editingUnit.property_id === p.id));

  // Form states initialized directly from editingUnit or defaults
  const [propertyId, setPropertyId] = useState<number>(
    editingUnit?.property_id ?? initialParentUnit?.property_id ?? activeProperties[0]?.id ?? 1
  );
  const [name, setName] = useState<string>(editingUnit?.name ?? '');
  const [parentId, setParentId] = useState<number | null>(
    editingUnit?.parent_id ?? initialParentUnit?.id ?? null
  );
  const [beds24RoomId, setBeds24RoomId] = useState<string>(editingUnit?.beds24_room_id ?? '');
  const [qty, setQty] = useState<number>(editingUnit?.qty ?? 1);
  const [capacity, setCapacity] = useState<number>(editingUnit?.capacity ?? 2);
  const [maxAdults, setMaxAdults] = useState<string>(
    editingUnit?.max_adults !== null && editingUnit?.max_adults !== undefined
      ? String(editingUnit.max_adults)
      : ''
  );
  const [maxChildren, setMaxChildren] = useState<string>(
    editingUnit?.max_children !== null && editingUnit?.max_children !== undefined
      ? String(editingUnit.max_children)
      : ''
  );
  const [partnerId, setPartnerId] = useState<number | null>(editingUnit?.partner_id ?? null);
  const [isActive, setIsActive] = useState<boolean>(editingUnit?.is_active ?? true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<{ message?: string; errors?: Record<string, string[]> } | null>(null);

  // Filter potential parent units: must be in the same property, cannot be the unit itself or a descendant
  const eligibleParentUnits = availableUnits.filter((u) => {
    if (u.property_id !== propertyId) return false;
    if (isEditing && u.id === editingUnit.id) return false;
    // Don't allow parenting under a child if editing
    if (isEditing && u.parent_id === editingUnit.id) return false;
    return true;
  });

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    if (!name.trim()) {
      setApiError({ errors: { name: ['Unit name is required.'] } });
      return;
    }
    if (qty < 1) {
      setApiError({ errors: { qty: ['Quantity must be at least 1.'] } });
      return;
    }
    if (capacity < 1) {
      setApiError({ errors: { capacity: ['Capacity must be at least 1.'] } });
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing) {
        // property_id cannot be changed (422 if sent)
        const payload: UpdateUnitPayload = {
          name: name.trim(),
          parent_id: parentId,
          qty,
          capacity,
          max_adults: maxAdults !== '' ? Number(maxAdults) : null,
          max_children: maxChildren !== '' ? Number(maxChildren) : null,
          is_active: isActive,
          partner_id: partnerId,
        };
        if (isStaff) {
          payload.beds24_room_id = beds24RoomId.trim() || null;
        }

        await onSubmit(payload, editingUnit.id);
      } else {
        const payload: CreateUnitPayload = {
          property_id: propertyId,
          name: name.trim(),
          parent_id: parentId,
          qty,
          capacity,
          max_adults: maxAdults !== '' ? Number(maxAdults) : null,
          max_children: maxChildren !== '' ? Number(maxChildren) : null,
          is_active: isActive,
          partner_id: partnerId,
        };
        if (isStaff) {
          payload.beds24_room_id = beds24RoomId.trim() || null;
        }

        await onSubmit(payload);
      }
      onClose();
    } catch (err: unknown) {
      console.error('Submit unit error:', err);
      const resData = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data;
      if (resData) {
        setApiError(resData);
      } else {
        setApiError({
          message: (err as Error)?.message || 'Failed to save unit. Please check input values.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-xl max-h-[90vh] bg-white rounded-2xl shadow-xl border border-neutral-200/80 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between shrink-0 bg-[#fbf8f2]/60">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-orange-50 text-[#e36f3c] flex items-center justify-center border border-orange-100">
              <Home className="size-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-neutral-900 tracking-tight">
                {isEditing ? `Edit Unit: ${editingUnit.name}` : initialParentUnit ? `Add Sub-unit under ${initialParentUnit.name}` : 'Create Unit'}
              </h2>
              <p className="text-xs text-neutral-500">
                {isEditing ? 'Update unit configuration, capacity, and Beds24 integration.' : 'Register a new rentable villa, condo room, or sub-unit.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 rounded-lg hover:bg-neutral-100"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {apiError?.message && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2 text-red-800">
              <AlertCircle className="size-4 text-red-600 shrink-0 mt-0.5" />
              <span>{apiError.message}</span>
            </div>
          )}

          {/* Property (immutable on edit) */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1.5">
              <Building2 className="size-3.5 text-neutral-400" />
              Property <span className="text-red-500">*</span>
              {isEditing && (
                <span className="text-[10.5px] font-normal text-neutral-400 ml-auto">
                  (Property cannot be changed after creation)
                </span>
              )}
            </label>
            <select
              value={propertyId}
              disabled={isEditing}
              onChange={(e) => {
                setPropertyId(Number(e.target.value));
                setParentId(null); // Reset parent if property changes
              }}
              className={`w-full h-10 px-3 bg-white border rounded-lg text-xs sm:text-sm text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#e36f3c]/20 focus:border-[#e36f3c] ${
                isEditing ? 'bg-neutral-100 cursor-not-allowed text-neutral-500' : 'border-neutral-200'
              }`}
            >
              {activeProperties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.city ? `(${p.city})` : ''}
                </option>
              ))}
            </select>
            {apiError?.errors?.property_id && (
              <p className="text-[11px] text-red-600 mt-1">{apiError.errors.property_id[0]}</p>
            )}
          </div>

          {/* Unit Name & Parent Unit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Unit / Room Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Bali Suite 1204"
                className={`w-full h-10 px-3 bg-white border rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#e36f3c]/20 focus:border-[#e36f3c] ${
                  apiError?.errors?.name ? 'border-red-400 bg-red-50/20' : 'border-neutral-200'
                }`}
              />
              {apiError?.errors?.name && (
                <p className="text-[11px] text-red-600 mt-1">{apiError.errors.name[0]}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Parent Unit <span className="text-neutral-400 font-normal">(Optional hierarchy)</span>
              </label>
              <select
                value={parentId ?? ''}
                onChange={(e) => setParentId(e.target.value ? Number(e.target.value) : null)}
                className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-xs sm:text-sm text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#e36f3c]/20 focus:border-[#e36f3c]"
              >
                <option value="">None (Top-level master unit)</option>
                {eligibleParentUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} (ID: #{u.id})
                  </option>
                ))}
              </select>
              {apiError?.errors?.parent_id && (
                <p className="text-[11px] text-red-600 mt-1">{apiError.errors.parent_id[0]}</p>
              )}
            </div>
          </div>

          {/* Beds24 Room ID (Staff only) */}
          {isStaff && (
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1.5">
                <Link2 className="size-3.5 text-neutral-400" />
                Beds24 Room ID <span className="text-neutral-400 font-normal">(Required for online booking sync)</span>
              </label>
              <input
                type="text"
                value={beds24RoomId}
                onChange={(e) => setBeds24RoomId(e.target.value)}
                placeholder="e.g. BD-AZN-1204"
                className="w-full h-10 px-3 font-mono bg-white border border-neutral-200 rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#e36f3c]/20 focus:border-[#e36f3c]"
              />
              {!beds24RoomId && (
                <p className="text-[10.5px] text-amber-700 mt-1">
                  Note: A unit without Beds24 Room ID cannot receive external reservations or sync to OTA channels.
                </p>
              )}
            </div>
          )}

          {/* Quantities & Capacity */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-neutral-50/70 p-3 rounded-xl border border-neutral-200/60">
            <div>
              <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                Quantity <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs font-medium"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                Total Capacity <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                value={capacity}
                onChange={(e) => setCapacity(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs font-medium"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                Max Adults
              </label>
              <input
                type="number"
                min={1}
                placeholder="e.g. 2"
                value={maxAdults}
                onChange={(e) => setMaxAdults(e.target.value)}
                className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                Max Children
              </label>
              <input
                type="number"
                min={0}
                placeholder="e.g. 1"
                value={maxChildren}
                onChange={(e) => setMaxChildren(e.target.value)}
                className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs"
              />
            </div>
          </div>

          {/* Partner Assignment */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1.5">
              <User className="size-3.5 text-neutral-400" />
              Assigned Business Partner
            </label>
            <select
              value={partnerId ?? ''}
              onChange={(e) => setPartnerId(e.target.value ? Number(e.target.value) : null)}
              className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-xs sm:text-sm text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#e36f3c]/20 focus:border-[#e36f3c]"
            >
              <option value="">No Partner Assigned (Company Owned)</option>
              {partnerUsers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.email})
                </option>
              ))}
            </select>
            {apiError?.errors?.partner_id && (
              <p className="text-[11px] text-red-600 mt-1">{apiError.errors.partner_id[0]}</p>
            )}
          </div>

          {/* Active status */}
          <div className="pt-2 flex items-center gap-2.5">
            <input
              type="checkbox"
              id="unit_is_active"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="size-4 text-[#e36f3c] rounded border-neutral-300 focus:ring-[#e36f3c] cursor-pointer"
            />
            <label htmlFor="unit_is_active" className="text-xs font-medium text-neutral-700 cursor-pointer">
              Active unit (available for schedules and bookings)
            </label>
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-neutral-100 bg-neutral-50/70 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-4.5 py-2 text-xs font-medium text-white bg-[#e36f3c] hover:bg-[#cf6030] rounded-lg transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <div className="size-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                <span>{isEditing ? 'Save Changes' : 'Create Unit'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
