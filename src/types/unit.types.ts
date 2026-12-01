// KatriuM API contract: Unit Types
// Source: property-unit-management.openapi.json & backend specification

export interface UnitPartner {
  id: number;
  name: string;
  email: string;
}

export interface UnitPropertySummary {
  id: number;
  name: string;
  is_active?: boolean;
  city?: string | null;
}

export interface UnitParentSummary {
  id: number;
  name: string;
}

export interface UnitChildSummary {
  id: number;
  name: string;
  is_active: boolean;
}

export interface Unit {
  id: number;
  property_id: number;
  parent_id: number | null;
  name: string;
  beds24_room_id: string | number | null;
  qty: number;
  capacity: number;
  max_adults: number | null;
  max_children: number | null;
  is_active: boolean;
  partner_id: number | null;
  partner?: UnitPartner | null;
  property?: UnitPropertySummary | null;
  parent?: UnitParentSummary | null;
  children?: UnitChildSummary[] | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface StoreUnitRequest {
  property_id: number;
  name: string;
  parent_id?: number | null;
  qty?: number;
  capacity: number;
  max_adults?: number | null;
  max_children?: number | null;
  partner_id?: number | null;
  beds24_room_id?: string | number | null;
}

export interface UpdateUnitRequest {
  name?: string;
  parent_id?: number | null;
  qty?: number;
  capacity?: number;
  max_adults?: number;
  max_children?: number;
  partner_id?: number | null;
  beds24_room_id?: string | number | null;
  is_active?: boolean;
}

export interface PaginatedUnitsResponse {
  data: Unit[];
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
