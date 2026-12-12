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

function deriveOwnerCode(partner: { name: string } | null | undefined): string {
  if (!partner?.name) return 'KM';
  const initials = partner.name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 6);
  if (initials.length >= 2) return initials;
  const fallback = partner.name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 2);
  return fallback.length >= 2 ? fallback : 'PR';
}

function generateUnitNumber(name: string, existingNumbers: string[]): string {
  const numMatch = name.match(/\d+[A-Z0-9-]*/i);
  let base = numMatch
    ? numMatch[0].toUpperCase().slice(0, 16)
    : name
        .toUpperCase()
        .replace(/[^A-Z0-9\s]/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w[0])
        .join('')
        .slice(0, 6) || '101';

  base = base.replace(/[^A-Z0-9-]/g, '').slice(0, 16) || '101';
  const taken = new Set(existingNumbers.map((n) => n.toUpperCase()));
  if (!taken.has(base)) return base;

  let suffix = 2;
  while (true) {
    const candidate = `${base.slice(0, 20 - String(suffix).length - 1)}-${suffix}`;
    if (!taken.has(candidate)) return candidate;
    suffix += 1;
  }
}

function generatePropertyCode(name: string, existingCodes: string[]): string {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let base = words.length >= 2 ? words.map((w) => w[0]).join('').slice(0, 4) : '';
  if (base.length < 3) base = words.join('').slice(0, 4).padEnd(3, 'X');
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

// Initial realistic mock dataset for properties
let mockProperties: Property[] = [
  {
    id: 1,
    code: 'AZSF',
    beds24_id: 'KM-AZN-SF',
    name: 'Azure North San Fernando',
    base_rate: 3500,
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
    code: 'AZNP',
    beds24_id: 'KM-AZN-PAM',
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
    created_at: '2026-07-01T08:00:00Z',
    updated_at: '2026-10-12T09:30:00Z',
  },
  {
    id: 3,
    code: 'MAGF',
    beds24_id: 'KM-MAG-FARM',
    name: 'Magalang Pool & Farm',
    base_rate: 8500,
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
    unit_number: '1204',
    code: 'AZSF-1204',
    owner_code: 'DL',
    display_code: 'DL-AZSF-1204',
    base_rate: 4800,
    effective_rate: 4800,
    beds24_room_id: 'BD-AZN-1204',
    qty: 1,
    capacity: 4,
    max_adults: 3,
    max_children: 2,
    is_active: true,
    partner_id: 3,
    partner_share_percent: 70,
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
    unit_number: '1204-A',
    code: 'AZSF-1204-A',
    owner_code: 'DL',
    display_code: 'DL-AZSF-1204-A',
    base_rate: null,
    effective_rate: 3500,
    beds24_room_id: 'BD-AZN-1204A',
    qty: 1,
    capacity: 2,
    max_adults: 2,
    max_children: 1,
    is_active: true,
    partner_id: 3,
    partner_share_percent: 70,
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
    unit_number: 'PENT',
    code: 'AZSF-PENT',
    owner_code: 'RT',
    display_code: 'RT-AZSF-PENT',
    base_rate: 6200,
    effective_rate: 6200,
    beds24_room_id: 'BD-AZN-PENT',
    qty: 1,
    capacity: 6,
    max_adults: 4,
    max_children: 3,
    is_active: true,
    partner_id: 5,
    partner_share_percent: 75,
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
    unit_number: '805',
    code: 'AZNP-805',
    owner_code: 'DL',
    display_code: 'DL-AZNP-805',
    base_rate: null,
    effective_rate: 4200,
    beds24_room_id: 'BD-PAM-805',
    qty: 1,
    capacity: 3,
    max_adults: 2,
    max_children: 1,
    is_active: true,
    partner_id: 3,
    partner_share_percent: 70,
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
    unit_number: '312',
    code: 'AZNP-312',
    owner_code: 'KM',
    display_code: 'KM-AZNP-312',
    base_rate: 4500,
    effective_rate: 4500,
    beds24_room_id: null,
    qty: 1,
    capacity: 4,
    max_adults: 3,
    max_children: 2,
    is_active: true,
    partner_id: null,
    partner_share_percent: 70,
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
    unit_number: 'V1',
    code: 'MAGF-V1',
    owner_code: 'RT',
    display_code: 'RT-MAGF-V1',
    base_rate: 12000,
    effective_rate: 12000,
    beds24_room_id: 'BD-MAG-V1',
    qty: 1,
    capacity: 12,
    max_adults: 10,
    max_children: 5,
    is_active: true,
    partner_id: 5,
    partner_share_percent: 65,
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
    unit_number: 'POD1',
    code: 'MAGF-POD1',
    owner_code: 'KM',
    display_code: 'KM-MAGF-POD1',
    base_rate: null,
    effective_rate: 8500,
    beds24_room_id: 'BD-MAG-GLAMP',
    qty: 2,
    capacity: 4,
    max_adults: 2,
    max_children: 2,
    is_active: true,
    partner_id: null,
    partner_share_percent: 70,
    partner: null,
    property: mockProperties[2],
    created_at: '2026-08-10T13:00:00Z',
    updated_at: '2026-10-21T10:10:00Z',
  },
];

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
  const search = params.search;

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
          p.code.toLowerCase().includes(q)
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
    // Match spec note: PropertyResource.units comes without property relation and effective_rate = null if no base_rate
    const units = mockUnits
      .filter((u) => u.property_id === id)
      .map((u) => ({
        ...u,
        property: undefined,
        effective_rate: u.base_rate ?? null,
      }));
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
    const requestedCode = payload.code?.trim().toUpperCase();
    const code = requestedCode || generatePropertyCode(payload.name, mockProperties.map((p) => p.code));
    const newProperty: Property = {
      id: Math.max(...mockProperties.map((p) => p.id), 0) + 1,
      code,
      name: payload.name.trim(),
      base_rate: payload.base_rate ?? null,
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
    if (resStatus === 422 || resStatus === 409 || resStatus === 401 || resStatus === 403 || resStatus === 404) throw err;

    console.warn(`API unavailable, updating mock property #${id}:`, err);
    const idx = mockProperties.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Property not found', { cause: err });

    const activeUnits = mockUnits.filter((u) => u.property_id === id && u.is_active);
    if (payload.is_active === false && activeUnits.length > 0) {
      const error = new Error('Property still has active units. Deactivate or reassign them first.', { cause: err });
      (error as unknown as { response: { status: number; data: { message: string } } }).response = {
        status: 409,
        data: { message: 'Property still has active units. Deactivate or reassign them first.' },
      };
      throw error;
    }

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

    const activeUnits = mockUnits.filter((u) => u.property_id === id && u.is_active);
    if (activeUnits.length > 0) {
      const error = new Error('Property still has active units. Deactivate or reassign them first.', { cause: err });
      (error as unknown as { response: { status: number; data: { message: string } } }).response = {
        status: 409,
        data: { message: 'Property still has active units. Deactivate or reassign them first.' },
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
  const search = params.search;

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
          u.code.toLowerCase().includes(q) ||
          u.owner_code.toLowerCase().includes(q) ||
          u.display_code.toLowerCase().includes(q)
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
      (error as unknown as { response: { status: number; data: { message: string; errors: { property_id: string[] } } } }).response = {
        status: 422,
        data: {
          message: 'The selected property does not exist or is archived.',
          errors: { property_id: ['The selected property does not exist or is archived.'] },
        },
      };
      throw error;
    }

    const existingUnitNumbers = mockUnits
      .filter((u) => u.property_id === payload.property_id)
      .map((u) => u.unit_number);

    const requestedUnitNum = payload.unit_number?.trim().toUpperCase();
    if (requestedUnitNum && existingUnitNumbers.some((n) => n.toUpperCase() === requestedUnitNum)) {
      const error = new Error('The unit number has already been taken for this property.', { cause: err });
      (error as unknown as { response: { status: number; data: { message: string; errors: { unit_number: string[] } } } }).response = {
        status: 422,
        data: {
          message: 'The unit number has already been taken for this property.',
          errors: { unit_number: ['The unit number has already been taken for this property.'] },
        },
      };
      throw error;
    }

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

    const unitNumber = requestedUnitNum || generateUnitNumber(payload.name, existingUnitNumbers);
    const code = `${targetProperty.code}-${unitNumber}`;
    const ownerCode = payload.owner_code?.trim().toUpperCase() || deriveOwnerCode(partnerObj);
    const displayCode = `${ownerCode}-${code}`;
    const baseRate = payload.base_rate ?? null;
    const effectiveRate = baseRate ?? targetProperty.base_rate ?? null;

    const sharePercent = payload.partner_share_percent ?? 70;
    if (Number.isNaN(sharePercent) || sharePercent < 0 || sharePercent > 100) {
      const error = new Error('Partner share percent must be between 0 and 100.', { cause: err });
      (error as unknown as { response: { status: number; data: { message: string; errors: { partner_share_percent: string[] } } } }).response = {
        status: 422,
        data: {
          message: 'Partner share percent must be between 0 and 100.',
          errors: { partner_share_percent: ['Partner share percent must be between 0 and 100.'] },
        },
      };
      throw error;
    }

    const newUnit: Unit = {
      id: Math.max(...mockUnits.map((u) => u.id), 0) + 1,
      property_id: payload.property_id,
      parent_id: payload.parent_id || null,
      name: payload.name.trim(),
      unit_number: unitNumber,
      code,
      owner_code: ownerCode,
      display_code: displayCode,
      base_rate: baseRate,
      effective_rate: effectiveRate,
      beds24_room_id: payload.beds24_room_id || null,
      qty: payload.qty || 1,
      capacity: payload.capacity || 2,
      max_adults: payload.max_adults ?? null,
      max_children: payload.max_children ?? null,
      is_active: payload.is_active ?? true,
      partner_id: payload.partner_id || null,
      partner_share_percent: sharePercent,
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
    if (resStatus === 422 || resStatus === 409 || resStatus === 401 || resStatus === 403 || resStatus === 404) throw err;

    console.warn(`API unavailable, updating mock unit #${id}:`, err);
    const idx = mockUnits.findIndex((u) => u.id === id);
    if (idx === -1) throw new Error('Unit not found', { cause: err });

    const existing = mockUnits[idx];

    if (payload.parent_id && payload.parent_id === id) {
      const error = new Error('A unit cannot be its own parent.', { cause: err });
      (error as unknown as { response: { status: number; data: { message: string; errors: { parent_id: string[] } } } }).response = {
        status: 422,
        data: {
          message: 'A unit cannot be its own parent.',
          errors: { parent_id: ['A unit cannot be its own parent.'] },
        },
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

    // Behavior 4 & 5: sent owner_code wins; if partner_id changed without sending owner_code, recompute owner_code & display_code
    let nextOwnerCode = existing.owner_code;
    if (payload.owner_code !== undefined && payload.owner_code.trim() !== '') {
      nextOwnerCode = payload.owner_code.trim().toUpperCase();
    } else if (payload.partner_id !== undefined && payload.partner_id !== existing.partner_id) {
      nextOwnerCode = deriveOwnerCode(partnerObj);
    }

    const nextDisplayCode = `${nextOwnerCode}-${existing.code}`;
    const nextBaseRate = payload.base_rate !== undefined ? payload.base_rate : existing.base_rate;
    const propRate = existing.property?.base_rate ?? mockProperties.find((p) => p.id === existing.property_id)?.base_rate ?? null;
    const nextEffectiveRate = nextBaseRate ?? propRate ?? null;

    if (
      payload.partner_share_percent !== undefined &&
      (Number.isNaN(payload.partner_share_percent) ||
        payload.partner_share_percent < 0 ||
        payload.partner_share_percent > 100)
    ) {
      const error = new Error('Partner share percent must be between 0 and 100.', { cause: err });
      (error as unknown as { response: { status: number; data: { message: string; errors: { partner_share_percent: string[] } } } }).response = {
        status: 422,
        data: {
          message: 'Partner share percent must be between 0 and 100.',
          errors: { partner_share_percent: ['Partner share percent must be between 0 and 100.'] },
        },
      };
      throw error;
    }

    const updated: Unit = {
      ...existing,
      ...payload,
      owner_code: nextOwnerCode,
      display_code: nextDisplayCode,
      base_rate: nextBaseRate,
      effective_rate: nextEffectiveRate,
      partner_share_percent:
        payload.partner_share_percent !== undefined
          ? payload.partner_share_percent
          : existing.partner_share_percent ?? 70,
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
    if (resStatus === 409 || resStatus === 401 || resStatus === 403 || resStatus === 404) throw err;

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

  return [
    { id: 3, name: 'David Lim', email: 'david.lim@pampanga-partners.ph' },
    { id: 5, name: 'Roberto Tan', email: 'roberto.tan@azure-invest.ph' },
  ];
}
