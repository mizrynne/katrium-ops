import React, { useState } from 'react';
import { X, Plus, Building2, AlertCircle, Clock, Globe } from 'lucide-react';
import type { Property, CreatePropertyPayload, UpdatePropertyPayload } from '../types';

interface PropertyFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreatePropertyPayload | UpdatePropertyPayload, propertyId?: number) => Promise<void>;
  editingProperty: Property | null;
  isStaff: boolean;
}

export const PropertyFormModal: React.FC<PropertyFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  editingProperty,
  isStaff,
}) => {
  const isEditing = !!editingProperty;

  // Form states initialized directly from editingProperty or business defaults
  const [name, setName] = useState<string>(editingProperty?.name ?? '');
  const [beds24Id, setBeds24Id] = useState<string>(editingProperty?.beds24_id ?? '');
  const [currency, setCurrency] = useState<string>(editingProperty?.currency ?? 'PHP');
  const [timezone, setTimezone] = useState<string>(editingProperty?.timezone ?? 'Asia/Manila');
  const [country, setCountry] = useState<string>(editingProperty?.country ?? 'PH');
  const [address, setAddress] = useState<string>(editingProperty?.address ?? '');
  const [city, setCity] = useState<string>(editingProperty?.city ?? 'San Fernando');
  const [state, setState] = useState<string>(editingProperty?.state ?? 'Pampanga');
  const [zip, setZip] = useState<string>(editingProperty?.zip ?? '');
  const [latitude, setLatitude] = useState<string>(
    editingProperty?.latitude !== null && editingProperty?.latitude !== undefined
      ? String(editingProperty.latitude)
      : ''
  );
  const [longitude, setLongitude] = useState<string>(
    editingProperty?.longitude !== null && editingProperty?.longitude !== undefined
      ? String(editingProperty.longitude)
      : ''
  );
  const [checkInTime, setCheckInTime] = useState<string>(editingProperty?.check_in_time ?? '14:00');
  const [checkOutTime, setCheckOutTime] = useState<string>(editingProperty?.check_out_time ?? '12:00');
  const [isActive, setIsActive] = useState<boolean>(editingProperty?.is_active ?? true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<{ message?: string; errors?: Record<string, string[]> } | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    if (!name.trim()) {
      setApiError({ errors: { name: ['Property name is required.'] } });
      return;
    }
    if (!currency.trim() || currency.trim().length !== 3) {
      setApiError({ errors: { currency: ['Currency must be a 3-letter ISO code (e.g. PHP).'] } });
      return;
    }
    if (!timezone.trim()) {
      setApiError({ errors: { timezone: ['Timezone is required (e.g. Asia/Manila).'] } });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: CreatePropertyPayload = {
        name: name.trim(),
        currency: currency.trim().toUpperCase(),
        timezone: timezone.trim(),
        country: country.trim().toUpperCase() || 'PH',
        address: address.trim() || null,
        city: city.trim() || null,
        state: state.trim() || null,
        zip: zip.trim() || null,
        latitude: latitude !== '' ? parseFloat(latitude) : null,
        longitude: longitude !== '' ? parseFloat(longitude) : null,
        check_in_time: checkInTime.trim() || '14:00',
        check_out_time: checkOutTime.trim() || '12:00',
        is_active: isActive,
      };

      if (isStaff) {
        payload.beds24_id = beds24Id.trim() || null;
      }

      if (isEditing) {
        await onSubmit(payload, editingProperty.id);
      } else {
        await onSubmit(payload);
      }
      onClose();
    } catch (err: unknown) {
      console.error('Submit property error:', err);
      const resData = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data;
      if (resData) {
        setApiError(resData);
      } else {
        setApiError({
          message: (err as Error)?.message || 'Failed to save property. Please check input values.',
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
            <div className="size-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100">
              <Building2 className="size-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-neutral-900 tracking-tight">
                {isEditing ? `Edit Property: ${editingProperty.name}` : 'Register New Property'}
              </h2>
              <p className="text-xs text-neutral-500">
                {isEditing ? 'Update property details, address, and default check-in policies.' : 'Configure villa site or condo development.'}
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

          {/* Property Name & Beds24 ID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Property Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Azure North San Fernando"
                className={`w-full h-10 px-3 bg-white border rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#e36f3c]/20 focus:border-[#e36f3c] ${
                  apiError?.errors?.name ? 'border-red-400 bg-red-50/20' : 'border-neutral-200'
                }`}
              />
              {apiError?.errors?.name && (
                <p className="text-[11px] text-red-600 mt-1">{apiError.errors.name[0]}</p>
              )}
            </div>

            {isStaff && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Beds24 Property ID <span className="text-neutral-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={beds24Id}
                  onChange={(e) => setBeds24Id(e.target.value)}
                  placeholder="e.g. KM-AZN-SF"
                  className="w-full h-10 px-3 font-mono bg-white border border-neutral-200 rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#e36f3c]/20 focus:border-[#e36f3c]"
                />
                {apiError?.errors?.beds24_id && (
                  <p className="text-[11px] text-red-600 mt-1">{apiError.errors.beds24_id[0]}</p>
                )}
              </div>
            )}
          </div>

          {/* Currency, Timezone & Country */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-neutral-50/70 p-3 rounded-xl border border-neutral-200/60">
            <div>
              <label className="block text-[11px] font-semibold text-neutral-600 mb-1 flex items-center gap-1">
                <Globe className="size-3 text-neutral-400" />
                Currency <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                placeholder="PHP"
                className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs font-mono font-medium uppercase"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                Timezone <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                placeholder="Asia/Manila"
                className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                Country Code
              </label>
              <input
                type="text"
                maxLength={2}
                value={country}
                onChange={(e) => setCountry(e.target.value.toUpperCase())}
                placeholder="PH"
                className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs font-mono uppercase"
              />
            </div>
          </div>

          {/* Location details */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Street Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Jose Abad Santos Ave"
                className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#e36f3c]/20 focus:border-[#e36f3c]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 mb-1">City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="San Fernando"
                  className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Province / State</label>
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="Pampanga"
                  className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Zip Code</label>
                <input
                  type="text"
                  value={zip}
                  onChange={(e) => setZip(e.target.value)}
                  placeholder="2000"
                  className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                  Latitude (-90..90)
                </label>
                <input
                  type="number"
                  step="any"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="e.g. 15.0487"
                  className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                  Longitude (-180..180)
                </label>
                <input
                  type="number"
                  step="any"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="e.g. 120.6922"
                  className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {/* Default Check-in / Check-out Schedule */}
          <div className="bg-neutral-50/70 p-3 rounded-xl border border-neutral-200/60">
            <h4 className="text-[11px] font-semibold text-neutral-700 flex items-center gap-1.5 mb-2">
              <Clock className="size-3.5 text-neutral-500" />
              Default Booking Schedule (24-Hour)
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10.5px] text-neutral-500 mb-1">
                  Default Check-in (HH:mm)
                </label>
                <input
                  type="text"
                  value={checkInTime}
                  onChange={(e) => setCheckInTime(e.target.value)}
                  placeholder="14:00"
                  className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-neutral-500 mb-1">
                  Default Check-out (HH:mm)
                </label>
                <input
                  type="text"
                  value={checkOutTime}
                  onChange={(e) => setCheckOutTime(e.target.value)}
                  placeholder="12:00"
                  className="w-full h-9 px-2.5 bg-white border border-neutral-200 rounded-md text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {/* Active status */}
          <div className="pt-1 flex items-center gap-2.5">
            <input
              type="checkbox"
              id="prop_is_active"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="size-4 text-[#e36f3c] rounded border-neutral-300 focus:ring-[#e36f3c] cursor-pointer"
            />
            <label htmlFor="prop_is_active" className="text-xs font-medium text-neutral-700 cursor-pointer">
              Active property (units can be registered and booked)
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
                <span>{isEditing ? 'Save Changes' : 'Create Property'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
