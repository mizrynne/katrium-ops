import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Filter,
  RefreshCw,
  Building,
  AlertTriangle,
  X,
  User,
  Ban,
} from 'lucide-react';
import { listUnits } from '@/features/units/api';
import { listBookings, updateBooking } from '@/features/bookings/api';
import {
  CALENDAR_STATUSES,
  type Booking,
  type BookingChangedEvent,
  type BookingRuleError,
  type BookingStatus,
  type ListBookingsParams,
} from '@/features/bookings/types';
import type { Unit } from '@/features/units/types';
import { BookingCalendarGantt } from '@/features/bookings/components/booking-calendar-gantt';
import { BookingDetailDrawer } from '@/features/bookings/components/booking-detail-drawer';
import { BookingFormModal } from '@/features/bookings/components/booking-form-modal';
import { useAuthStore } from '@/stores/use-auth-store';
import { getEchoClient } from '@/lib/echo';

async function fetchAllActiveUnits() {
  const all: Unit[] = [];
  let page = 1;

  while (true) {
    const res = await listUnits({ is_active: true, per_page: 100, page });
    all.push(...res.data);
    if (page >= (res.meta?.last_page ?? 1)) break;
    page += 1;
  }

  return all;
}

async function fetchAllWindowBookings(params: Omit<ListBookingsParams, 'page' | 'per_page'>) {
  const all: Booking[] = [];
  let page = 1;

  while (true) {
    const res = await listBookings({ ...params, per_page: 500, page });
    all.push(...res.data);
    if (page >= (res.meta?.last_page ?? 1)) break;
    page += 1;
  }

  return all;
}

function calcNights(checkIn: string, checkOut: string): number {
  const [sy, sm, sd] = checkIn.slice(0, 10).split('-').map(Number);
  const [ey, em, ed] = checkOut.slice(0, 10).split('-').map(Number);
  return Math.max(
    1,
    Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / (1000 * 60 * 60 * 24))
  );
}

