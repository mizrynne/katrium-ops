import { api } from '@/lib/axios';
import { useAuthStore } from '@/stores/use-auth-store';
import type {
  Guest,
  GuestList,
  GuestItem,
  CreateGuestPayload,
  UpdateGuestPayload,
  ListGuestsParams,
  GuestViolation,
  ViolationList,
  ViolationItem,
  CreateViolationPayload,
  ListViolationsParams,
} from './types';

function canAccessManageGuestsOffline(): boolean {
  const user = useAuthStore.getState().user;
  return Boolean(
    user?.roles.includes('Superadmin') ||
      user?.permissions.includes('manage:guests')
  );
}

function projectGuestForCaller(guest: Guest, hasManageGuests: boolean): Guest {
  if (hasManageGuests) return guest;
  return {
    id: guest.id,
    first_name: guest.first_name,
    last_name: guest.last_name,
    full_name: guest.full_name,
    country: guest.country,
  };
}

// Initial mock dataset for guests
let mockGuests: Guest[] = [
  {
    id: 1,
    first_name: 'Sofia',
    last_name: 'Mercado',
    full_name: 'Sofia Mercado',
    country: 'PH',
    total_stays: 6,
    is_returning_guest: true,
    email: 'sofia.mercado@gmail.com',
    phone: '+639175551234',
    mobile: '+639175551234',
    tag: 'vip',
    notes: 'Prefers high-floor tower units at Azure North. Always leaves the unit spotless.',
    bookings_count: 7,
    violations_count: 0,
    lifetime_value: 48500,
    created_at: '2026-04-10T08:15:00Z',
    updated_at: '2026-10-25T14:30:00Z',
  },
  {
    id: 2,
    first_name: 'Marcus',
    last_name: 'Chen',
    full_name: 'Marcus Chen',
    country: 'SG',
    total_stays: 2,
    is_returning_guest: true,
    email: 'marcus.chen@outlook.com',
    phone: '+6591234567',
    mobile: '+6591234567',
    tag: 'regular',
    notes: 'Quiet business traveler attending Clark Freeport conferences.',
    bookings_count: 2,
    violations_count: 0,
    lifetime_value: 16800,
    created_at: '2026-06-14T11:20:00Z',
    updated_at: '2026-09-02T16:00:00Z',
  },
  {
    id: 3,
    first_name: 'Brandon',
    last_name: 'Miller',
    full_name: 'Brandon Miller',
    country: 'AU',
    total_stays: 2,
    is_returning_guest: true,
    email: 'brandon.m@ausnet.au',
    phone: '+61412345678',
    mobile: '+61412345678',
    tag: 'blacklisted',
    notes: 'RESTRICTED: Repeated noise violations and unauthorized extra visitors.',
    bookings_count: 2,
    violations_count: 2,
    lifetime_value: 18200,
    created_at: '2026-05-20T09:00:00Z',
    updated_at: '2026-10-18T22:15:00Z',
  },
  {
    id: 4,
    first_name: 'Katrina',
    last_name: 'Valenzuela',
    full_name: 'Katrina Valenzuela',
    country: 'PH',
    total_stays: 4,
    is_returning_guest: true,
    email: 'kat.valenzuela@manilacorp.ph',
    phone: '+639189998877',
    mobile: '+639189998877',
    tag: 'vip',
    notes: 'Corporate stay coordinator. Requires official invoices for all bookings.',
    bookings_count: 4,
    violations_count: 0,
    lifetime_value: 34000,
    created_at: '2026-07-01T10:00:00Z',
    updated_at: '2026-10-12T11:45:00Z',
  },
  {
    id: 5,
    first_name: 'Jennifer',
    last_name: 'Lee',
    full_name: 'Jennifer Lee',
    country: 'US',
    total_stays: 0,
    is_returning_guest: false,
    email: 'jlee@travelcorp.com',
    phone: '+14155552671',
    mobile: '+14155552671',
    tag: 'regular',
    notes: 'Upcoming first-time stay in Central Luzon. Requested tour recommendations.',
    bookings_count: 1,
    violations_count: 0,
    lifetime_value: 0,
    created_at: '2026-08-18T13:10:00Z',
    updated_at: '2026-08-18T13:10:00Z',
  },
  {
    id: 6,
    first_name: 'Paolo',
    last_name: 'Dizon',
    full_name: 'Paolo Dizon',
    country: 'PH',
    total_stays: 3,
    is_returning_guest: true,
    email: 'paolo.dizon@pampanga.ph',
    phone: '+639201239876',
    mobile: '+639201239876',
    tag: 'regular',
    notes: 'Weekend pool retreat regular at Magalang Pool & Farm.',
    bookings_count: 3,
    violations_count: 0,
    lifetime_value: 22100,
    created_at: '2026-08-28T15:40:00Z',
    updated_at: '2026-10-30T17:20:00Z',
  },
];

