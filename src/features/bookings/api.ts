import { api } from '@/lib/axios';
import { voidBookingSystemRowsOffline } from '@/features/financials/ledger-api';
import type {
  Booking,
  BookingList,
  BookingItem,
  BookingItemWithMessage,
  CreateBookingPayload,
  UpdateBookingPayload,
  ListBookingsParams,
  BookingRuleError,
} from './types';
import { CALENDAR_STATUSES } from './types';

// Realistic mock dataset for offline preview and resilient testing
let mockBookings: Booking[] = [
  {
    id: 1001,
    unit_id: 101, // Bali Tower Suite 1204 (Master)
    unit: { id: 101, name: 'Bali Tower Suite 1204 (Master)', property_id: 1 },
    guest_id: 1,
    guest: {
      id: 1,
      first_name: 'Sofia',
      last_name: 'Mercado',
      full_name: 'Sofia Mercado',
      tag: 'vip',
      total_stays: 6,
      email: 'sofia.mercado@gmail.com',
      phone: '+639175551234',
    },
    ota_source: 'direct',
    status: 'confirmed',
    check_in: '2026-11-04T14:00:00',
    check_out: '2026-11-08T12:00:00',
    nights: 4,
    num_adults: 2,
    num_children: 1,
    total_price: 18500,
    amount_paid: 18500,
    deposit: 3000,
    balance_due: 0,
    commission_amount: 0,
    channel_confirmation_code: 'DIR-2026-1001',
    sync: {
      status: 'synced',
      last_synced_at: '2026-11-04T14:05:00Z',
      beds24_booking_id: 'B24-88912',
      error: null,
    },
    created_at: '2026-10-25T10:00:00Z',
    updated_at: '2026-11-04T14:05:00Z',
  },
  {
    id: 1002,
    unit_id: 101, // Same-day turnover on Nov 8!
    unit: { id: 101, name: 'Bali Tower Suite 1204 (Master)', property_id: 1 },
    guest_id: 2,
    guest: {
      id: 2,
      first_name: 'Marcus',
      last_name: 'Chen',
      full_name: 'Marcus Chen',
      tag: 'regular',
      total_stays: 2,
      email: 'marcus.chen@outlook.com',
      phone: '+6591234567',
    },
    ota_source: 'airbnb',
    status: 'confirmed',
    check_in: '2026-11-08T15:00:00',
    check_out: '2026-11-12T11:00:00',
    nights: 4,
    num_adults: 2,
    num_children: 0,
    total_price: 21000,
    amount_paid: 21000,
    deposit: 0,
    balance_due: 0,
    commission_amount: 3150,
    channel_confirmation_code: 'HM49X29A1',
    sync: {
      status: 'synced',
      last_synced_at: '2026-10-28T12:00:00Z',
      beds24_booking_id: 'B24-89045',
      error: null,
    },
    created_at: '2026-10-28T11:58:00Z',
    updated_at: '2026-10-28T12:00:00Z',
  },
  {
    id: 1003,
    unit_id: 101,
    unit: { id: 101, name: 'Bali Tower Suite 1204 (Master)', property_id: 1 },
    guest_id: null,
    guest: null,
    ota_source: 'block',
    status: 'confirmed',
    check_in: '2026-11-14T09:00:00',
    check_out: '2026-11-16T17:00:00',
    nights: 2,
    num_adults: 0,
    num_children: 0,
    total_price: 0,
    amount_paid: 0,
    deposit: 0,
    balance_due: 0,
    commission_amount: 0,
    channel_confirmation_code: null,
    sync: {
      status: 'synced',
      last_synced_at: '2026-11-01T08:00:00Z',
      beds24_booking_id: 'BLK-99120',
      error: null,
    },
    created_at: '2026-11-01T08:00:00Z',
    updated_at: '2026-11-01T08:00:00Z',
  },
  {
    id: 1004,
    unit_id: 102, // Room 1204-A
    unit: { id: 102, name: 'Room 1204-A (Deluxe Queen)', property_id: 1 },
    guest_id: 4,
    guest: {
      id: 4,
      first_name: 'Katrina',
      last_name: 'Valenzuela',
      full_name: 'Katrina Valenzuela',
      tag: 'vip',
      total_stays: 4,
      email: 'kat.valenzuela@manilacorp.ph',
      phone: '+639189998877',
    },
    ota_source: 'booking',
    status: 'confirmed',
    check_in: '2026-11-06T14:00:00',
    check_out: '2026-11-10T12:00:00',
    nights: 4,
    num_adults: 2,
    num_children: 0,
    total_price: 15600,
    amount_paid: 15600,
    deposit: 2000,
    balance_due: 0,
    commission_amount: 2340,
    channel_confirmation_code: 'BKG-772918',
    sync: {
      status: 'synced',
      last_synced_at: '2026-11-02T16:30:00Z',
      beds24_booking_id: 'B24-89301',
      error: null,
    },
    created_at: '2026-11-02T16:20:00Z',
    updated_at: '2026-11-02T16:30:00Z',
  },
  {
    id: 1005,
    unit_id: 103, // Monaco Tower Executive Penthouse
    unit: { id: 103, name: 'Monaco Tower Executive Penthouse', property_id: 1 },
    guest_id: 5,
    guest: {
      id: 5,
      first_name: 'Jennifer',
      last_name: 'Lee',
      full_name: 'Jennifer Lee',
      tag: 'regular',
      total_stays: 1,
      email: 'jlee@travelcorp.com',
      phone: '+14155552671',
    },
    ota_source: 'agoda',
    status: 'confirmed',
    check_in: '2026-11-10T14:00:00',
    check_out: '2026-11-15T12:00:00',
    nights: 5,
    num_adults: 3,
    num_children: 1,
    total_price: 38500,
    amount_paid: 38500,
    deposit: 5000,
    balance_due: 0,
    commission_amount: 5775,
    channel_confirmation_code: 'AGD-550192',
    sync: {
      status: 'synced',
      last_synced_at: '2026-11-03T09:15:00Z',
      beds24_booking_id: 'B24-89410',
      error: null,
    },
    created_at: '2026-11-03T09:00:00Z',
    updated_at: '2026-11-03T09:15:00Z',
  },
  {
    id: 1006,
    unit_id: 201, // Barbados Studio 805
    unit: { id: 201, name: 'Barbados Studio 805', property_id: 2 },
    guest_id: 6,
    guest: {
      id: 6,
      first_name: 'Paolo',
      last_name: 'Dizon',
      full_name: 'Paolo Dizon',
      tag: 'regular',
      total_stays: 3,
      email: 'paolo.dizon@pampanga.ph',
      phone: '+639201239876',
    },
    ota_source: 'direct',
    status: 'pending', // Pending payment / verification
    check_in: '2026-11-11T14:00:00',
    check_out: '2026-11-14T12:00:00',
    nights: 3,
    num_adults: 2,
    num_children: 0,
    total_price: 10500,
    amount_paid: 3000,
    deposit: 1500,
    balance_due: 7500,
    commission_amount: 0,
    channel_confirmation_code: 'DIR-2026-1006',
    sync: {
      status: 'pending',
      last_synced_at: null,
      beds24_booking_id: null,
      error: null,
    },
    created_at: '2026-11-05T15:20:00Z',
    updated_at: '2026-11-05T15:20:00Z',
  },
  {
    id: 1007,
    unit_id: 301, // Villa Arayat Poolside Pavilion
    unit: { id: 301, name: 'Villa Arayat Poolside Pavilion', property_id: 3 },
    guest_id: 1,
    guest: {
      id: 1,
      first_name: 'Sofia',
      last_name: 'Mercado',
      full_name: 'Sofia Mercado',
      tag: 'vip',
      total_stays: 6,
      email: 'sofia.mercado@gmail.com',
      phone: '+639175551234',
    },
    ota_source: 'direct',
    status: 'confirmed',
    check_in: '2026-11-20T15:00:00',
    check_out: '2026-11-23T11:00:00',
    nights: 3,
    num_adults: 8,
    num_children: 4,
    total_price: 45000,
    amount_paid: 45000,
    deposit: 10000,
    balance_due: 0,
    commission_amount: 0,
    channel_confirmation_code: 'DIR-2026-1007',
    sync: {
      status: 'synced',
      last_synced_at: '2026-11-04T18:00:00Z',
      beds24_booking_id: 'B24-89771',
      error: null,
    },
    created_at: '2026-11-04T17:45:00Z',
    updated_at: '2026-11-04T18:00:00Z',
  },
  {
    id: 1008,
    unit_id: 301,
    unit: { id: 301, name: 'Villa Arayat Poolside Pavilion', property_id: 3 },
    guest_id: 2,
    guest: {
      id: 2,
      first_name: 'Marcus',
      last_name: 'Chen',
      full_name: 'Marcus Chen',
      tag: 'regular',
      total_stays: 2,
      email: 'marcus.chen@outlook.com',
      phone: '+6591234567',
    },
    ota_source: 'booking',
    status: 'confirmed',
    check_in: '2026-11-25T15:00:00',
    check_out: '2026-11-28T11:00:00',
    nights: 3,
    num_adults: 6,
    num_children: 2,
    total_price: 42000,
    amount_paid: 42000,
    deposit: 5000,
    balance_due: 0,
    commission_amount: 6300,
    channel_confirmation_code: 'BKG-908123',
    sync: {
      status: 'synced',
      last_synced_at: '2026-11-05T11:00:00Z',
      beds24_booking_id: 'B24-89820',
      error: null,
    },
    created_at: '2026-11-05T10:45:00Z',
    updated_at: '2026-11-05T11:00:00Z',
  },
  {
    id: 1009,
    unit_id: 202, // Kauai Garden Suite 312
    unit: { id: 202, name: 'Kauai Garden Suite 312', property_id: 2 },
    guest_id: 9,
    guest: {
      id: 9,
      first_name: 'Paolo',
      last_name: 'Villanueva',
      full_name: 'Paolo Villanueva',
      tag: 'regular',
      total_stays: 1,
      email: 'paolo.v@example.ph',
      phone: '+639178884412',
    },
    ota_source: 'direct',
    status: 'canceled',
    check_in: '2026-11-12T14:00:00',
    check_out: '2026-11-15T12:00:00',
    nights: 3,
    num_adults: 2,
    num_children: 0,
    total_price: 13500,
    amount_paid: 0,
    deposit: 2000,
    balance_due: 0,
    commission_amount: 0,
    channel_confirmation_code: 'DIR-2026-1009',
    sync: {
      status: 'not_applicable',
      last_synced_at: null,
      beds24_booking_id: null,
      error: null,
    },
    created_at: '2026-11-02T09:15:00Z',
    updated_at: '2026-11-06T16:40:00Z',
  },
];

