// KatriuM API contract: Unit Types
import type { PropertyResource } from './property.types';

export interface UnitPartner {
  id: number;
  name: string;
  email: string;
}

export interface UnitPropertySummary {
  id: number;
  code?: string;
  name: string;
  base_rate?: number | null;
  currency?: string;
  check_in_time?: string | null;
  check_out_time?: string | null;
  is_active?: boolean;
  city?: string | null;
}

export interface UnitParentSummary {
  id: number;
  name: string;
  unit_number?: string;
  code?: string;
  display_code?: string;
}

export interface UnitChildSummary {
  id: number;
  name: string;
  unit_number?: string;
  code?: string;
  display_code?: string;
  is_active: boolean;
}

export interface UnitResource {
  id: number;
  property_id: number;
  parent_id: number | null;
  name: string;
  unit_number: string;                // e.g. "201", "2B", "201-2". Immutable
  code: string;                       // "{property.code}-{unit_number}", e.g. "AZNP-201". Unique, immutable
  owner_code: string;                 // "KM" (business-owned) or partner initials. 2-6 chars A-Z0-9. Editable
  display_code: string;               // "{owner_code}-{code}", e.g. "KM-AZNP-201". Read-only
  base_rate?: number | null;          // staff only (absent for Partners). null = inherits property rate
  effective_rate?: number | null;     // staff only (absent for Partners). base_rate ?? property.base_rate
  beds24_room_id?: string | null;     // staff only (absent for Partners)
  qty: number;
  capacity: number;
  max_adults: number | null;
  max_children: number | null;
  is_active: boolean;
  partner_id: number | null;          // null = business-owned
  partner_share_percent?: number;     // staff only (absent for Partners). 0-100, default 70
  partner?: UnitPartner | null;
  property?: PropertyResource | UnitPropertySummary | null;
  parent?: UnitResource | UnitParentSummary | null;
  children?: (UnitResource | UnitChildSummary)[] | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export type Unit = UnitResource;

export interface StoreUnitBody {
  property_id: number;                // required, must be an active property
  name: string;                       // required
  unit_number?: string | null;        // optional. A-Z0-9 and "-", max 20, uppercased by server. Omit to auto-derive
  owner_code?: string | null;         // optional. 2-6 chars A-Z0-9. Omit to auto-set (KM / partner initials)
  base_rate?: number | null;          // optional
  parent_id?: number | null;
  beds24_room_id?: string | null;
  qty?: number;
  capacity?: number;
  max_adults?: number | null;
  max_children?: number | null;
  is_active?: boolean;
  partner_id?: number | null;         // must be a user with the Partner role
  partner_share_percent?: number;     // 0-100, default 70
}

// Sending `code`, `unit_number`, or `property_id` returns 422 on that field (immutable).
export interface UpdateUnitBody {
  name?: string;
  owner_code?: string;                // Editable
  base_rate?: number | null;          // null clears the unit rate (falls back to the property)
  parent_id?: number | null;
  beds24_room_id?: string | null;
  qty?: number;
  capacity?: number;
  max_adults?: number | null;
  max_children?: number | null;
  is_active?: boolean;
  partner_id?: number | null;
  partner_share_percent?: number;
}

export type StoreUnitRequest = StoreUnitBody;
export type UpdateUnitRequest = UpdateUnitBody;

export interface PaginatedUnitsResponse {
  data: UnitResource[];
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta: {
    current_page: number;
    from: number | null;
    last_page: number;
    per_page: number;
    to: number | null;
    total: number;
  };
}