// Initial mock dataset for guest violations
let mockViolations: GuestViolation[] = [
  {
    id: 1,
    guest_id: 3,
    unit_id: 101,
    unit: { id: 101, name: 'Bali Tower Suite 1204 (Master)' },
    recorded_by: { id: 2, name: 'Maria Santos' },
    severity: 'critical',
    reason: 'Unauthorized late-night party and noise complaint from building security',
    notes: 'Security was dispatched twice past 1:00 AM due to loud music and more than 10 unregistered visitors in the unit.',
    created_at: '2026-10-18T17:30:00Z',
  },
  {
    id: 2,
    guest_id: 3,
    unit_id: 101,
    unit: { id: 101, name: 'Bali Tower Suite 1204 (Master)' },
    recorded_by: { id: 1, name: 'Executive Admin' },
    severity: 'high',
    reason: 'Damage to living area furnishing and broken glass on terrace',
    notes: 'Living room coffee table suffered deep scratches and terrace sliding screen was knocked off its tracks.',
    created_at: '2026-10-18T22:15:00Z',
  },
];

// Normalizer helper matching backend E.164 conversion (+63 default)
function normalizePhone(raw?: string | null): string | null {
  if (!raw) return null;
  const digitsOnly = raw.replace(/\D/g, '');
  if (!digitsOnly) return null;
  if (digitsOnly.startsWith('09') && digitsOnly.length === 11) {
    return `+63${digitsOnly.slice(1)}`;
  }
  if (digitsOnly.startsWith('63') && digitsOnly.length === 12) {
    return `+${digitsOnly}`;
  }
  if (raw.startsWith('+')) {
    return `+${digitsOnly}`;
  }
  return `+63${digitsOnly}`;
}

// ---- Guests API -----------------------------------------------------------

export async function listGuests(params: ListGuestsParams = {}): Promise<GuestList> {
  const page = params.page || 1;
  const perPage = params.per_page || 25;
  const search = params.search?.trim() || '';

  try {
    const res = await api.get<GuestList>('/guests', {
      params: {
        page,
        per_page: perPage,
        ...(search ? { search } : {}),
        ...(params.tag ? { tag: params.tag } : {}),
      },
    });
    if (res.data?.data) return res.data;
    throw new Error('Invalid guests response shape');
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) throw err;

    console.warn('Guests API offline/fallback active:', err);
    let filtered = [...mockGuests];

    if (params.tag) {
      filtered = filtered.filter((g) => g.tag === params.tag);
    }

    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (g) =>
          (g.full_name && g.full_name.toLowerCase().includes(q)) ||
          (g.first_name && g.first_name.toLowerCase().includes(q)) ||
          (g.last_name && g.last_name.toLowerCase().includes(q)) ||
          (g.email && g.email.toLowerCase().includes(q)) ||
          (g.phone && g.phone.includes(q)) ||
          (g.mobile && g.mobile.includes(q))
      );
    }

    // Sorted by last name, then first name
    filtered.sort((a, b) => {
      const lastA = (a.last_name || '').toLowerCase();
      const lastB = (b.last_name || '').toLowerCase();
      if (lastA !== lastB) return lastA.localeCompare(lastB);
      const firstA = (a.first_name || '').toLowerCase();
      const firstB = (b.first_name || '').toLowerCase();
      return firstA.localeCompare(firstB);
    });

    const hasManageGuests = canAccessManageGuestsOffline();
    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const startIdx = (page - 1) * perPage;
    const items = filtered
      .slice(startIdx, startIdx + perPage)
      .map((g) => projectGuestForCaller(g, hasManageGuests));

    return {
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
        path: '/guests',
        per_page: perPage,
        to: total === 0 ? null : Math.min(startIdx + perPage, total),
        total,
      },
    };
  }
}

