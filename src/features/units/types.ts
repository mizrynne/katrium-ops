// KatriuM API contract: Property & Unit management.
// Source of truth: property-unit-management.openapi.json
import type {
  Paginated,
  Item,
  ApiError,
  ValidationError,
  PermissionSlug,
} from '../users/types';

export type { ApiError, ValidationError };

// ---- Property -------------------------------------------------------------

/** PropertyResource. List items have `units_count`; only GET/PUT /properties/{id} include `units`. */
export interface Property {
  id: number;
  /** Omitted entirely for Partners. */
  beds24_id?: string | null;
  name: string;
  currency: string;               // ISO 4217, e.g. "PHP"
  timezone: string | null;        // IANA, e.g. "Asia/Manila"
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  country: string | null;         // ISO 3166-1 alpha-2, e.g. "PH"
  latitude: number | null;
  longitude: number | null;
  check_in_time: string | null;   // "HH:mm" (24h)
  check_out_time: string | null;  // "HH:mm" (24h)
  is_active: boolean;
  units_count?: number;           // counts only units visible to the caller
  units?: Unit[];
  created_at: string | null;      // ISO 8601
  updated_at: string | null;
}

/** POST /properties (manage:property) */
export interface CreatePropertyPayload {
  name: string;                   // max 255
  currency: string;               // exactly 3 letters (uppercased server-side)
  timezone: string;               // valid IANA identifier
  beds24_id?: string | null;      // unique across properties
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  country?: string | null;        // exactly 2 letters (uppercased server-side)
  latitude?: number | null;       // -90..90, up to 7 decimals
  longitude?: number | null;      // -180..180, up to 7 decimals
  check_in_time?: string | null;  // "HH:mm"
  check_out_time?: string | null; // "HH:mm"
  is_active?: boolean;
}

/** PUT or PATCH /properties/{id}. Partial. */
export type UpdatePropertyPayload = Partial<CreatePropertyPayload>;

export interface ListPropertiesParams {
  is_active?: boolean;
  search?: string;                // name, max 100
  per_page?: number;              // 1-100, default 25
  page?: number;
}

// ---- Unit -----------------------------------------------------------------

/** UnitResource. `property` and `partner` are present on list/show/create/update. `parent` and `children` only on GET /units/{id}. */
export interface Unit {
  id: number;
  property_id: number;
  parent_id: number | null;
  name: string;
  /** Omitted for Partners. A unit without it cannot take bookings or sync to Beds24. */
  beds24_room_id?: string | null;
  qty: number;
  capacity: number;
  max_adults: number | null;
  max_children: number | null;
  is_active: boolean;
  partner_id: number | null;
  partner?: { id: number; name: string; email: string } | null;
  property?: Property;
  parent?: Unit | null;
  children?: Unit[];
  created_at: string | null;
  updated_at: string | null;
}

/** POST /units (manage:units) */
export interface CreateUnitPayload {
  property_id: number;            // must be an ACTIVE property
  name: string;                   // max 255
  parent_id?: number | null;      // must be a unit of the same property
  beds24_room_id?: string | null;
  qty?: number;                   // >= 1
  capacity?: number;              // >= 1
  max_adults?: number | null;     // >= 1
  max_children?: number | null;   // >= 0
  is_active?: boolean;
  partner_id?: number | null;     // must be a user with the Partner role
}

/** PUT or PATCH /units/{id}. Partial. `property_id` cannot be changed (422 if sent). */
export type UpdateUnitPayload = Partial<Omit<CreateUnitPayload, 'property_id'>>;

export interface ListUnitsParams {
  property_id?: number;
  partner_id?: number;            // ignored for Partners
  is_active?: boolean;
  search?: string;                // name, max 100
  per_page?: number;              // 1-100, default 25
  page?: number;
}

// ---- Response shapes ------------------------------------------------------

export type PropertyList = Paginated<Property>;
export type PropertyItem = Item<Property>;
export type UnitList = Paginated<Unit>;
export type UnitItem = Item<Unit>;

/** Permissions the UI should check on AuthUser.permissions. */
export const PROPERTY_UNIT_PERMISSIONS: Record<string, PermissionSlug> = {
  viewAny: 'view:units',          // list/show properties and units
  manageProperty: 'manage:property',
  manageUnits: 'manage:units',
};