// Helper to check wall-clock date overlap
function datesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return new Date(startA) < new Date(endB) && new Date(endA) > new Date(startB);
}

export async function listBookings(params: ListBookingsParams = {}): Promise<BookingList> {
  const queryParams = new URLSearchParams();

  if (params.unit_id) queryParams.set('unit_id', String(params.unit_id));
  if (params.property_id) queryParams.set('property_id', String(params.property_id));
  if (params.guest_id) queryParams.set('guest_id', String(params.guest_id));
  if (params.ota_source) queryParams.set('ota_source', params.ota_source);
  if (params.sync_status) queryParams.set('sync_status', params.sync_status);
  if (params.from) queryParams.set('from', params.from);
  if (params.to) queryParams.set('to', params.to);
  if (params.search) queryParams.set('search', params.search);
  if (params.sort) queryParams.set('sort', params.sort);
  if (params.per_page) queryParams.set('per_page', String(params.per_page));
  if (params.page) queryParams.set('page', String(params.page));

  // Repeat status[]= parameters as required by OpenAPI spec
  const statuses = params.status || CALENDAR_STATUSES;
  statuses.forEach((s) => {
    queryParams.append('status[]', s);
  });

  try {
    const res = await api.get<BookingList>(`/bookings?${queryParams.toString()}`);
    if (res.data?.data) return res.data;
    throw new Error('Invalid bookings response shape');
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) throw err;

    console.warn('Bookings API offline/fallback active, returning mock dataset:', err);

    let filtered = [...mockBookings];

    // Status filter
    filtered = filtered.filter((b) => statuses.includes(b.status));

    // Unit filter
    if (params.unit_id) {
      filtered = filtered.filter((b) => b.unit_id === params.unit_id);
    }

    // Property filter
    if (params.property_id) {
      filtered = filtered.filter((b) => b.unit?.property_id === params.property_id);
    }

    // Guest filter
    if (params.guest_id) {
      filtered = filtered.filter((b) => b.guest_id === params.guest_id);
    }

    // OTA source filter
    if (params.ota_source) {
      filtered = filtered.filter((b) => b.ota_source === params.ota_source);
    }

    // Sync status filter
    if (params.sync_status) {
      filtered = filtered.filter((b) => b.sync.status === params.sync_status);
    }

    // Date window overlap filter
    if (params.from && params.to) {
      filtered = filtered.filter((b) =>
        datesOverlap(b.check_in, b.check_out, `${params.from}T00:00:00`, `${params.to}T23:59:59`)
      );
    }

    // Search filter
    if (params.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      filtered = filtered.filter(
        (b) =>
          b.channel_confirmation_code?.toLowerCase().includes(q) ||
          b.sync.beds24_booking_id?.toLowerCase().includes(q) ||
          b.guest?.full_name.toLowerCase().includes(q) ||
          b.guest?.email?.toLowerCase().includes(q) ||
          b.guest?.phone?.includes(q) ||
          b.unit?.name.toLowerCase().includes(q)
      );
    }

    // Sorting
    filtered.sort((a, b) => {
      if (params.sort === '-check_in') {
        return new Date(b.check_in).getTime() - new Date(a.check_in).getTime();
      }
      if (params.sort === 'total_price') {
        return a.total_price - b.total_price;
      }
      if (params.sort === '-total_price') {
        return b.total_price - a.total_price;
      }
      return new Date(a.check_in).getTime() - new Date(b.check_in).getTime();
    });

    const perPage = params.per_page || 50;
    const page = params.page || 1;
    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const startIdx = (page - 1) * perPage;
    const items = filtered.slice(startIdx, startIdx + perPage);

    return {
      success: true,
      data: items,
      links: {
        first: '?page=1',
        last: `?page=${lastPage}`,
        prev: page > 1 ? `?page=${page - 1}` : null,
        next: page < lastPage ? `?page=${page + 1}` : null,
      },
      meta: {
        current_page: page,
        from: total === 0 ? null : startIdx + 1,
        last_page: lastPage,
        links: [],
        path: '/bookings',
        per_page: perPage,
        to: total === 0 ? null : Math.min(startIdx + perPage, total),
        total,
      },
    };
  }
}