export async function getGuest(id: number): Promise<GuestItem> {
  try {
    const res = await api.get<GuestItem>(`/guests/${id}`);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404) throw err;

    const guest = mockGuests.find((g) => g.id === id);
    if (!guest) throw new Error(`Guest #${id} not found`, { cause: err });

    const hasManageGuests = canAccessManageGuestsOffline();
    const guestViolations = hasManageGuests
      ? mockViolations.filter((v) => v.guest_id === id)
      : undefined;
    return {
      data: {
        ...projectGuestForCaller(guest, hasManageGuests),
        ...(guestViolations ? { violations: guestViolations } : {}),
      },
    };
  }
}

export async function createGuest(payload: CreateGuestPayload): Promise<GuestItem> {
  try {
    const res = await api.post<GuestItem>('/guests', payload);
    return res.data;
  } catch (err: unknown) {
    const resStatus = (err as { response?: { status?: number } })?.response?.status;
    if (resStatus === 422 || resStatus === 401 || resStatus === 403) throw err;

    console.warn('API unavailable, performing mock guest creation:', err);

    // Backend rule: at least one of names, email, phone or mobile is required
    const hasName = Boolean(payload.first_name?.trim() || payload.last_name?.trim());
    const hasContact = Boolean(payload.email?.trim() || payload.phone?.trim() || payload.mobile?.trim());
    if (!hasName && !hasContact) {
      const error = new Error('Provide at least a name, email or phone.', { cause: err });
      (error as unknown as { response: { status: number; data: { errors: { first_name: string[] } } } }).response = {
        status: 422,
        data: { errors: { first_name: ['At least one of first name, last name, email or phone is required.'] } },
      };
      throw error;
    }

    // Check duplicate email in mock
    if (payload.email) {
      const emailLower = payload.email.trim().toLowerCase();
      if (mockGuests.some((g) => g.email?.toLowerCase() === emailLower)) {
        const error = new Error('A guest profile with this email already exists.', { cause: err });
        (error as unknown as { response: { status: number; data: { errors: { email: string[] } } } }).response = {
          status: 422,
          data: { errors: { email: ['A guest profile with this email already exists.'] } },
        };
        throw error;
      }
    }

    const normPhone = normalizePhone(payload.phone || payload.mobile);
    const normMobile = normalizePhone(payload.mobile || payload.phone);

    const firstName = payload.first_name?.trim() || null;
    const lastName = payload.last_name?.trim() || null;
    const fullName = [firstName, lastName].filter(Boolean).join(' ') || null;

    const newGuest: Guest = {
      id: Math.max(...mockGuests.map((g) => g.id), 0) + 1,
      first_name: firstName,
      last_name: lastName,
      full_name: fullName,
      country: payload.country ? payload.country.toUpperCase() : 'PH',
      total_stays: 0,
      is_returning_guest: false,
      email: payload.email?.trim().toLowerCase() || null,
      phone: normPhone,
      mobile: normMobile,
      tag: payload.tag || 'regular',
      notes: payload.notes?.trim() || null,
      bookings_count: 0,
      violations_count: 0,
      lifetime_value: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    mockGuests = [newGuest, ...mockGuests];
    return { data: newGuest };
  }
}

export async function updateGuest(id: number, payload: UpdateGuestPayload): Promise<GuestItem> {
  try {
    const res = await api.put<GuestItem>(`/guests/${id}`, payload);
    return res.data;
  } catch (err: unknown) {
    const resStatus = (err as { response?: { status?: number } })?.response?.status;
    if (resStatus === 422 || resStatus === 401 || resStatus === 403 || resStatus === 404) throw err;

    console.warn(`API unavailable, updating mock guest #${id}:`, err);
    const idx = mockGuests.findIndex((g) => g.id === id);
    if (idx === -1) throw new Error('Guest not found', { cause: err });

    const existing = mockGuests[idx];

    const firstName = payload.first_name !== undefined ? payload.first_name?.trim() || null : existing.first_name;
    const lastName = payload.last_name !== undefined ? payload.last_name?.trim() || null : existing.last_name;
    const fullName = [firstName, lastName].filter(Boolean).join(' ') || null;

    const updated: Guest = {
      ...existing,
      ...payload,
      first_name: firstName,
      last_name: lastName,
      full_name: fullName,
      email: payload.email !== undefined ? payload.email?.trim().toLowerCase() || null : existing.email,
      phone: payload.phone !== undefined ? normalizePhone(payload.phone) : existing.phone,
      mobile: payload.mobile !== undefined ? normalizePhone(payload.mobile) : existing.mobile,
      country: payload.country !== undefined ? payload.country?.toUpperCase() || null : existing.country,
      notes: payload.notes !== undefined ? payload.notes?.trim() || null : existing.notes,
      tag: payload.tag !== undefined ? payload.tag : existing.tag,
      updated_at: new Date().toISOString(),
    };

    mockGuests[idx] = updated;
    return { data: updated };
  }
}

// ---- Violations API -------------------------------------------------------

export async function listGuestViolations(
  guestId: number,
  params: ListViolationsParams = {}
): Promise<ViolationList> {
  const page = params.page || 1;
  const perPage = params.per_page || 25;

  try {
    const res = await api.get<ViolationList>(`/guests/${guestId}/violations`, {
      params: { page, per_page: perPage },
    });
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404) throw err;

    console.warn(`Violations API offline, returning mock violations for guest #${guestId}:`, err);
    const violations = mockViolations.filter((v) => v.guest_id === guestId);
    violations.sort((a, b) => new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime());

    return {
      data: violations,
      links: { first: '?page=1', last: '?page=1', prev: null, next: null },
      meta: {
        current_page: page,
        from: violations.length > 0 ? 1 : null,
        last_page: 1,
        links: [],
        path: `/guests/${guestId}/violations`,
        per_page: perPage,
        to: violations.length,
        total: violations.length,
      },
    };
  }
}

