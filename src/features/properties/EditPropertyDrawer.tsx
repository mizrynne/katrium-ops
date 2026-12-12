import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Save,
  AlertCircle,
  Search,
  MapPin,
  ChevronDown,
  Loader2,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import type { Property, UpdatePropertyRequest } from '@/types/property.types';
import { PropertyMapPicker } from './PropertyMapPicker';
import {
  isFourDigitPostalCode,
  lookupPhPostalCode,
  searchPlaces,
  type PlaceSearchResult,
} from './ph-location-lookup';
import { extractApiError } from './rate-utils';

interface EditPropertyDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  property: Property;
  onSubmit: (id: number, data: UpdatePropertyRequest) => Promise<void>;
  isPartner?: boolean;
}

export const EditPropertyDrawer: React.FC<EditPropertyDrawerProps> = ({
  isOpen,
  onClose,
  property,
  onSubmit,
  isPartner = false,
}) => {
  const [name, setName] = useState(property.name);
  const [currency, setCurrency] = useState(property.currency || 'PHP');
  const [timezone, setTimezone] = useState(property.timezone || 'Asia/Manila');
  const [baseRate, setBaseRate] = useState<string>(
    property.base_rate !== null && property.base_rate !== undefined ? String(property.base_rate) : ''
  );
  const [country, setCountry] = useState(property.country || 'PH');
  const [address, setAddress] = useState(property.address || '');
  const [city, setCity] = useState(property.city || '');
  const [state, setState] = useState(property.state || '');
  const [zip, setZip] = useState(property.zip || '');
  const [latitude, setLatitude] = useState<string>(property.latitude?.toString() || '');
  const [longitude, setLongitude] = useState<string>(property.longitude?.toString() || '');
  const [checkInTime, setCheckInTime] = useState(property.check_in_time || '14:00');
  const [checkOutTime, setCheckOutTime] = useState(property.check_out_time || '12:00');
  const [isActive, setIsActive] = useState(property.is_active);

  const [locationQuery, setLocationQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [isResultsOpen, setIsResultsOpen] = useState(false);
  const [locationFeedback, setLocationFeedback] = useState<string | null>(null);
  const [mapZoom, setMapZoom] = useState<number>(15);
  const [isMapExpanded, setIsMapExpanded] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | undefined>(undefined);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isResultsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsResultsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isResultsOpen]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const runGeocodingSearch = async (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setIsResultsOpen(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsSearchingPlaces(true);
    try {
      const results = await searchPlaces(trimmed, controller.signal);
      if (!controller.signal.aborted) {
        setSearchResults(results);
        setIsResultsOpen(results.length > 0);

        if (isFourDigitPostalCode(trimmed) && results.length > 0) {
          const first = results[0];
          setZip(first.postalCode || trimmed);
          if (first.city) setCity(first.city);
          if (first.province) setState(first.province);
          if (first.country) setCountry(first.country);
          setLatitude(String(first.latitude));
          setLongitude(String(first.longitude));
          setMapZoom(13);
          setIsResultsOpen(false);
          setLocationFeedback(
            `Postal code ${trimmed} · ${[first.city, first.province].filter(Boolean).join(', ')}`
          );
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setSearchResults([]);
        setIsResultsOpen(false);
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsSearchingPlaces(false);
      }
    }
  };

  const handleLocationQueryChange = (val: string) => {
    setLocationQuery(val);
    const trimmed = val.trim();

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    if (!trimmed) {
      abortRef.current?.abort();
      setIsSearchingPlaces(false);
      setSearchResults([]);
      setIsResultsOpen(false);
      setLocationFeedback(null);
      return;
    }

    if (isFourDigitPostalCode(trimmed)) {
      const localMatch = lookupPhPostalCode(trimmed);
      if (localMatch) {
        abortRef.current?.abort();
        setIsSearchingPlaces(false);
        setSearchResults([]);
        setIsResultsOpen(false);
        setZip(localMatch.postalCode);
        setCity(localMatch.city);
        setState(localMatch.province);
        setCountry('PH');
        setLatitude(String(localMatch.latitude));
        setLongitude(String(localMatch.longitude));
        setMapZoom(13);
        setLocationFeedback(
          `PH postal code ${localMatch.postalCode} · ${localMatch.city}, ${localMatch.province}`
        );
        return;
      }
    }

    setLocationFeedback(null);

    if (trimmed.length < 3) {
      abortRef.current?.abort();
      setIsSearchingPlaces(false);
      setSearchResults([]);
      setIsResultsOpen(false);
      return;
    }

    debounceTimerRef.current = window.setTimeout(() => {
      void runGeocodingSearch(trimmed);
    }, 350);
  };

  const handleSelectPlace = (place: PlaceSearchResult) => {
    if (place.streetAddress) {
      setAddress(place.streetAddress);
    } else if (place.title && place.title !== place.city) {
      setAddress(place.title);
    }
    if (place.city) setCity(place.city);
    if (place.province) setState(place.province);
    if (place.country) setCountry(place.country);
    if (place.postalCode) setZip(place.postalCode);
    setLatitude(String(place.latitude));
    setLongitude(String(place.longitude));
    setMapZoom(16);
    setLocationQuery(place.title);
    setLocationFeedback(
      `Pinned ${place.title} (${place.latitude.toFixed(4)}, ${place.longitude.toFixed(4)})`
    );
    setIsResultsOpen(false);
  };

  const handleMapCoordsChange = (lat: number | null, lng: number | null) => {
    setLatitude(lat !== null ? String(lat) : '');
    setLongitude(lng !== null ? String(lng) : '');
    if (lat !== null && lng !== null) {
      setMapZoom(16);
    }
  };

  const parsedLat = latitude ? parseFloat(latitude) : null;
  const parsedLng = longitude ? parseFloat(longitude) : null;
  const hasCoords = parsedLat !== null && parsedLng !== null && !Number.isNaN(parsedLat) && !Number.isNaN(parsedLng);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Property name is required.');
      return;
    }

    const parsedRate = baseRate.trim() !== '' ? Number(baseRate) : null;
    if (!isPartner && parsedRate !== null && (Number.isNaN(parsedRate) || parsedRate < 0)) {
      setError('Base nightly rate must be a non-negative amount.');
      return;
    }

    setError(null);
    setErrorStatus(undefined);
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      // Never send `code` in PUT/PATCH /properties/{id} — it is immutable
      const payload: UpdatePropertyRequest = {
        name: name.trim(),
        currency: currency.trim() || 'PHP',
        timezone: timezone.trim() || 'Asia/Manila',
        ...(!isPartner ? { base_rate: parsedRate } : {}),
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

      await onSubmit(property.id, payload);
      onClose();
    } catch (err: unknown) {
      console.error('Failed to update property:', err);
      const extracted = extractApiError(err, 'Failed to update property.');
      setError(extracted.message);
      setErrorStatus(extracted.status);
      setFieldErrors(extracted.fieldErrors);
      if (extracted.status === 409) {
        setIsActive(property.is_active);
      }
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
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight truncate">
                Edit {property.name}
              </h2>
              {property.code && (
                <p className="text-[11px] font-mono text-[var(--text-secondary)]">
                  {property.code}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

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

            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                <span>Property Code</span>
                <span className="text-[10px] text-[var(--text-muted)] flex items-center gap-1 uppercase tracking-wider">
                  <Lock className="size-3" />
                  Immutable
                </span>
              </label>
              <div className="h-10 px-3 bg-[var(--bg-subtle)]/70 border border-[var(--border-subtle)] rounded-lg flex items-center text-xs font-mono font-semibold text-[var(--text-secondary)]">
                {property.code}
              </div>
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
                {fieldErrors.name?.[0] && (
                  <p className="mt-1 text-[11px] text-[var(--danger-text)]">{fieldErrors.name[0]}</p>
                )}
              </div>

              {!isPartner && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                    <span>Default Nightly Rate</span>
                    <span className="text-[11px] text-[var(--text-muted)] font-normal">
                      Optional · inherited by units without a custom rate
                    </span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-muted)] pointer-events-none">
                      {currency.trim() || 'PHP'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={99999999.99}
                      step="0.01"
                      value={baseRate}
                      onChange={(e) => setBaseRate(e.target.value)}
                      placeholder="Not set"
                      className={`${inputClass} pl-12 tabular-nums`}
                    />
                  </div>
                  {fieldErrors.base_rate?.[0] && (
                    <p className="mt-1 text-[11px] text-[var(--danger-text)]">{fieldErrors.base_rate[0]}</p>
                  )}
                </div>
              )}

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

            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3.5">
              <div ref={searchContainerRef} className="relative">
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                  Postal Code or Place Search
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[var(--text-muted)] pointer-events-none" />
                  <input
                    type="text"
                    value={locationQuery}
                    onChange={(e) => handleLocationQueryChange(e.target.value)}
                    onFocus={() => {
                      if (searchResults.length > 0) setIsResultsOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void runGeocodingSearch(locationQuery);
                      }
                    }}
                    placeholder="Enter 4-digit PH postal code (e.g. 2000) or landmark"
                    className="w-full h-10 pl-9 pr-9 text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                  {isSearchingPlaces ? (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-[var(--sage-text)] animate-spin" />
                  ) : (
                    locationQuery && (
                      <button
                        type="button"
                        onClick={() => handleLocationQueryChange('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-md hover:bg-[var(--bg-hover)] cursor-pointer"
                        aria-label="Clear location search"
                      >
                        <X className="size-3.5" />
                      </button>
                    )
                  )}
                </div>

                {locationFeedback && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--sage-text)]">
                    <CheckCircle2 className="size-3.5 shrink-0" />
                    <span className="truncate">{locationFeedback}</span>
                  </p>
                )}

                {isResultsOpen && searchResults.length > 0 && (
                  <div
                    role="listbox"
                    className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden divide-y divide-[var(--border-subtle)] max-h-56 overflow-y-auto"
                  >
                    {searchResults.map((place) => (
                      <button
                        key={place.id}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onClick={() => handleSelectPlace(place)}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-hover)] transition-colors flex items-start gap-2.5 cursor-pointer"
                      >
                        <MapPin className="size-4 text-[var(--sage-text)] shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <span className="block text-xs font-medium text-[var(--text-primary)] truncate">
                            {place.title}
                          </span>
                          <span className="block text-[11px] text-[var(--text-secondary)] truncate">
                            {place.subtitle}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div className="sm:col-span-4">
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
                  <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">Province / State</label>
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
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  aria-expanded={isMapExpanded}
                  onClick={() => setIsMapExpanded((prev) => !prev)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 hover:bg-[var(--bg-hover)]/65 transition-colors flex items-center justify-between gap-3 text-xs cursor-pointer"
                >
                  <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                    <MapPin className="size-3.5 text-[var(--sage-text)] shrink-0" />
                    <span>Fine-tune map pin</span>
                  </span>
                  <span className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                    {hasCoords ? (
                      <span className="font-mono tabular-nums text-[var(--sage-text)]">
                        {parsedLat?.toFixed(4)}, {parsedLng?.toFixed(4)}
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)]">Optional</span>
                    )}
                    <ChevronDown
                      className={`size-4 text-[var(--text-muted)] transition-transform duration-150 ${
                        isMapExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>

                {isMapExpanded && (
                  <div className="mt-3 space-y-3.5 pt-3 border-t border-[var(--border-subtle)]">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                          Latitude
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={latitude}
                          onChange={(e) => setLatitude(e.target.value)}
                          className={`${inputClass} font-mono tabular-nums`}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                          Longitude
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={longitude}
                          onChange={(e) => setLongitude(e.target.value)}
                          className={`${inputClass} font-mono tabular-nums`}
                        />
                      </div>
                    </div>

                    <PropertyMapPicker
                      latitude={parsedLat}
                      longitude={parsedLng}
                      onChange={handleMapCoordsChange}
                      propertyName={name.trim() || property.name}
                      zoom={mapZoom}
                    />
                  </div>
                )}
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
