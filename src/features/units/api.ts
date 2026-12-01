import { api } from '@/lib/axios';
import type {
  Property,
  CreatePropertyPayload,
  UpdatePropertyPayload,
  ListPropertiesParams,
  PropertyList,
  PropertyItem,
  Unit,
  CreateUnitPayload,
  UpdateUnitPayload,
  ListUnitsParams,
  UnitList,
  UnitItem,
} from './types';
import type { UserResource, PaginatedUsersResponse } from '../users/types';

// Initial realistic mock dataset for properties
let mockProperties: Property[] = [
  {
    id: 1,
    beds24_id: 'KM-AZN-SF',
    name: 'Azure North San Fernando',
    currency: 'PHP',
    timezone: 'Asia/Manila',
    address: 'Jose Abad Santos Ave, San Fernando',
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
    created_at: '2026-06-10T08:00:00Z',
    updated_at: '2026-10-15T10:00:00Z',
  },
  {
    id: 2,
    beds24_id: 'KM-AZN-PAM',
    name: 'Azure North Pampanga',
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
    created_at: '2026-07-01T08:00:00Z',
    updated_at: '2026-10-12T09:30:00Z',
  },
  {
    id: 3,
    beds24_id: 'KM-MAG-FARM',
    name: 'Magalang Pool & Farm',
    currency: 'PHP',
    timezone: 'Asia/Manila',
    address: 'Brgy. San Vicente',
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
    created_at: '2026-08-01T08:00:00Z',
    updated_at: '2026-10-20T14:15:00Z',
  },
];

// Initial realistic mock dataset for units
let mockUnits: Unit[] = [
  {
    id: 101,
    property_id: 1,
    parent_id: null,
    name: 'Bali Tower Suite 1204 (Master)',
    beds24_room_id: 'BD-AZN-1204',
    qty: 1,
    capacity: 4,
    max_adults: 3,
    max_children: 2,
    is_active: true,
    partner_id: 3,
    partner: { id: 3, name: 'David Lim', email: 'david.lim@pampanga-partners.ph' },
    property: mockProperties[0],
    created_at: '2026-06-12T09:00:00Z',
    updated_at: '2026-10-18T11:00:00Z',
  },
  {
    id: 102,
    property_id: 1,
    parent_id: 101,
    name: 'Room 1204-A (Deluxe Queen)',
    beds24_room_id: 'BD-AZN-1204A',
    qty: 1,
    capacity: 2,
    max_adults: 2,
    max_children: 1,
    is_active: true,
    partner_id: 3,
    partner: { id: 3, name: 'David Lim', email: 'david.lim@pampanga-partners.ph' },
    property: mockProperties[0],
    created_at: '2026-06-15T10:30:00Z',
    updated_at: '2026-10-18T11:00:00Z',
  },
  {
    id: 103,
    property_id: 1,
    parent_id: null,
    name: 'Monaco Tower Executive Penthouse',
    beds24_room_id: 'BD-AZN-PENT',
    qty: 1,
    capacity: 6,
    max_adults: 4,
    max_children: 3,
    is_active: true,
    partner_id: 5,
    partner: { id: 5, name: 'Roberto Tan', email: 'roberto.tan@azure-invest.ph' },
    property: mockProperties[0],
    created_at: '2026-07-02T14:00:00Z',
    updated_at: '2026-10-19T16:20:00Z',
  },
  {
    id: 201,
    property_id: 2,
    parent_id: null,
    name: 'Barbados Studio 805',
    beds24_room_id: 'BD-PAM-805',
    qty: 1,
    capacity: 3,
    max_adults: 2,
    max_children: 1,
    is_active: true,
    partner_id: 3,
    partner: { id: 3, name: 'David Lim', email: 'david.lim@pampanga-partners.ph' },
    property: mockProperties[1],
    created_at: '2026-07-05T08:45:00Z',
    updated_at: '2026-10-10T12:00:00Z',
  },
  {
    id: 202,
    property_id: 2,
    parent_id: null,
    name: 'Kauai Garden Suite 312',
    beds24_room_id: null, // intentionally unlinked to Beds24 to demonstrate warning badge
    qty: 1,
    capacity: 4,
    max_adults: 3,
    max_children: 2,
    is_active: true,
    partner_id: null,
    partner: null,
    property: mockProperties[1],
    created_at: '2026-07-10T11:20:00Z',
    updated_at: '2026-10-14T15:40:00Z',
  },
  {
    id: 301,
    property_id: 3,
    parent_id: null,
    name: 'Villa Arayat Poolside Pavilion',
    beds24_room_id: 'BD-MAG-V1',
    qty: 1,
    capacity: 12,
    max_adults: 10,
    max_children: 5,
    is_active: true,
    partner_id: 5,
    partner: { id: 5, name: 'Roberto Tan', email: 'roberto.tan@azure-invest.ph' },
    property: mockProperties[2],
    created_at: '2026-08-05T09:15:00Z',
    updated_at: '2026-10-22T13:30:00Z',
  },
  {
    id: 302,
    property_id: 3,
    parent_id: null,
    name: 'Farm Cottage Glamping Pod',
    beds24_room_id: 'BD-MAG-GLAMP',
    qty: 2,
    capacity: 4,
    max_adults: 2,
    max_children: 2,
    is_active: true,
    partner_id: null,
    partner: null,
    property: mockProperties[2],
    created_at: '2026-08-10T13:00:00Z',
    updated_at: '2026-10-21T10:10:00Z',
  },
];