export async function createGuestViolation(
  guestId: number,
  payload: CreateViolationPayload
): Promise<ViolationItem> {
  try {
    const res = await api.post<ViolationItem>(`/guests/${guestId}/violations`, payload);
    return res.data;
  } catch (err: unknown) {
    const resStatus = (err as { response?: { status?: number } })?.response?.status;
    if (resStatus === 422 || resStatus === 401 || resStatus === 403 || resStatus === 404) throw err;

    console.warn(`API unavailable, recording mock violation for guest #${guestId}:`, err);

    const newViolation: GuestViolation = {
      id: Math.max(...mockViolations.map((v) => v.id), 0) + 1,
      guest_id: guestId,
      unit_id: payload.unit_id || null,
      unit: payload.unit_id ? { id: payload.unit_id, name: `Unit #${payload.unit_id}` } : undefined,
      recorded_by: { id: 1, name: 'Executive Admin' },
      severity: payload.severity,
      reason: payload.reason.trim(),
      notes: payload.notes?.trim() || null,
      created_at: new Date().toISOString(),
    };

    mockViolations = [newViolation, ...mockViolations];

    // Atomically blacklist guest if blacklist_guest === true
    const guestIdx = mockGuests.findIndex((g) => g.id === guestId);
    if (guestIdx !== -1) {
      mockGuests[guestIdx] = {
        ...mockGuests[guestIdx],
        violations_count: (mockGuests[guestIdx].violations_count || 0) + 1,
        tag: payload.blacklist_guest ? 'blacklisted' : mockGuests[guestIdx].tag,
        updated_at: new Date().toISOString(),
      };
    }

    return { data: newViolation };
  }
}

export async function liftGuestBlacklist(guestId: number): Promise<GuestItem> {
  return updateGuest(guestId, { tag: 'regular' });
}
