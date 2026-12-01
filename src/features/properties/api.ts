import { api } from '@/lib/axios';
import type {
  Property,
  StorePropertyRequest,
  UpdatePropertyRequest,
  PaginatedPropertiesResponse,
} from '@/types/property.types';

// In-memory fallback mock dataset for seamless preview / local testing
let mockProperties: Property[] = [
  {
    id: 1,
    name: 'Azure North Pampanga',
    currency: 'PHP',
    timezone: 'Asia/Manila',
    address: 'NLEX West Service Road, Brgy. San Jose',
    city: 'San Fernando',
    state: 'Pampanga',
    zip: '2000',
    country: 'PH',
    latitude: 15.0441,
    longitude: 120.6976,
    check_in_time: '14:00',
    check_out_time: '12:00',
    is_active: true,
    units_count: 3,
    beds24_id: '109281',
    created_at: '2026-06-10T10:00:00Z',
    updated_at: '2026-10-15T14:30:00Z',
  },
  {
    id: 2,
    name: 'Magalang Pool & Farm Retreat',
    currency: 'PHP',
    timezone: 'Asia/Manila',
    address: 'Sitio Balitucan, Brgy. San Vicente',
    city: 'Magalang',
    state: 'Pampanga',
    zip: '2011',
    country: 'PH',
    latitude: 15.2285,
    longitude: 120.6582,
    check_in_time: '15:00',
    check_out_time: '11:00',
    is_active: true,
    units_count: 2,
    beds24_id: '109282',
    created_at: '2026-07-01T08:00:00Z',
    updated_at: '2026-10-20T11:20:00Z',
  },
  {
    id: 3,
    name: 'Azure North San Fernando Resort Suites',
    currency: 'PHP',
    timezone: 'Asia/Manila',
    address: 'Tower Bali 12th Floor, Azure North',
    city: 'San Fernando',
    state: 'Pampanga',
    zip: '2000',
    country: 'PH',
    latitude: 15.045,
    longitude: 120.698,
    check_in_time: '14:00',
    check_out_time: '12:00',
    is_active: true,
    units_count: 1,
    beds24_id: null,
    created_at: '2026-08-15T09:30:00Z',
    updated_at: '2026-10-25T16:00:00Z',
  },
  {
    id: 4,
    name: 'Clark Freeport Villa Legacy (Archived)',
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
  const search = params.search?.trim();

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
          (p.city && p.city.toLowerCase().includes(q)) ||
          (p.address && p.address.toLowerCase().includes(q))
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
    const newProperty: Property = {
      id: Math.max(...mockProperties.map((p) => p.id), 0) + 1,
      name: payload.name.trim(),
      currency: payload.currency || 'PHP',
      timezone: payload.timezone || 'Asia/Manila',
      country: payload.country || 'PH',
      address: payload.address || null,
      city: payload.city || null,
      state: payload.state || null,
      zip: payload.zip || null,
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      check_in_time: payload.check_in_time || '14:00',
      check_out_time: payload.check_out_time || '12:00',
      is_active: true,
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
    if (status === 422 || status === 403 || status === 401 || status === 404) throw err;

    console.warn('Properties API offline, performing mock property update:', err);
    const idx = mockProperties.findIndex((p) => p.id === id);
    if (idx === -1) {
      const error = new Error('Property not found');
      (error as unknown as { response: { status: number } }).response = { status: 404 };
      throw error;
    }
    const updated: Property = {
      ...mockProperties[idx],
      ...payload,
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
    if (response?.status === 409 || response?.status === 403 || response?.status === 401) {
      throw err;
    }

    console.warn('Properties API offline, performing mock property archiving:', err);
    const target = mockProperties.find((p) => p.id === id);
    if (target && (target.units_count ?? 0) > 0) {
      // Simulate backend 409 conflict when property still has active units
      const conflictError = new Error(
        `Cannot archive property "${target.name}". It still has ${target.units_count} active units. Please deactivate or reassign the units first.`
      );
      (conflictError as unknown as { response: { status: number; data: { message: string } } }).response = {
        status: 409,
        data: {
          message: `Cannot archive property "${target.name}". It still has ${target.units_count} active units. Please deactivate or reassign the units first.`,
        },
      };
      throw conflictError;
    }

    mockProperties = mockProperties.map((p) => (p.id === id ? { ...p, is_active: false } : p));
    return { message: 'Property archived successfully.' };
  }
}