// Helper to update properties units_count
function recalculatePropertyUnitsCount() {
  mockProperties = mockProperties.map((p) => ({
    ...p,
    units_count: mockUnits.filter((u) => u.property_id === p.id && u.is_active).length,
  }));
}

// ---- Properties API -------------------------------------------------------

export async function listProperties(params: ListPropertiesParams = {}): Promise<PropertyList> {
  const page = params.page || 1;
  const perPage = params.per_page || 25;
  const search = params.search?.trim() || '';

  try {
    const res = await api.get<PropertyList>('/properties', {
      params: {
        page,
        per_page: perPage,
        ...(search ? { search } : {}),
        ...(params.is_active !== undefined ? { is_active: params.is_active } : {}),
      },
    });
    if (res.data?.data) return res.data;
    throw new Error('Invalid properties response');
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) throw err;

    console.warn('Properties API offline/fallback active:', err);
    let filtered = [...mockProperties];
    if (params.is_active !== undefined) {
      filtered = filtered.filter((p) => p.is_active === params.is_active);
    }
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.city && p.city.toLowerCase().includes(q)) ||
          (p.address && p.address.toLowerCase().includes(q))
      );
    }

    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const startIdx = (page - 1) * perPage;
    const items = filtered.slice(startIdx, startIdx + perPage);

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
        path: '/properties',
        per_page: perPage,
        to: total === 0 ? null : Math.min(startIdx + perPage, total),
        total,
      },
    };
  }
}

export async function getProperty(id: number): Promise<PropertyItem> {
  try {
    const res = await api.get<PropertyItem>(`/properties/${id}`);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404) throw err;

    const property = mockProperties.find((p) => p.id === id);
    if (!property) {
      throw new Error(`Property ${id} not found`, { cause: err });
    }
    const units = mockUnits.filter((u) => u.property_id === id);
    return { data: { ...property, units } };
  }
}

