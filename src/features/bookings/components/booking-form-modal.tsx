import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Calendar,
  Clock,
  User,
  CreditCard,
  Building,
  AlertTriangle,
  AlertCircle,
  Plus,
  Users,
  Search,
} from 'lucide-react';
import type { Unit } from '@/features/units/types';
import type { Guest } from '@/features/guests/types';
import type { CreateBookingPayload, BookingRuleError, OtaSource } from '../types';
import { createBooking } from '../api';
import { listGuests } from '@/features/guests/api';

interface BookingFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  units: Unit[];
  initialUnitId?: number | null;
  initialCheckIn?: string;
  initialCheckOut?: string;
  onBookingCreated?: () => void;
  onConflictDetected?: (conflict: NonNullable<BookingRuleError['conflict']>) => void;
}

interface BookingFormDialogProps {
  onClose: () => void;
  units: Unit[];
  initialUnitId?: number | null;
  initialCheckIn?: string;
  initialCheckOut?: string;
  onBookingCreated?: () => void;
  onConflictDetected?: (conflict: NonNullable<BookingRuleError['conflict']>) => void;
}

function BookingFormDialog({
  onClose,
  units,
  initialUnitId,
  initialCheckIn,
  initialCheckOut,
  onBookingCreated,
  onConflictDetected,
}: BookingFormDialogProps) {
  const defaultUnit = useMemo(() => {
    return initialUnitId
      ? units.find((u) => u.id === initialUnitId)
      : units.find((u) => u.beds24_room_id && u.is_active);
  }, [units, initialUnitId]);

  const [selectedUnitId, setSelectedUnitId] = useState<number | ''>(defaultUnit?.id || '');
  const [checkInDate, setCheckInDate] = useState<string>(
    initialCheckIn || new Date().toISOString().slice(0, 10)
  );
  const [checkInTime, setCheckInTime] = useState<string>(defaultUnit?.property?.check_in_time || '14:00');
  const [checkOutDate, setCheckOutDate] = useState<string>(initialCheckOut || '');
  const [checkOutTime, setCheckOutTime] = useState<string>(defaultUnit?.property?.check_out_time || '12:00');

  const [guestMode, setGuestMode] = useState<'existing' | 'new'>('existing');
  const [existingGuests, setExistingGuests] = useState<Guest[]>([]);
  const [isLoadingGuests, setIsLoadingGuests] = useState<boolean>(true);
  const [guestSearch, setGuestSearch] = useState<string>('');
  const [selectedGuestId, setSelectedGuestId] = useState<number | ''>('');

  const [guestFirstName, setGuestFirstName] = useState('');
  const [guestLastName, setGuestLastName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestCountry, setGuestCountry] = useState('PH');

  const [numAdults, setNumAdults] = useState<number>(1);
  const [numChildren, setNumChildren] = useState<number>(0);

  const [totalPrice, setTotalPrice] = useState<number | ''>(0);
  const [amountPaid, setAmountPaid] = useState<number | ''>(0);
  const [deposit, setDeposit] = useState<number | ''>(0);

  const [otaSource, setOtaSource] = useState<OtaSource>('direct');
  const [status, setStatus] = useState<'confirmed' | 'pending'>('confirmed');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [conflictData, setConflictData] = useState<BookingRuleError['conflict'] | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    let active = true;
    listGuests({ per_page: 100 })
      .then((res) => {
        if (active) setExistingGuests(res.data);
      })
      .catch((err) => console.warn('Failed to preload guests:', err))
      .finally(() => {
        if (active) setIsLoadingGuests(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedUnit = useMemo(() => {
    return units.find((u) => u.id === Number(selectedUnitId));
  }, [units, selectedUnitId]);

  const handleUnitChange = (uId: number | '') => {
    setSelectedUnitId(uId);
    const found = units.find((u) => u.id === Number(uId));
    if (found?.property?.check_in_time) {
      setCheckInTime(found.property.check_in_time);
    }
    if (found?.property?.check_out_time) {
      setCheckOutTime(found.property.check_out_time);
    }
  };

  const nightsCount = useMemo(() => {
    if (!checkInDate || !checkOutDate) return 0;
    const start = new Date(checkInDate);
    const end = new Date(checkOutDate);
    const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  }, [checkInDate, checkOutDate]);

  const selectedGuest = useMemo(() => {
    return existingGuests.find((g) => g.id === Number(selectedGuestId));
  }, [existingGuests, selectedGuestId]);

  const balanceDue = Math.max(0, (Number(totalPrice) || 0) - (Number(amountPaid) || 0));

  const filteredGuests = useMemo(() => {
    if (!guestSearch.trim()) return existingGuests;
    const q = guestSearch.toLowerCase();
    return existingGuests.filter(
      (g) =>
        (g.full_name && g.full_name.toLowerCase().includes(q)) ||
        (g.email && g.email.toLowerCase().includes(q)) ||
        (g.phone && g.phone.includes(q))
    );
  }, [existingGuests, guestSearch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setConflictData(null);
    setFieldErrors({});

    if (!selectedUnitId) {
      setErrorMessage('Please select an active unit.');
      return;
    }

    if (!checkInDate || !checkOutDate) {
      setErrorMessage('Please select check-in and check-out dates.');
      return;
    }

    if (nightsCount <= 0) {
      setErrorMessage('Check-out date must be after check-in date.');
      return;
    }

    const checkInDateTime = `${checkInDate}T${checkInTime || '14:00'}:00`;
    const checkOutDateTime = `${checkOutDate}T${checkOutTime || '12:00'}:00`;

    const payload: CreateBookingPayload = {
      unit_id: Number(selectedUnitId),
      check_in: checkInDateTime,
      check_out: checkOutDateTime,
      ota_source: otaSource,
      status: status,
      num_adults: Number(numAdults),
      num_children: Number(numChildren),
      total_price: Number(totalPrice) || 0,
      amount_paid: Number(amountPaid) || 0,
      deposit: Number(deposit) || 0,
    };

    if (guestMode === 'existing') {
      if (!selectedGuestId) {
        setErrorMessage('Please select an existing guest or create a new one.');
        return;
      }
      payload.guest_id = Number(selectedGuestId);
    } else {
      if (!guestFirstName.trim()) {
        setErrorMessage('First name is required.');
        return;
      }
      payload.guest = {
        first_name: guestFirstName.trim(),
        last_name: guestLastName.trim() || null,
        email: guestEmail.trim() || null,
        phone: guestPhone.trim() || null,
        country: guestCountry || 'PH',
      };
    }

    setIsSubmitting(true);

    try {
      await createBooking(payload);
      onBookingCreated?.();
      onClose();
    } catch (err: unknown) {
      const response = (err as { response?: { status?: number; data?: unknown } })?.response;
      if (response?.status === 422) {
        const errorData = response.data as BookingRuleError | { message: string; errors: Record<string, string[]> };

        if ('code' in errorData) {
          setErrorMessage(errorData.message);
          if (errorData.code === 'booking_overlap' && errorData.conflict) {
            setConflictData(errorData.conflict);
            onConflictDetected?.(errorData.conflict);
          }
        } else {
          setErrorMessage(errorData.message || 'Validation failed.');
          setFieldErrors(errorData.errors || {});
        }
      } else {
        setErrorMessage('Failed to create booking.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const propertyGroupedUnits = useMemo(() => {
    const map = new Map<string, Unit[]>();
    units.forEach((u) => {
      const propName = u.property?.name || 'Other Units';
      if (!map.has(propName)) map.set(propName, []);
      map.get(propName)!.push(u);
    });
    return Array.from(map.entries());
  }, [units]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.55 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black backdrop-blur-xs"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-2xl bg-[var(--bg-surface)] rounded-2xl shadow-2xl border border-[var(--border-subtle)] overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand-nav-text)] border border-[var(--brand-nav-border)] flex items-center justify-center">
              <Calendar className="size-4" />
            </div>
            <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)]">Create Reservation</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-md transition-colors cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Form scrollable container */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-xs text-[var(--text-primary)]">
          {errorMessage && (
            <div className="p-3.5 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-xl text-[var(--danger-text)] flex items-start gap-2.5">
              <AlertCircle className="size-4 shrink-0 mt-0.5 text-[var(--danger)]" />
              <div className="flex-1">
                <p className="font-medium text-xs">{errorMessage}</p>
                {conflictData && (
                  <div className="mt-2 p-2 bg-[var(--bg-surface)]/75 border border-[var(--danger-border)] rounded text-[11px] space-y-0.5">
                    <div>
                      Booking #{conflictData.booking_id} ({conflictData.ota_source.toUpperCase()})
                    </div>
                    <div className="tabular-nums">
                      {conflictData.check_in.slice(0, 10)} to {conflictData.check_out.slice(0, 10)}
                    </div>
                  </div>
                )}
                {fieldErrors && Object.keys(fieldErrors).length > 0 && (
                  <ul className="mt-1 list-disc list-inside space-y-0.5 text-[11px]">
                    {Object.entries(fieldErrors).map(([field, msgs]) => (
                      <li key={field}>
                        <strong className="capitalize">{field}</strong>: {msgs.join(', ')}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* 1. Unit Selector */}
          <div>
            <label className="font-medium text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
              <Building className="size-3.5 text-[var(--brand)]" />
              <span>Unit *</span>
            </label>
            <select
              value={selectedUnitId}
              onChange={(e) => handleUnitChange(e.target.value === '' ? '' : Number(e.target.value))}
              className="w-full h-10 px-3 border border-[var(--border-strong)] rounded-lg text-sm bg-[var(--bg-input)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
              required
            >
              <option value="">Choose unit</option>
              {propertyGroupedUnits.map(([propName, unitList]) => (
                <optgroup key={propName} label={propName}>
                  {unitList.map((u) => {
                    const isLinked = Boolean(u.beds24_room_id);
                    return (
                      <option
                        key={u.id}
                        value={u.id}
                        disabled={!isLinked || !u.is_active}
                      >
                        {u.name} {isLinked ? `(Cap: ${u.capacity})` : '(Unlinked)'}
                      </option>
                    );
                  })}
                </optgroup>
              ))}
            </select>
            {selectedUnit && (
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--text-secondary)] tabular-nums">
                <span>{selectedUnit.property?.name}</span>
                <span>
                  Max {selectedUnit.max_adults ?? selectedUnit.capacity} adults · {selectedUnit.max_children ?? 0} children
                </span>
              </div>
            )}
          </div>

          {/* 2. Dates & Times */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-3.5 bg-[var(--bg-subtle)]/45 rounded-xl border border-[var(--border-subtle)]">
            <div>
              <label className="font-medium text-[var(--text-primary)] mb-1 flex items-center gap-1">
                <Calendar className="size-3 text-[var(--brand)]" />
                <span>Check-In *</span>
              </label>
              <input
                type="date"
                value={checkInDate}
                onChange={(e) => setCheckInDate(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                required
              />
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <Clock className="size-3 text-[var(--text-muted)]" />
                <input
                  type="time"
                  value={checkInTime}
                  onChange={(e) => setCheckInTime(e.target.value)}
                  className="px-1.5 py-0.5 border border-[var(--border-strong)] rounded text-[11px] bg-[var(--bg-input)] text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div>
              <label className="font-medium text-[var(--text-primary)] mb-1 flex items-center gap-1">
                <Calendar className="size-3 text-[var(--brand)]" />
                <span>Check-Out *</span>
              </label>
              <input
                type="date"
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                required
              />
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <Clock className="size-3 text-[var(--text-muted)]" />
                <input
                  type="time"
                  value={checkOutTime}
                  onChange={(e) => setCheckOutTime(e.target.value)}
                  className="px-1.5 py-0.5 border border-[var(--border-strong)] rounded text-[11px] bg-[var(--bg-input)] text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="sm:col-span-2 pt-1.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[var(--text-secondary)] font-medium tabular-nums">
              <span>Duration</span>
              <span className="text-[var(--brand)] font-semibold">
                {nightsCount} {nightsCount === 1 ? 'Night' : 'Nights'}
              </span>
            </div>
          </div>

          {/* 3. Guest Selection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                <User className="size-3.5 text-[var(--brand)]" />
                <span>Guest *</span>
              </label>

              <div className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setGuestMode('existing')}
                  className={`px-2.5 py-0.5 rounded font-medium transition-all cursor-pointer ${
                    guestMode === 'existing'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Existing Guest
                </button>
                <button
                  type="button"
                  onClick={() => setGuestMode('new')}
                  className={`px-2.5 py-0.5 rounded font-medium transition-all cursor-pointer ${
                    guestMode === 'new'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  New Guest
                </button>
              </div>
            </div>

            {guestMode === 'existing' ? (
              <div className="p-3.5 bg-[var(--bg-subtle)]/45 rounded-xl border border-[var(--border-subtle)] space-y-3">
                <div className="relative">
                  <Search className="size-3.5 absolute left-2.5 top-2.5 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    placeholder="Search guests by name, email, or phone..."
                    value={guestSearch}
                    onChange={(e) => setGuestSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                  />
                </div>

                <select
                  value={selectedGuestId}
                  onChange={(e) => setSelectedGuestId(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 border border-[var(--border-strong)] rounded-lg text-xs bg-[var(--bg-input)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                  disabled={isLoadingGuests}
                >
                  <option value="">Select guest profile</option>
                  {filteredGuests.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.full_name || 'Guest'} {g.email ? `(${g.email})` : ''}
                      {g.tag ? ` [${g.tag.toUpperCase()}]` : ''}
                    </option>
                  ))}
                </select>

                {selectedGuest && selectedGuest.tag === 'blacklisted' && (
                  <div className="p-2.5 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg text-[var(--danger-text)] flex items-center gap-2">
                    <AlertTriangle className="size-4 shrink-0 text-[var(--danger)]" />
                    <span className="text-[11px]">
                      <strong>{selectedGuest.full_name}</strong> is blacklisted. Confirm before proceeding.
                    </span>
                  </div>
                )}

                {selectedGuest &&
                  selectedGuest.tag !== 'blacklisted' &&
                  (selectedGuest.tag || selectedGuest.total_stays !== undefined) && (
                    <div className="text-[11px] text-[var(--text-secondary)] flex items-center justify-between tabular-nums">
                      {selectedGuest.tag ? (
                        <span className="capitalize">{selectedGuest.tag}</span>
                      ) : (
                        <span />
                      )}
                      {selectedGuest.total_stays !== undefined && (
                        <span>{selectedGuest.total_stays} completed stay(s)</span>
                      )}
                    </div>
                  )}
              </div>
            ) : (
              <div className="p-3.5 bg-[var(--bg-subtle)]/45 rounded-xl border border-[var(--border-subtle)] space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[var(--text-primary)] font-medium mb-1">
                      First Name *
                    </label>
                    <input
                      type="text"
                      value={guestFirstName}
                      onChange={(e) => setGuestFirstName(e.target.value)}
                      placeholder="e.g. Maria"
                      className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--text-primary)] font-medium mb-1">
                      Last Name
                    </label>
                    <input
                      type="text"
                      value={guestLastName}
                      onChange={(e) => setGuestLastName(e.target.value)}
                      placeholder="e.g. Santos"
                      className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[var(--text-primary)] font-medium mb-1">Email</label>
                    <input
                      type="email"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      placeholder="guest@example.com"
                      className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--text-primary)] font-medium mb-1">
                      Phone
                    </label>
                    <input
                      type="tel"
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="+639171234567"
                      className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[var(--text-primary)] font-medium mb-1">Country</label>
                  <input
                    type="text"
                    maxLength={2}
                    value={guestCountry}
                    onChange={(e) => setGuestCountry(e.target.value.toUpperCase())}
                    placeholder="PH"
                    className="w-24 px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden uppercase"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 4. Occupancy */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-medium text-[var(--text-primary)] mb-1 flex items-center gap-1">
                <Users className="size-3 text-[var(--brand)]" />
                <span>Adults</span>
              </label>
              <input
                type="number"
                min={1}
                max={99}
                value={numAdults}
                onChange={(e) => setNumAdults(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] tabular-nums focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                required
              />
            </div>
            <div>
              <label className="font-medium text-[var(--text-primary)] mb-1 flex items-center gap-1">
                <Users className="size-3 text-[var(--brand)]" />
                <span>Children</span>
              </label>
              <input
                type="number"
                min={0}
                max={99}
                value={numChildren}
                onChange={(e) => setNumChildren(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] tabular-nums focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
              />
            </div>
          </div>

          {/* 5. Pricing & Folio */}
          <div className="p-3.5 bg-[var(--bg-subtle)]/45 rounded-xl border border-[var(--border-subtle)] space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
              <CreditCard className="size-3.5 text-[var(--brand)]" />
              <span>Folio (PHP)</span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] font-medium mb-1">
                  Total Price (₱) *
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={totalPrice}
                  onChange={(e) => setTotalPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] tabular-nums focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] font-medium mb-1">
                  Amount Paid (₱)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] tabular-nums focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] font-medium mb-1">
                  Deposit (₱)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={deposit}
                  onChange={(e) => setDeposit(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] tabular-nums focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between items-center text-xs font-medium tabular-nums">
              <span className="text-[var(--text-secondary)]">Balance Due</span>
              <span className={balanceDue > 0 ? 'text-[var(--warn-text)]' : 'text-[var(--sage-text)]'}>
                ₱{balanceDue.toLocaleString()}
              </span>
            </div>
          </div>

          {/* 6. Channel Source & Initial Status */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[var(--text-primary)] mb-1">Channel</label>
              <select
                value={otaSource}
                onChange={(e) => setOtaSource(e.target.value as OtaSource)}
                className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
              >
                <option value="direct">Direct</option>
                <option value="airbnb">Airbnb</option>
                <option value="booking">Booking.com</option>
                <option value="agoda">Agoda</option>
                <option value="expedia">Expedia</option>
                <option value="block">Beds24 Block</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-[var(--text-primary)] mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'confirmed' | 'pending')}
                className="w-full px-2.5 py-1.5 border border-[var(--border-strong)] rounded-md text-xs bg-[var(--bg-input)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
              >
                <option value="confirmed">Confirmed</option>
                <option value="pending">Pending</option>
              </select>
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-lg text-xs font-medium transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-5 py-2 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] rounded-lg text-xs font-medium transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>{isSubmitting ? 'Creating...' : 'Confirm Reservation'}</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export function BookingFormModal(props: BookingFormModalProps) {
  return (
    <AnimatePresence>
      {props.isOpen && (
        <BookingFormDialog
          key={`${props.initialUnitId}-${props.initialCheckIn}-${props.initialCheckOut}`}
          {...props}
        />
      )}
    </AnimatePresence>
  );
}
