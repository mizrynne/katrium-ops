import { api } from '@/lib/axios';
import type {
  Property,
  StorePropertyRequest,
  UpdatePropertyRequest,
  PaginatedPropertiesResponse,
} from '@/types/property.types';

function generatePropertyCode(name: string, existingCodes: string[]): string {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let base = '';
  if (words.length >= 2) {
    base = words.map((w) => w[0]).join('').slice(0, 4);
  }
  if (base.length < 3) {
    const joined = words.join('');
    base = joined.slice(0, 4);
  }
  if (base.length < 3) {
    base = base.padEnd(3, 'X');
  }
  base = base.slice(0, 6);

  const taken = new Set(existingCodes.map((c) => c.toUpperCase()));
  if (!taken.has(base)) return base;

  let suffix = 2;
  while (true) {
    const s = String(suffix);
    const candidate = `${base.slice(0, 6 - s.length)}${s}`;
    if (!taken.has(candidate)) return candidate;
    suffix += 1;
  }
}

// In-memory fallback mock dataset for seamless preview / local testing
let mockProperties: Property[] = [
  {
    id: 1,
    code: 'AZSF',
    name: 'Azure North San Fernando',
    base_rate: 3500,
    currency: 'PHP',
    timezone: 'Asia/Manila',
    address: 'Jose Abad Santos Ave, Brgy. San Jose',
    city: 'San Fernando',
    state: 'Pampanga',
    zip: '2000',
    country: 'PH',
    latitude: 15.0487,
    longitude: 120.6922,
    check_in_time: '14:00',
    check_out_time: '12:00',
    is_active: true,
    units_count: 3,
    beds24_id: 'KM-AZN-SF',
    created_at: '2026-06-10T10:00:00Z',
    updated_at: '2026-10-15T14:30:00Z',
  },
  {
    id: 2,
    code: 'AZNP',
    name: 'Azure North Pampanga',
    base_rate: 4200,
    currency: 'PHP',
    timezone: 'Asia/Manila',
    address: 'Tower Bali, Azure North Residences',
    city: 'San Fernando',
    state: 'Pampanga',
    zip: '2000',
    country: 'PH',
    latitude: 15.0491,
    longitude: 120.693,
    check_in_time: '14:00',
    check_out_time: '12:00',
    is_active: true,
    units_count: 2,
    beds24_id: 'KM-AZN-PAM',
    created_at: '2026-07-01T08:00:00Z',
    updated_at: '2026-10-12T09:30:00Z',
  },
  {
    id: 3,
    code: 'MAGF',
    name: 'Magalang Pool & Farm',
    base_rate: 8500,
    currency: 'PHP',
    timezone: 'Asia/Manila',
    address: 'Sitio Balitucan, Brgy. San Vicente',
    city: 'Magalang',
    state: 'Pampanga',
    zip: '2011',
    country: 'PH',
    latitude: 15.2285,
    longitude: 120.6651,
    check_in_time: '15:00',
    check_out_time: '11:00',
    is_active: true,
    units_count: 2,
    beds24_id: 'KM-MAG-FARM',
    created_at: '2026-08-01T09:30:00Z',
    updated_at: '2026-10-20T14:15:00Z',
  },
  {
    id: 4,
    code: 'CLVL',
    name: 'Clark Freeport Villa Legacy (Archived)',
    base_rate: 5000,
    currency: 'PHP',
    timezone: 'Asia/Manila',
    address: 'Mimosa Leisure Estate',
    city: 'Clark',
    state: 'Pampanga',
    zip: '2023',
    country: 'PH',
    latitude: 15.18,
    longitude: 120.53,
    check_in_time: '14:00',
    check_out_time: '12:00',
    is_active: false,
    units_count: 0,
    beds24_id: null,
    created_at: '2026-05-10T12:00:00Z',
    updated_at: '2026-09-01T15:00:00Z',
  },
];

export interface FetchPropertiesParams {
  search?: string;
  is_active?: boolean;
  per_page?: number;
  page?: number;
}

export async function fetchProperties(params: FetchPropertiesParams = {}): Promise<PaginatedPropertiesResponse> {
  const page = params.page || 1;
  const perPage = params.per_page || 15;
  const search = params.search;

  try {
    const res = await api.get<PaginatedPropertiesResponse>('/properties', {
      params: {
        page,
        per_page: perPage,
        ...(search ? { search } : {}),
        ...(params.is_active !== undefined ? { is_active: params.is_active } : {}),
      },
    });
    if (res.data?.data) {
      return res.data;
    }
    throw new Error('Invalid properties response');
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) throw err;

    console.warn('Properties API unavailable, using mock data:', err);
    let list = [...mockProperties];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q)
      );
    }
    if (params.is_active !== undefined) {
      list = list.filter((p) => p.is_active === params.is_active);
    }

    const total = list.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const startIdx = (page - 1) * perPage;
    const paginated = list.slice(startIdx, startIdx + perPage);

    return {
      data: paginated,
      links: {
        first: `?page=1`,
        last: `?page=${lastPage}`,
        prev: page > 1 ? `?page=${page - 1}` : null,
        next: page < lastPage ? `?page=${page + 1}` : null,
      },
      meta: {
        current_page: page,
        from: total === 0 ? null : startIdx + 1,
        last_page: lastPage,
        per_page: perPage,
        to: total === 0 ? null : Math.min(startIdx + perPage, total),
        total,
      },
    };
  }
}