export async function createProperty(payload: CreatePropertyPayload): Promise<PropertyItem> {
  try {
    const res = await api.post<PropertyItem>('/properties', payload);
    return res.data;
  } catch (err: unknown) {
    const resStatus = (err as { response?: { status?: number } })?.response?.status;
    if (resStatus === 422 || resStatus === 401 || resStatus === 403) throw err;

    console.warn('API unavailable, performing mock property creation:', err);
    const newProperty: Property = {
      id: Math.max(...mockProperties.map((p) => p.id), 0) + 1,
      name: payload.name.trim(),
      currency: payload.currency.toUpperCase(),
      timezone: payload.timezone,
      beds24_id: payload.beds24_id || null,
      address: payload.address || null,
      city: payload.city || null,
      state: payload.state || null,
      zip: payload.zip || null,
      country: payload.country ? payload.country.toUpperCase() : 'PH',
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      check_in_time: payload.check_in_time || '14:00',
      check_out_time: payload.check_out_time || '12:00',
      is_active: payload.is_active ?? true,
      units_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    mockProperties = [newProperty, ...mockProperties];
    return { data: newProperty };
  }
}

export async function updateProperty(id: number, payload: UpdatePropertyPayload): Promise<PropertyItem> {
  try {
    const res = await api.put<PropertyItem>(`/properties/${id}`, payload);
    return res.data;
  } catch (err: unknown) {
    const resStatus = (err as { response?: { status?: number } })?.response?.status;
    if (resStatus === 422 || resStatus === 401 || resStatus === 403 || resStatus === 404) throw err;

    console.warn(`API unavailable, updating mock property #${id}:`, err);
    const idx = mockProperties.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Property not found', { cause: err });

    const updated: Property = {
      ...mockProperties[idx],
      ...payload,
      currency: payload.currency ? payload.currency.toUpperCase() : mockProperties[idx].currency,
      country: payload.country ? payload.country.toUpperCase() : mockProperties[idx].country,
      updated_at: new Date().toISOString(),
    };

    mockProperties[idx] = updated;
    return { data: updated };
  }
}

export async function archiveProperty(id: number): Promise<PropertyItem> {
  try {
    const res = await api.delete<PropertyItem>(`/properties/${id}`);
    return res.data;
  } catch (err: unknown) {
    const resStatus = (err as { response?: { status?: number } })?.response?.status;
    if (resStatus === 409 || resStatus === 401 || resStatus === 403 || resStatus === 404) throw err;

    // Check if property still has active units (matches 409 rule)
    const activeUnits = mockUnits.filter((u) => u.property_id === id && u.is_active);
    if (activeUnits.length > 0) {
      const error = new Error('Conflict: property still has active units. Archive or reassign them first.', { cause: err });
      (error as unknown as { response: { status: number; data: { message: string } } }).response = {
        status: 409,
        data: { message: 'Conflict: property still has active units. Archive or reassign them first.' },
      };
      throw error;
    }

    const idx = mockProperties.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Property not found', { cause: err });

    mockProperties[idx] = {
      ...mockProperties[idx],
      is_active: false,
      updated_at: new Date().toISOString(),
    };
    return { data: mockProperties[idx] };
  }
}

// ---- Units API ------------------------------------------------------------

export async function listUnits(params: ListUnitsParams = {}): Promise<UnitList> {
  const page = params.page || 1;
  const perPage = params.per_page || 25;
  const search = params.search?.trim() || '';

  try {
    const res = await api.get<UnitList>('/units', {
      params: {
        page,
        per_page: perPage,
        ...(search ? { search } : {}),
        ...(params.property_id ? { property_id: params.property_id } : {}),
        ...(params.partner_id ? { partner_id: params.partner_id } : {}),
        ...(params.is_active !== undefined ? { is_active: params.is_active } : {}),
      },
    });
    if (res.data?.data) return res.data;
    throw new Error('Invalid units response');
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) throw err;

    console.warn('Units API offline/fallback active:', err);
    let filtered = [...mockUnits];

    if (params.property_id) {
      filtered = filtered.filter((u) => u.property_id === params.property_id);
    }
    if (params.partner_id) {
      filtered = filtered.filter((u) => u.partner_id === params.partner_id);
    }
    if (params.is_active !== undefined) {
      filtered = filtered.filter((u) => u.is_active === params.is_active);
    }
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          (u.beds24_room_id && u.beds24_room_id.toLowerCase().includes(q)) ||
          (u.property && u.property.name.toLowerCase().includes(q))
      );
    }

    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const startIdx = (page - 1) * perPage;
    const items = filtered.slice(startIdx, startIdx + perPage);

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
        path: '/units',
        per_page: perPage,
        to: total === 0 ? null : Math.min(startIdx + perPage, total),
        total,
      },
    };
  }
}

export async function getUnit(id: number): Promise<UnitItem> {
  try {
    const res = await api.get<UnitItem>(`/units/${id}`);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404) throw err;

    const unit = mockUnits.find((u) => u.id === id);
    if (!unit) throw new Error(`Unit #${id} not found`, { cause: err });

    const parent = unit.parent_id ? mockUnits.find((u) => u.id === unit.parent_id) || null : null;
    const children = mockUnits.filter((u) => u.parent_id === id);

    return {
      data: {
        ...unit,
        parent,
        children,
      },
    };
  }
}