export async function getBooking(id: number): Promise<BookingItem> {
  try {
    const res = await api.get<BookingItem>(`/bookings/${id}`);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404) throw err;

    const found = mockBookings.find((b) => b.id === id);
    if (!found) {
      const notFound = new Error(`Booking #${id} not found`, { cause: err });
      (notFound as unknown as { response: { status: number } }).response = { status: 404 };
      throw notFound;
    }
    return { data: found, success: true };
  }
}

export async function createBooking(payload: CreateBookingPayload): Promise<BookingItemWithMessage> {
  try {
    const res = await api.post<BookingItemWithMessage>('/bookings', payload);
    return res.data;
  } catch (err: unknown) {
    const resStatus = (err as { response?: { status?: number } })?.response?.status;
    if (resStatus === 422 || resStatus === 401 || resStatus === 403) throw err;

    console.warn('API unavailable, performing mock booking creation with validation:', err);

    // Overlap validation check
    const formatCheckIn = payload.check_in.includes('T') ? payload.check_in : `${payload.check_in}T14:00:00`;
    const formatCheckOut = payload.check_out.includes('T') ? payload.check_out : `${payload.check_out}T12:00:00`;

    if (new Date(formatCheckOut) <= new Date(formatCheckIn)) {
      const ruleErr: BookingRuleError = {
        success: false,
        code: 'invalid_stay',
        message: 'Check-out must be after check-in.',
        errors: { check_out: ['Check-out must be after check-in.'] },
        conflict: null,
      };
      const error = new Error(ruleErr.message, { cause: err });
      (error as unknown as { response: { status: number; data: BookingRuleError } }).response = {
        status: 422,
        data: ruleErr,
      };
      throw error;
    }

    const clashing = mockBookings.find(
      (b) =>
        b.unit_id === payload.unit_id &&
        b.status !== 'canceled' &&
        b.status !== 'noshow' &&
        datesOverlap(formatCheckIn, formatCheckOut, b.check_in, b.check_out)
    );

    if (clashing) {
      const ruleErr: BookingRuleError = {
        success: false,
        code: 'booking_overlap',
        message: `Booking overlaps with existing ${clashing.ota_source.toUpperCase()} booking #${clashing.id} (${clashing.check_in.slice(0, 10)} to ${clashing.check_out.slice(0, 10)}).`,
        errors: { check_in: ['Selected dates clash with an existing reservation.'] },
        conflict: {
          booking_id: clashing.id,
          unit_id: clashing.unit_id,
          check_in: clashing.check_in,
          check_out: clashing.check_out,
          ota_source: clashing.ota_source,
          status: clashing.status,
        },
      };
      const error = new Error(ruleErr.message, { cause: err });
      (error as unknown as { response: { status: number; data: BookingRuleError } }).response = {
        status: 422,
        data: ruleErr,
      };
      throw error;
    }

    // Build mock booking
    const newId = Math.max(...mockBookings.map((b) => b.id), 1000) + 1;
    const diffNights = Math.max(
      1,
      Math.round((new Date(formatCheckOut).getTime() - new Date(formatCheckIn).getTime()) / (1000 * 60 * 60 * 24))
    );

    const guestObj = payload.guest
      ? {
          id: payload.guest_id || 99,
          first_name: payload.guest.first_name,
          last_name: payload.guest.last_name || null,
          full_name: [payload.guest.first_name, payload.guest.last_name].filter(Boolean).join(' ') || payload.guest.first_name,
          tag: 'regular' as const,
          total_stays: 1,
          email: payload.guest.email || null,
          phone: payload.guest.phone || payload.guest.mobile || null,
        }
      : {
          id: payload.guest_id || 1,
          first_name: 'Sofia',
          last_name: 'Mercado',
          full_name: 'Sofia Mercado',
          tag: 'vip' as const,
          total_stays: 6,
          email: 'sofia.mercado@gmail.com',
          phone: '+639175551234',
        };

    const newBooking: Booking = {
      id: newId,
      unit_id: payload.unit_id,
      unit: { id: payload.unit_id, name: `Unit #${payload.unit_id}`, property_id: 1 },
      guest_id: guestObj.id,
      guest: guestObj,
      ota_source: payload.ota_source || 'direct',
      status: payload.status || 'confirmed',
      check_in: formatCheckIn,
      check_out: formatCheckOut,
      nights: diffNights,
      num_adults: payload.num_adults || 1,
      num_children: payload.num_children || 0,
      total_price: payload.total_price,
      amount_paid: payload.amount_paid || 0,
      deposit: payload.deposit || 0,
      balance_due: Math.max(0, payload.total_price - (payload.amount_paid || 0)),
      commission_amount: 0,
      channel_confirmation_code: `DIR-2026-${newId}`,
      sync: {
        status: payload.ota_source && payload.ota_source !== 'direct' ? 'not_applicable' : 'pending',
        last_synced_at: null,
        beds24_booking_id: null,
        error: null,
      },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    mockBookings = [newBooking, ...mockBookings];
    return { data: newBooking, success: true, message: 'Booking created.' };
  }
}

export async function updateBooking(id: number, payload: UpdateBookingPayload): Promise<BookingItemWithMessage> {
  try {
    const res = await api.put<BookingItemWithMessage>(`/bookings/${id}`, payload);
    return res.data;
  } catch (err: unknown) {
    const resStatus = (err as { response?: { status?: number } })?.response?.status;
    if (resStatus === 422 || resStatus === 401 || resStatus === 403 || resStatus === 404) throw err;

    console.warn(`API unavailable, updating mock booking #${id}:`, err);
    const idx = mockBookings.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error('Booking not found', { cause: err });

    const existing = mockBookings[idx];

    // Check OTA lock rule
    if (existing.ota_source !== 'direct' && existing.ota_source !== 'block') {
      if (
        payload.unit_id !== undefined ||
        payload.check_in !== undefined ||
        payload.check_out !== undefined ||
        payload.status !== undefined ||
        payload.total_price !== undefined
      ) {
        const ruleErr: BookingRuleError = {
          success: false,
          code: 'ota_booking_locked',
          message: `This ${existing.ota_source.toUpperCase()} booking is channel-managed. Dates, unit, price, and status must be modified directly on the channel.`,
          errors: { ota_source: ['Channel-managed booking cannot be modified directly.'] },
          conflict: null,
        };
        const error = new Error(ruleErr.message, { cause: err });
        (error as unknown as { response: { status: number; data: BookingRuleError } }).response = {
          status: 422,
          data: ruleErr,
        };
        throw error;
      }
    }

    const updatedCheckIn = payload.check_in || existing.check_in;
    const updatedCheckOut = payload.check_out || existing.check_out;
    const targetUnitId = payload.unit_id || existing.unit_id;

    // Check overlap if dates or unit changed
    if (payload.check_in || payload.check_out || payload.unit_id) {
      const clashing = mockBookings.find(
        (b) =>
          b.id !== id &&
          b.unit_id === targetUnitId &&
          b.status !== 'canceled' &&
          b.status !== 'noshow' &&
          datesOverlap(updatedCheckIn, updatedCheckOut, b.check_in, b.check_out)
      );
      if (clashing) {
        const ruleErr: BookingRuleError = {
          success: false,
          code: 'booking_overlap',
          message: `Booking overlaps with existing ${clashing.ota_source.toUpperCase()} booking #${clashing.id}.`,
          errors: { check_in: ['Selected dates clash with an existing reservation.'] },
          conflict: {
            booking_id: clashing.id,
            unit_id: clashing.unit_id,
            check_in: clashing.check_in,
            check_out: clashing.check_out,
            ota_source: clashing.ota_source,
            status: clashing.status,
          },
        };
        const error = new Error(ruleErr.message, { cause: err });
        (error as unknown as { response: { status: number; data: BookingRuleError } }).response = {
          status: 422,
          data: ruleErr,
        };
        throw error;
      }
    }

    const newTotalPrice = payload.total_price !== undefined ? payload.total_price : existing.total_price;
    const newAmountPaid = payload.amount_paid !== undefined ? payload.amount_paid : existing.amount_paid;

    let updatedGuest = existing.guest;
    if (payload.guest) {
      updatedGuest = {
        id: existing.guest_id || 99,
        first_name: payload.guest.first_name,
        last_name: payload.guest.last_name || null,
        full_name: [payload.guest.first_name, payload.guest.last_name].filter(Boolean).join(' ') || payload.guest.first_name,
        tag: existing.guest?.tag || 'regular',
        total_stays: existing.guest?.total_stays || 1,
        email: payload.guest.email || null,
        phone: payload.guest.phone || null,
      };
    }

    const restPayload = { ...payload };
    delete restPayload.guest;
    const updated: Booking = {
      ...existing,
      ...restPayload,
      guest: updatedGuest,
      check_in: updatedCheckIn,
      check_out: updatedCheckOut,
      unit_id: targetUnitId,
      total_price: newTotalPrice,
      amount_paid: newAmountPaid,
      balance_due: Math.max(0, newTotalPrice - newAmountPaid),
      sync:
        existing.ota_source === 'direct'
          ? { ...existing.sync, status: 'pending', last_synced_at: null }
          : existing.sync,
      updated_at: new Date().toISOString(),
    };

    mockBookings[idx] = updated;
    if (updated.status === 'canceled' || updated.status === 'noshow') {
      voidBookingSystemRowsOffline(id, `Booking status changed to ${updated.status}`);
    }
    return { data: updated, success: true, message: 'Booking updated.' };
  }
}

export async function cancelBooking(id: number): Promise<BookingItemWithMessage> {
  try {
    const res = await api.delete<BookingItemWithMessage>(`/bookings/${id}`);
    return res.data;
  } catch (err: unknown) {
    const resStatus = (err as { response?: { status?: number } })?.response?.status;
    if (resStatus === 422 || resStatus === 401 || resStatus === 403 || resStatus === 404) throw err;

    console.warn(`API unavailable, cancelling mock booking #${id}:`, err);
    const idx = mockBookings.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error('Booking not found', { cause: err });

    const existing = mockBookings[idx];
    if (existing.ota_source !== 'direct' && existing.ota_source !== 'block') {
      const ruleErr: BookingRuleError = {
        success: false,
        code: 'ota_cancellation_not_allowed',
        message: `This ${existing.ota_source.toUpperCase()} booking must be cancelled on the channel (e.g. Airbnb/Booking.com).`,
        errors: { ota_source: ['OTA booking cannot be cancelled in KatriuM.'] },
        conflict: null,
      };
      const error = new Error(ruleErr.message, { cause: err });
      (error as unknown as { response: { status: number; data: BookingRuleError } }).response = {
        status: 422,
        data: ruleErr,
      };
      throw error;
    }

    const canceled: Booking = {
      ...existing,
      status: 'canceled',
      updated_at: new Date().toISOString(),
    };

    mockBookings[idx] = canceled;
    voidBookingSystemRowsOffline(id, 'Booking canceled');
    return { data: canceled, success: true, message: 'Booking canceled.' };
  }
}