export default function BookingCalendar() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const canManageBookings = Boolean(user?.permissions.includes('manage:bookings'));
  const isStaff = Boolean(
    user?.roles.includes('Superadmin') || user?.roles.includes('Manager')
  );

  const guestIdParam = searchParams.get('guest_id');
  const guestFilterId = guestIdParam && !Number.isNaN(Number(guestIdParam)) ? Number(guestIdParam) : undefined;

  const [currentDate, setCurrentDate] = useState<Date>(() => new Date(2026, 10, 1));

  const [propertyFilter, setPropertyFilter] = useState<number | 'all'>('all');
  const [otaFilter, setOtaFilter] = useState<string>('all');
  const [showCancelledOnly, setShowCancelledOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createInitialUnitId, setCreateInitialUnitId] = useState<number | null>(null);
  const [createInitialCheckIn, setCreateInitialCheckIn] = useState<string>('');
  const [createInitialCheckOut, setCreateInitialCheckOut] = useState<string>('');

  const [conflictData, setConflictData] = useState<NonNullable<BookingRuleError['conflict']> | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const dateWindow = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const lastDay = new Date(year, month + 1, 0);

    const from = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const to = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;
    return { from, to, year, month };
  }, [currentDate]);

  const {
    data: allUnits = [],
    isLoading: isUnitsLoading,
    refetch: refetchUnits,
  } = useQuery({
    queryKey: ['units', { is_active: true, allPages: true }],
    queryFn: fetchAllActiveUnits,
    staleTime: 1000 * 60 * 5,
  });

  const filteredUnits = useMemo(() => {
    if (propertyFilter === 'all') return allUnits;
    return allUnits.filter((u) => u.property_id === Number(propertyFilter));
  }, [allUnits, propertyFilter]);

  const activeStatuses = useMemo<BookingStatus[]>(
    () => (showCancelledOnly ? ['canceled'] : CALENDAR_STATUSES),
    [showCancelledOnly]
  );

  const bookingsQueryKey = useMemo(
    () => [
      'bookings',
      {
        from: dateWindow.from,
        to: dateWindow.to,
        status: showCancelledOnly ? 'canceled' : 'active',
        property_id: propertyFilter === 'all' ? undefined : propertyFilter,
        ota_source: otaFilter === 'all' ? undefined : otaFilter,
        guest_id: guestFilterId,
        search: searchQuery.trim() || undefined,
      },
    ],
    [dateWindow.from, dateWindow.to, showCancelledOnly, propertyFilter, otaFilter, guestFilterId, searchQuery]
  );

  const {
    data: bookings = [],
    isLoading: isBookingsLoading,
    isRefetching: isBookingsRefetching,
    refetch: refetchBookings,
  } = useQuery({
    queryKey: bookingsQueryKey,
    queryFn: () =>
      fetchAllWindowBookings({
        from: dateWindow.from,
        to: dateWindow.to,
        status: activeStatuses,
        property_id: propertyFilter === 'all' ? undefined : Number(propertyFilter),
        ota_source: otaFilter === 'all' ? undefined : otaFilter,
        guest_id: guestFilterId,
        search: searchQuery.trim() || undefined,
        sort: 'check_in',
      }),
    staleTime: 1000 * 60 * 2,
  });

  useEffect(() => {
    const nextMonth = new Date(dateWindow.year, dateWindow.month + 1, 1);
    const prevMonth = new Date(dateWindow.year, dateWindow.month - 1, 1);

    const getMonthRange = (d: Date) => {
      const y = d.getFullYear();
      const m = d.getMonth();
      const last = new Date(y, m + 1, 0).getDate();
      return {
        from: `${y}-${String(m + 1).padStart(2, '0')}-01`,
        to: `${y}-${String(m + 1).padStart(2, '0')}-${String(last).padStart(2, '0')}`,
      };
    };

    const nextRange = getMonthRange(nextMonth);
    const prevRange = getMonthRange(prevMonth);
    const statusKey = showCancelledOnly ? 'canceled' : 'active';

    queryClient.prefetchQuery({
      queryKey: ['bookings', { from: nextRange.from, to: nextRange.to, status: statusKey }],
      queryFn: () =>
        fetchAllWindowBookings({
          from: nextRange.from,
          to: nextRange.to,
          status: activeStatuses,
          sort: 'check_in',
        }),
    });

    queryClient.prefetchQuery({
      queryKey: ['bookings', { from: prevRange.from, to: prevRange.to, status: statusKey }],
      queryFn: () =>
        fetchAllWindowBookings({
          from: prevRange.from,
          to: prevRange.to,
          status: activeStatuses,
          sort: 'check_in',
        }),
    });
  }, [dateWindow, queryClient, showCancelledOnly, activeStatuses]);

  useEffect(() => {
    if (!isStaff) return;
    const echoClient = getEchoClient();
    if (!echoClient) return;

    try {
      const channel = echoClient.private('calendar');

      channel.listen('.booking.changed', (event: BookingChangedEvent) => {
        if (import.meta.env.DEV) {
          console.log('Real-time booking changed event received:', event);
        }
        queryClient.invalidateQueries({ queryKey: ['bookings'] });
      });

      channel.error((err: unknown) => {
        console.info('Real-time calendar channel authorization:', err);
      });

      return () => {
        channel.stopListening('.booking.changed');
      };
    } catch (err) {
      console.warn('Echo subscription setup notice:', err);
    }
  }, [isStaff, queryClient]);

  const uniqueProperties = useMemo(() => {
    const map = new Map<number, string>();
    allUnits.forEach((u) => {
      if (u.property_id && u.property?.name) {
        map.set(u.property_id, u.property.name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [allUnits]);

  const handleSelectBooking = (booking: Booking) => {
    setSelectedBooking(booking);
    setIsDrawerOpen(true);
  };

  const handleCreateAt = (unitId: number, checkInDate: string, checkOutDate?: string) => {
    if (!canManageBookings) return;
    setCreateInitialUnitId(unitId);
    setCreateInitialCheckIn(checkInDate);
    setCreateInitialCheckOut(checkOutDate || '');
    setIsCreateModalOpen(true);
  };

  const handleOpenGeneralCreate = () => {
    setCreateInitialUnitId(null);
    setCreateInitialCheckIn(dateWindow.from);
    setCreateInitialCheckOut('');
    setIsCreateModalOpen(true);
  };

  const handleUpdateBookingDates = useCallback(
    async (
      booking: Booking,
      updates: { unit_id?: number; check_in?: string; check_out?: string }
    ) => {
      if (!canManageBookings) return;
      setMoveError(null);
      setConflictData(null);

      const previousBookings = queryClient.getQueryData<Booking[]>(bookingsQueryKey);

      const nextCheckIn = updates.check_in ?? booking.check_in;
      const nextCheckOut = updates.check_out ?? booking.check_out;
      const nextUnitId = updates.unit_id ?? booking.unit_id;
      const targetUnit = allUnits.find((u) => u.id === nextUnitId);

      queryClient.setQueryData<Booking[]>(bookingsQueryKey, (old) => {
        if (!old) return old;
        return old.map((b) =>
          b.id === booking.id
            ? {
                ...b,
                unit_id: nextUnitId,
                unit: targetUnit
                  ? { id: targetUnit.id, name: targetUnit.name, property_id: targetUnit.property_id }
                  : b.unit,
                check_in: nextCheckIn,
                check_out: nextCheckOut,
                nights: calcNights(nextCheckIn, nextCheckOut),
              }
            : b
        );
      });

      try {
        await updateBooking(booking.id, updates);
        queryClient.invalidateQueries({ queryKey: ['bookings'] });
      } catch (err: unknown) {
        if (previousBookings) {
          queryClient.setQueryData(bookingsQueryKey, previousBookings);
        }

        const response = (err as { response?: { status?: number; data?: unknown } })?.response;
        if (response?.status === 422) {
          const errorData = response.data as
            | BookingRuleError
            | { message?: string; errors?: Record<string, string[]> };
          if (errorData && 'code' in errorData) {
            if (errorData.code === 'booking_overlap' && errorData.conflict) {
              setConflictData(errorData.conflict);
            } else {
              setMoveError(errorData.message);
            }
          } else {
            setMoveError(errorData?.message || 'Unable to reschedule reservation.');
          }
        } else {
          setMoveError('Failed to save schedule changes. Reverted.');
        }
      }
    },
    [canManageBookings, queryClient, bookingsQueryKey, allUnits]
  );

  const handleConflictDetected = (conflict: NonNullable<BookingRuleError['conflict']>) => {
    setConflictData(conflict);
  };

  const handleViewConflictBooking = () => {
    if (!conflictData) return;
    const clashing = bookings.find((b) => b.id === conflictData.booking_id);
    if (clashing) {
      setSelectedBooking(clashing);
      setIsDrawerOpen(true);
    }
  };

  const clearGuestFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('guest_id');
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-6.25rem)] md:h-[calc(100vh-3rem)] lg:h-[calc(100vh-3.5rem)] overflow-hidden space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <h1 className="font-serif text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
          Booking Calendar
        </h1>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              refetchUnits();
              refetchBookings();
            }}
            disabled={isBookingsRefetching}
            className="h-9 px-3 bg-[var(--bg-surface)] border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Refresh Calendar"
          >
            <RefreshCw className={`size-3.5 ${isBookingsRefetching ? 'animate-spin text-[var(--sage-text)]' : 'text-[var(--text-secondary)]'}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {canManageBookings && (
            <button
              type="button"
              onClick={handleOpenGeneralCreate}
              className="h-9 px-3.5 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] rounded-lg text-xs font-medium shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="size-4" />
              <span>Create Booking</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-[var(--bg-surface)] p-3 rounded-xl border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
            <input
              type="text"
              placeholder={
                canManageBookings
                  ? 'Search guest, Beds24 ID, or code...'
                  : 'Search guest or unit...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-8 pr-3 border border-[var(--border-strong)] rounded-lg text-xs leading-normal bg-[var(--bg-input)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Building className="size-3.5 text-[var(--text-muted)] shrink-0" />
            <select
              value={propertyFilter}
              onChange={(e) => setPropertyFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="h-9 px-2.5 border border-[var(--border-strong)] rounded-lg text-xs leading-normal bg-[var(--bg-input)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden cursor-pointer"
            >
              <option value="all">All Properties</option>
              {uniqueProperties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <Filter className="size-3.5 text-[var(--text-muted)] shrink-0" />
            <select
              value={otaFilter}
              onChange={(e) => setOtaFilter(e.target.value)}
              className="h-9 px-2.5 border border-[var(--border-strong)] rounded-lg text-xs leading-normal bg-[var(--bg-input)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden cursor-pointer"
            >
              <option value="all">All Channels</option>
              <option value="direct">Ktrium</option>
              <option value="airbnb">Airbnb</option>
              <option value="booking">Booking.com</option>
              <option value="agoda">Agoda</option>
              <option value="block">Beds24 Blocks</option>
            </select>
          </div>

          <button
            type="button"
            aria-pressed={showCancelledOnly}
            onClick={() => setShowCancelledOnly((prev) => !prev)}
            className={`h-9 px-3 border rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              showCancelledOnly
                ? 'bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)]'
                : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
            title={showCancelledOnly ? 'Showing cancelled bookings only (click to show active)' : 'Show only cancelled bookings'}
          >
            <Ban className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Cancelled</span>
          </button>

          {guestFilterId !== undefined && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--brand-nav-bg)] border border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] font-medium text-[11px]">
              <User className="size-3" />
              <span>Guest #{guestFilterId}</span>
              <button
                type="button"
                onClick={clearGuestFilter}
                className="p-0.5 hover:bg-[var(--bg-hover)] rounded cursor-pointer"
                title="Clear guest filter"
              >
                <X className="size-3" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 text-[var(--text-secondary)] text-xs tabular-nums">
          <span>
            <strong className="text-[var(--text-primary)] font-medium">{filteredUnits.length}</strong> units
          </span>
          <span className="text-[var(--border-strong)]">·</span>
          <span>
            <strong className="text-[var(--text-primary)] font-medium">{bookings.length}</strong>{' '}
            {showCancelledOnly
              ? `cancelled booking${bookings.length === 1 ? '' : 's'}`
              : `booking${bookings.length === 1 ? '' : 's'}`}
          </span>
        </div>
      </div>

      {/* Reschedule / Move Error Alert */}
      {moveError && (
        <div className="p-3 bg-[var(--warn-wash)] border border-[var(--warn-border)] rounded-xl text-[var(--warn-text)] text-xs flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>{moveError}</span>
          </div>
          <button
            type="button"
            onClick={() => setMoveError(null)}
            className="p-1 text-[var(--warn-text)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Conflict Highlighting Alert */}
      {conflictData && (
        <div className="p-3 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-xl text-[var(--danger-text)] text-xs flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>
              <strong>Overlap:</strong> Clashes with Booking #{conflictData.booking_id} ({conflictData.ota_source.toUpperCase()}) ·{' '}
              {conflictData.check_in.slice(0, 10)} to {conflictData.check_out.slice(0, 10)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleViewConflictBooking}
              className="px-2.5 py-1 bg-[var(--danger)] hover:bg-[var(--danger-hover)] text-[var(--cta-fg)] rounded font-medium text-[11px] cursor-pointer"
            >
              View Stay
            </button>
            <button
              type="button"
              onClick={() => setConflictData(null)}
              className="p-1 text-[var(--danger-text)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Gantt Calendar Container */}
      <div className="flex-1 min-h-0">
        {isUnitsLoading || isBookingsLoading ? (
          <div className="h-full flex items-center justify-center bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)]">
            <div className="flex flex-col items-center gap-2 text-[var(--text-secondary)] text-xs">
              <RefreshCw className="size-5 animate-spin text-[var(--sage-text)]" />
              <span>Loading calendar...</span>
            </div>
          </div>
        ) : (
          <BookingCalendarGantt
            currentDate={currentDate}
            onDateChange={setCurrentDate}
            units={filteredUnits}
            bookings={bookings}
            onSelectBooking={handleSelectBooking}
            onCreateBookingAt={handleCreateAt}
            onUpdateBookingDates={handleUpdateBookingDates}
            conflictBookingId={conflictData?.booking_id}
          />
        )}
      </div>

      {/* Detail & Folio Drawer */}
      <BookingDetailDrawer
        booking={selectedBooking}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onBookingUpdated={(updated) => {
          setSelectedBooking(updated);
          queryClient.invalidateQueries({ queryKey: ['bookings'] });
        }}
        onBookingCanceled={() => {
          queryClient.invalidateQueries({ queryKey: ['bookings'] });
        }}
      />

      {/* Create Booking Modal */}
      <BookingFormModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        units={allUnits}
        initialUnitId={createInitialUnitId}
        initialCheckIn={createInitialCheckIn}
        initialCheckOut={createInitialCheckOut}
        onBookingCreated={() => {
          queryClient.invalidateQueries({ queryKey: ['bookings'] });
        }}
        onConflictDetected={handleConflictDetected}
      />
    </div>
  );
}