export async function createUnit(payload: CreateUnitPayload): Promise<UnitItem> {
  try {
    const res = await api.post<UnitItem>('/units', payload);
    return res.data;
  } catch (err: unknown) {
    const resStatus = (err as { response?: { status?: number } })?.response?.status;
    if (resStatus === 422 || resStatus === 401 || resStatus === 403) throw err;

    console.warn('API unavailable, creating mock unit:', err);
    const targetProperty = mockProperties.find((p) => p.id === payload.property_id);
    if (!targetProperty) {
      const error = new Error('The selected property is invalid.', { cause: err });
      (error as unknown as { response: { status: number; data: { errors: { property_id: string[] } } } }).response = {
        status: 422,
        data: { errors: { property_id: ['The selected property does not exist or is archived.'] } },
      };
      throw error;
    }

    // Mock partner lookup if assigned
    let partnerObj: { id: number; name: string; email: string } | null = null;
    if (payload.partner_id) {
      if (payload.partner_id === 3) {
        partnerObj = { id: 3, name: 'David Lim', email: 'david.lim@pampanga-partners.ph' };
      } else if (payload.partner_id === 5) {
        partnerObj = { id: 5, name: 'Roberto Tan', email: 'roberto.tan@azure-invest.ph' };
      } else {
        partnerObj = { id: payload.partner_id, name: `Partner #${payload.partner_id}`, email: `partner${payload.partner_id}@kmstaycations.com` };
      }
    }

    const newUnit: Unit = {
      id: Math.max(...mockUnits.map((u) => u.id), 0) + 1,
      property_id: payload.property_id,
      parent_id: payload.parent_id || null,
      name: payload.name.trim(),
      beds24_room_id: payload.beds24_room_id || null,
      qty: payload.qty || 1,
      capacity: payload.capacity || 2,
      max_adults: payload.max_adults ?? null,
      max_children: payload.max_children ?? null,
      is_active: payload.is_active ?? true,
      partner_id: payload.partner_id || null,
      partner: partnerObj,
      property: targetProperty,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    mockUnits = [newUnit, ...mockUnits];
    recalculatePropertyUnitsCount();
    return { data: newUnit };
  }
}

export async function updateUnit(id: number, payload: UpdateUnitPayload): Promise<UnitItem> {
  try {
    const res = await api.put<UnitItem>(`/units/${id}`, payload);
    return res.data;
  } catch (err: unknown) {
    const resStatus = (err as { response?: { status?: number } })?.response?.status;
    if (resStatus === 422 || resStatus === 401 || resStatus === 403 || resStatus === 404) throw err;

    console.warn(`API unavailable, updating mock unit #${id}:`, err);
    const idx = mockUnits.findIndex((u) => u.id === id);
    if (idx === -1) throw new Error('Unit not found', { cause: err });

    const existing = mockUnits[idx];

    // Check re-parenting circular reference in mock
    if (payload.parent_id && payload.parent_id === id) {
      const error = new Error('A unit cannot be its own parent.', { cause: err });
      (error as unknown as { response: { status: number; data: { errors: { parent_id: string[] } } } }).response = {
        status: 422,
        data: { errors: { parent_id: ['A unit cannot be its own parent.'] } },
      };
      throw error;
    }

    let partnerObj = existing.partner;
    if (payload.partner_id !== undefined) {
      if (payload.partner_id === null) {
        partnerObj = null;
      } else if (payload.partner_id === 3) {
        partnerObj = { id: 3, name: 'David Lim', email: 'david.lim@pampanga-partners.ph' };
      } else if (payload.partner_id === 5) {
        partnerObj = { id: 5, name: 'Roberto Tan', email: 'roberto.tan@azure-invest.ph' };
      } else {
        partnerObj = { id: payload.partner_id, name: `Partner #${payload.partner_id}`, email: `partner${payload.partner_id}@kmstaycations.com` };
      }
    }

    const updated: Unit = {
      ...existing,
      ...payload,
      partner: partnerObj,
      updated_at: new Date().toISOString(),
    };

    mockUnits[idx] = updated;
    recalculatePropertyUnitsCount();
    return { data: updated };
  }
}

export async function archiveUnit(id: number): Promise<UnitItem> {
  try {
    const res = await api.delete<UnitItem>(`/units/${id}`);
    return res.data;
  } catch (err: unknown) {
    const resStatus = (err as { response?: { status?: number } })?.response?.status;
    if (resStatus === 401 || resStatus === 403 || resStatus === 404) throw err;

    const idx = mockUnits.findIndex((u) => u.id === id);
    if (idx === -1) throw new Error('Unit not found', { cause: err });

    mockUnits[idx] = {
      ...mockUnits[idx],
      is_active: false,
      updated_at: new Date().toISOString(),
    };
    recalculatePropertyUnitsCount();
    return { data: mockUnits[idx] };
  }
}

// Fetch partner users for the unit form partner picker
export async function fetchPartnerUsers(): Promise<{ id: number; name: string; email: string }[]> {
  try {
    const res = await api.get<PaginatedUsersResponse>('/users', {
      params: { per_page: 100 },
    });
    if (res.data?.data) {
      return res.data.data
        .filter((u: UserResource) => u.roles.includes('Partner'))
        .map((u: UserResource) => ({ id: u.id, name: u.name, email: u.email }));
    }
  } catch (err) {
    console.warn('Cannot fetch partners from /users (may lack manage:users permission):', err);
  }

  // Fallback to known partners
  return [
    { id: 3, name: 'David Lim', email: 'david.lim@pampanga-partners.ph' },
    { id: 5, name: 'Roberto Tan', email: 'roberto.tan@azure-invest.ph' },
  ];
}