export async function fetchProperty(id: number): Promise<Property> {
  try {
    const res = await api.get<{ data: Property }>(`/properties/${id}`);
    return res.data.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404) throw err;

    const found = mockProperties.find((p) => p.id === id);
    if (!found) {
      const notFoundErr = new Error('Property not found');
      (notFoundErr as unknown as { response: { status: number } }).response = { status: 404 };
      throw notFoundErr;
    }
    return found;
  }
}

export async function createProperty(payload: StorePropertyRequest): Promise<{ data: Property; message: string }> {
  try {
    const res = await api.post<{ data: Property; message: string }>('/properties', payload);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 422 || status === 403 || status === 401) throw err;

    console.warn('Properties API offline, performing mock property creation:', err);
    const requestedCode = payload.code?.trim().toUpperCase();
    if (requestedCode) {
      const exists = mockProperties.some((p) => p.code.toUpperCase() === requestedCode);
      if (exists) {
        const valErr = new Error('The given data was invalid.');
        (valErr as unknown as { response: { status: number; data: { message: string; errors: Record<string, string[]> } } }).response = {
          status: 422,
          data: {
            message: 'The property code has already been taken.',
            errors: { code: ['The property code has already been taken.'] },
          },
        };
        throw valErr;
      }
    }

    const code = requestedCode || generatePropertyCode(payload.name, mockProperties.map((p) => p.code));

    const newProperty: Property = {
      id: Math.max(...mockProperties.map((p) => p.id), 0) + 1,
      code,
      name: payload.name.trim(),
      base_rate: payload.base_rate ?? null,
      currency: (payload.currency || 'PHP').toUpperCase(),
      timezone: payload.timezone || 'Asia/Manila',
      country: payload.country ? payload.country.toUpperCase() : 'PH',
      address: payload.address || null,
      city: payload.city || null,
      state: payload.state || null,
      zip: payload.zip || null,
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      check_in_time: payload.check_in_time || '14:00',
      check_out_time: payload.check_out_time || '12:00',
      is_active: payload.is_active ?? true,
      units_count: 0,
      beds24_id: payload.beds24_id || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    mockProperties = [newProperty, ...mockProperties];
    return { data: newProperty, message: 'Property created successfully.' };
  }
}

export async function updateProperty(
  id: number,
  payload: UpdatePropertyRequest
): Promise<{ data: Property; message: string }> {
  try {
    const res = await api.put<{ data: Property; message: string }>(`/properties/${id}`, payload);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 422 || status === 409 || status === 403 || status === 401 || status === 404) throw err;

    console.warn('Properties API offline, performing mock property update:', err);
    const idx = mockProperties.findIndex((p) => p.id === id);
    if (idx === -1) {
      const error = new Error('Property not found');
      (error as unknown as { response: { status: number } }).response = { status: 404 };
      throw error;
    }

    const existing = mockProperties[idx];
    if (payload.is_active === false && (existing.units_count ?? 0) > 0) {
      const conflictError = new Error('Property still has active units. Deactivate or reassign them first.');
      (conflictError as unknown as { response: { status: number; data: { message: string } } }).response = {
        status: 409,
        data: {
          message: 'Property still has active units. Deactivate or reassign them first.',
        },
      };
      throw conflictError;
    }

    const updated: Property = {
      ...existing,
      ...payload,
      currency: payload.currency ? payload.currency.toUpperCase() : existing.currency,
      country: payload.country !== undefined ? (payload.country ? payload.country.toUpperCase() : null) : existing.country,
      updated_at: new Date().toISOString(),
    };
    mockProperties[idx] = updated;
    return { data: updated, message: 'Property updated successfully.' };
  }
}

export async function archiveProperty(id: number): Promise<{ message: string }> {
  try {
    const res = await api.delete<{ message: string }>(`/properties/${id}`);
    return res.data;
  } catch (err: unknown) {
    const response = (err as { response?: { status?: number; data?: { message?: string } } })?.response;
    if (
      response?.status === 409 ||
      response?.status === 403 ||
      response?.status === 401 ||
      response?.status === 404
    ) {
      throw err;
    }

    console.warn('Properties API offline, performing mock property archiving:', err);
    const target = mockProperties.find((p) => p.id === id);
    if (target && (target.units_count ?? 0) > 0) {
      const conflictError = new Error('Property still has active units. Deactivate or reassign them first.');
      (conflictError as unknown as { response: { status: number; data: { message: string } } }).response = {
        status: 409,
        data: {
          message: 'Property still has active units. Deactivate or reassign them first.',
        },
      };
      throw conflictError;
    }

    mockProperties = mockProperties.map((p) => (p.id === id ? { ...p, is_active: false } : p));
    return { message: 'Property archived successfully.' };
  }
}
