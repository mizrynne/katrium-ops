import React, { useState } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import type { Property, UpdatePropertyRequest } from '@/types/property.types';
import { PropertyMapPicker } from './PropertyMapPicker';

interface EditPropertyDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  property: Property;
  onSubmit: (id: number, data: UpdatePropertyRequest) => Promise<void>;
  isPartner: boolean;
}

export const EditPropertyDrawer: React.FC<EditPropertyDrawerProps> = ({
  isOpen,
  onClose,
  property,
  onSubmit,
  isPartner,
}) => {
  const [name, setName] = useState(property.name);
  const [currency, setCurrency] = useState(property.currency || 'PHP');
  const [timezone, setTimezone] = useState(property.timezone || 'Asia/Manila');
  const [country, setCountry] = useState(property.country || 'PH');
  const [address, setAddress] = useState(property.address || '');
  const [city, setCity] = useState(property.city || '');
  const [state, setState] = useState(property.state || '');
  const [zip, setZip] = useState(property.zip || '');
  const [latitude, setLatitude] = useState<string>(property.latitude?.toString() || '');
  const [longitude, setLongitude] = useState<string>(property.longitude?.toString() || '');
  const [checkInTime, setCheckInTime] = useState(property.check_in_time || '14:00');
  const [checkOutTime, setCheckOutTime] = useState(property.check_out_time || '12:00');
  const [beds24Id, setBeds24Id] = useState(property.beds24_id ? String(property.beds24_id) : '');
  const [isActive, setIsActive] = useState(property.is_active);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleMapCoordsChange = (lat: number | null, lng: number | null) => {
    setLatitude(lat !== null ? String(lat) : '');
    setLongitude(lng !== null ? String(lng) : '');
  };

  const parsedLat = latitude ? parseFloat(latitude) : null;
  const parsedLng = longitude ? parseFloat(longitude) : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Property name is required.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const payload: UpdatePropertyRequest = {
        name: name.trim(),
        currency: currency.trim() || 'PHP',
        timezone: timezone.trim() || 'Asia/Manila',
        country: country.trim() || 'PH',
        address: address.trim() || null,
        city: city.trim() || null,
        state: state.trim() || null,
        zip: zip.trim() || null,
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
        check_in_time: checkInTime || '14:00',
        check_out_time: checkOutTime || '12:00',
        is_active: isActive,
      };

      if (!isPartner) {
        payload.beds24_id = beds24Id.trim() ? beds24Id.trim() : null;
      }

      await onSubmit(property.id, payload);
      onClose();
    } catch (err: unknown) {
      console.error('Failed to update property:', err);
      const resMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(resMsg || (err as Error)?.message || 'Failed to update property.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    'w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]';

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/55 backdrop-blur-xs">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div
          className="w-screen max-w-xl bg-[var(--bg-surface)] shadow-2xl border-l border-[var(--border-subtle)] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0 bg-[var(--bg-subtle)]">
            <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              Edit {property.name}
            </h2>
            <button
              onClick={onClose}
              className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
            {error && (
              <div className="p-3 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg flex items-start gap-2.5 text-xs text-[var(--danger-text)]">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="p-3.5 bg-[var(--bg-subtle)]/70 rounded-xl border border-[var(--border-subtle)] flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-primary)]">
                {isActive ? 'Active' : 'Archived'}
              </span>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                  Property Name <span className="text-[var(--danger-text)]">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">Currency</label>
                <input
                  type="text"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  maxLength={3}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">Timezone</label>
                <input
                  type="text"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-3.5">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">Street Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">State / Province</label>
                  <input
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">Country</label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value.toUpperCase())}
                    maxLength={2}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">Postal Code</label>
                  <input
                    type="text"
                    value={zip}
                    onChange={(e) => setZip(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="mt-3">
                <PropertyMapPicker
                  latitude={parsedLat}
                  longitude={parsedLng}
                  onChange={handleMapCoordsChange}
                  propertyName={name.trim() || property.name}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Check-in Time
                  </label>
                  <input
                    type="time"
                    value={checkInTime}
                    onChange={(e) => setCheckInTime(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Check-out Time
                  </label>
                  <input
                    type="time"
                    value={checkOutTime}
                    onChange={(e) => setCheckOutTime(e.target.value)}
                    className={inputClass}
                  />
                </div>

                {!isPartner && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                      Beds24 Property ID
                    </label>
                    <input
                      type="text"
                      value={beds24Id}
                      onChange={(e) => setBeds24Id(e.target.value)}
                      placeholder="e.g. 109281"
                      className={inputClass}
                    />
                  </div>
                )}
              </div>
            </div>
          </form>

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
              className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="size-3.5" />
              <span>{isSubmitting ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
